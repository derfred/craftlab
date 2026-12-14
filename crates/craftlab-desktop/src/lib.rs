//! craftlab desktop, without its window: what the page can ask for ([`api`]), the bridge to the
//! SolidCraft desktop app ([`control`]), scratch copies for the checker ([`headless`]) and the
//! progress file ([`progress`]).
//!
//! Kept apart from the window (main.rs, tao + wry) so that all of it is tested against a
//! stand-in for the desktop app, without a web view or SolidCraft: `cargo test -p
//! craftlab-desktop --no-default-features` needs no WebKitGTK.

pub mod api;
pub mod backend;
pub mod control;
pub mod headless;
pub mod progress;

/// Where craftlab desktop gets its lessons unless `$CRAFTLAB_CONTENT_URL` says otherwise: the
/// content the pipeline publishes to the cluster's S3 bucket `craftlab`, served as a website.
pub const CONTENT_URL: &str = "https://craftlab.s3.derfred.com";
