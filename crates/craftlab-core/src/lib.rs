//! What both craftlab shells share.
//!
//! craftlab comes in two shells that carry the same content (`site/` and `lessons/`):
//! - `craftlab-web`, a server for a container: the site, the lessons and the SolidCraft web app
//!   (wasm) on one origin, so the page can drive the app through its browser API;
//! - `craftlab-desktop`, a window with a built-in HTML viewer that shows the same site and
//!   bridges it to the SolidCraft desktop app.
//!
//! This crate holds the parts that don't care which shell runs them: where the content comes
//! from ([`content`]), the lesson catalog ([`lessons`]) and answering a GET for a file ([`files`]).

pub mod content;
pub mod files;
pub mod lessons;

/// The harness version, reported by `/api/platform`.
pub const VERSION: &str = env!("CARGO_PKG_VERSION");
