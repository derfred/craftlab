//! craftlab desktop: the lessons in a window of their own, beside the SolidCraft desktop app.
//!
//! The window is a built-in HTML viewer (the system's web view, through wry): it shows the same
//! site as the web shell, served from inside this program over a private `craftlab://`
//! protocol, never over the network. The page reaches SolidCraft through this program, which
//! speaks the desktop app's control channel; progress is kept in a file in the learner's data
//! folder.

#![cfg_attr(all(windows, not(debug_assertions)), windows_subsystem = "windows")]

use std::borrow::Cow;
use std::path::PathBuf;
use std::process::ExitCode;
use std::sync::Mutex;

use craftlab_core::content::{Content, LessonsFrom};
use craftlab_desktop::{api, control, headless, progress};
use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy};
use tao::window::WindowBuilder;
use wry::http::{header, Response};
use wry::{WebContext, WebViewBuilder};

use craftlab_desktop::api::{Api, WindowCommand};

const USAGE: &str =
    "usage: craftlab [--control-port N] [--solidcraft-cli PATH] [--site-dir DIR] [--lessons-dir DIR] [--devtools]

  --control-port N   the SolidCraft desktop app's control port (default: the one it advertises)
  --solidcraft-cli PATH
                     solidcraft-cli, for the checks that rebuild a copy of your design
                     (default: $SOLIDCRAFT_CLI, else the one on PATH)
  --site-dir DIR     the site from this folder instead of the built-in one (for working on it)
  --lessons-dir DIR  the lessons from a content bundle in this folder, instead of the ones
                     published on the cluster (for authors)
  --devtools         allow the web inspector

The lessons come from the cluster ($CRAFTLAB_CONTENT_URL overrides it) and are kept in the
content folder of your data folder, so lessons opened once also open offline.

SolidCraft's control channel must be on: Preferences > Assistant > Agents through MCP >
Let AI agents connect. Progress is kept in the craftlab folder of your data folder
($CRAFTLAB_DATA_DIR overrides it).";

/// The protocol the page is served over. On Windows (WebView2) wry maps `craftlab://localhost/`
/// to `http://craftlab.localhost/`; elsewhere the URL is used as it is.
const SCHEME: &str = "craftlab";

fn start_url() -> &'static str {
    if cfg!(windows) {
        "http://craftlab.localhost/"
    } else {
        "craftlab://localhost/"
    }
}

/// Whether a URL is one of our own pages.
fn ours(url: &str) -> bool {
    url.starts_with(start_url()) || url == "about:blank"
}

struct Args {
    control_port: Option<u16>,
    cli: Option<PathBuf>,
    site_dir: Option<PathBuf>,
    lessons_dir: Option<PathBuf>,
    devtools: bool,
}

fn parse_args() -> Result<Args, String> {
    let mut args = Args {
        control_port: None,
        cli: None,
        site_dir: None,
        lessons_dir: None,
        devtools: false,
    };
    let mut it = std::env::args().skip(1);
    while let Some(a) = it.next() {
        let mut value = |name: &str| {
            it.next()
                .ok_or_else(|| format!("{name} needs a value\n\n{USAGE}"))
        };
        match a.as_str() {
            "--control-port" => {
                args.control_port = Some(
                    value("--control-port")?
                        .parse()
                        .map_err(|_| "--control-port takes a number".to_string())?,
                )
            }
            "--solidcraft-cli" => args.cli = Some(PathBuf::from(value("--solidcraft-cli")?)),
            "--site-dir" => args.site_dir = Some(PathBuf::from(value("--site-dir")?)),
            "--lessons-dir" => args.lessons_dir = Some(PathBuf::from(value("--lessons-dir")?)),
            "--devtools" => args.devtools = true,
            "-h" | "--help" => return Err(USAGE.to_string()),
            other => return Err(format!("unknown argument {other}\n\n{USAGE}")),
        }
    }
    Ok(args)
}

fn data_dir() -> Result<PathBuf, String> {
    if let Some(d) = std::env::var_os("CRAFTLAB_DATA_DIR").filter(|d| !d.is_empty()) {
        return Ok(PathBuf::from(d));
    }
    dirs::data_dir()
        .map(|d| d.join("craftlab"))
        .ok_or_else(|| "no data folder for this user; set CRAFTLAB_DATA_DIR".to_string())
}

/// The lessons: a bundle in a folder when asked for, else the content on the cluster, cached in
/// the data folder.
fn lessons_from(dir: Option<PathBuf>, data: &std::path::Path) -> LessonsFrom {
    match dir {
        Some(d) => LessonsFrom::Dir(d),
        None => LessonsFrom::Url {
            base: std::env::var("CRAFTLAB_CONTENT_URL")
                .ok()
                .filter(|v| !v.is_empty())
                .unwrap_or_else(|| craftlab_desktop::CONTENT_URL.to_string()),
            cache: data.join("content"),
        },
    }
}

/// Opens a link in the learner's browser: links in lessons leave the window, never replace it.
fn open_external(url: &str) {
    if !(url.starts_with("https://") || url.starts_with("http://")) {
        return;
    }
    let result = if cfg!(target_os = "macos") {
        std::process::Command::new("open").arg(url).spawn()
    } else if cfg!(windows) {
        std::process::Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", url])
            .spawn()
    } else {
        std::process::Command::new("xdg-open").arg(url).spawn()
    };
    if let Err(e) = result {
        eprintln!("craftlab: couldn't open {url}: {e}");
    }
}

enum UserEvent {
    Window(WindowCommand),
}

fn respond(reply: craftlab_core::files::Reply) -> Response<Cow<'static, [u8]>> {
    let mut builder = Response::builder().status(reply.status);
    for (k, v) in reply.headers {
        builder = builder.header(k, v);
    }
    builder = builder.header(header::X_FRAME_OPTIONS, "DENY");
    builder.body(reply.body).unwrap_or_else(|_| {
        let mut r = Response::new(Cow::Borrowed(&b"bad response"[..]));
        *r.status_mut() = wry::http::StatusCode::INTERNAL_SERVER_ERROR;
        r
    })
}

fn run() -> Result<(), String> {
    let args = parse_args()?;
    let data = data_dir()?;
    let event_loop = EventLoopBuilder::<UserEvent>::with_user_event().build();
    let proxy: Mutex<EventLoopProxy<UserEvent>> = Mutex::new(event_loop.create_proxy());

    let api = std::sync::Arc::new(Api {
        content: Content::new(args.site_dir, lessons_from(args.lessons_dir, &data)),
        backend: Mutex::new(Box::new(control::Desktop::new(args.control_port))),
        progress: Mutex::new(progress::Progress::new(&data)),
        copies: Mutex::new(headless::Copies::new(
            args.cli.or_else(headless::find_cli),
            std::env::temp_dir().join(format!("craftlab-{}", std::process::id())),
        )),
        data: data.clone(),
        window: Box::new(move |cmd| {
            let p = proxy
                .lock()
                .map_err(|_| "window proxy poisoned".to_string())?;
            p.send_event(UserEvent::Window(cmd))
                .map_err(|_| "the window is gone".to_string())
        }),
    });

    let window = WindowBuilder::new()
        .with_title("craftlab")
        .with_inner_size(tao::dpi::LogicalSize::new(560.0, 900.0))
        .with_min_inner_size(tao::dpi::LogicalSize::new(360.0, 400.0))
        .build(&event_loop)
        .map_err(|e| format!("can't open a window: {e}"))?;

    // The web view's own storage (cache, its local storage) in our data folder, not next to
    // the program, which may not be writable.
    let mut web_context = WebContext::new(Some(data.join("webview")));
    let handler_api = std::sync::Arc::clone(&api);
    let builder = WebViewBuilder::new_with_web_context(&mut web_context)
        .with_asynchronous_custom_protocol(SCHEME.into(), move |_id, request, responder| {
            let api = std::sync::Arc::clone(&handler_api);
            // Requests to SolidCraft can take a while: answer each on its own thread.
            std::thread::spawn(move || {
                let uri = request.uri();
                // Paths arrive percent-encoded (`demo%20video.mp4`).
                let Some(path) = craftlab_core::files::decode_path(uri.path()) else {
                    responder.respond(respond(craftlab_core::files::Reply::error(400, "bad path")));
                    return;
                };
                let range = request
                    .headers()
                    .get(header::RANGE)
                    .and_then(|v| v.to_str().ok());
                let reply = api.handle(&api::Request {
                    method: request.method().as_str(),
                    path: &path,
                    query: uri.query(),
                    range,
                    body: request.body(),
                });
                responder.respond(respond(reply));
            });
        })
        .with_navigation_handler(|url| {
            if ours(&url) {
                return true;
            }
            open_external(&url);
            false
        })
        .with_new_window_req_handler(|url, _features| {
            open_external(&url);
            wry::NewWindowResponse::Deny
        })
        .with_devtools(args.devtools)
        .with_url(start_url());

    #[cfg(any(target_os = "windows", target_os = "macos"))]
    let webview = builder
        .build(&window)
        .map_err(|e| format!("can't start the web view: {e}"))?;
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    let webview = {
        use tao::platform::unix::WindowExtUnix;
        use wry::WebViewBuilderExtUnix;
        let vbox = window.default_vbox().ok_or("the window has no GTK box")?;
        builder
            .build_gtk(vbox)
            .map_err(|e| format!("can't start the web view: {e}"))?
    };

    eprintln!(
        "craftlab {}: progress in {}",
        craftlab_core::VERSION,
        data.display()
    );

    event_loop.run(move |event, _, control_flow| {
        *control_flow = ControlFlow::Wait;
        // Keep the web view (and its context) alive as long as the loop runs.
        let _ = (&webview, &web_context);
        match event {
            Event::UserEvent(UserEvent::Window(WindowCommand::OnTop(on))) => {
                window.set_always_on_top(on);
            }
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } => *control_flow = ControlFlow::Exit,
            _ => {}
        }
    })
}

fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("craftlab: {e}");
            ExitCode::FAILURE
        }
    }
}
