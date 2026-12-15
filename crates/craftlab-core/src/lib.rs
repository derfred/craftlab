//! What both craftlab shells share.
//!
//! craftlab comes in two shells that run the same engine (`site/`) on the same content (a lesson
//! bundle, docs/contract.md, which `tools/build-lessons.mjs` builds and the shells fetch):
//! - `craftlab-web`, a server for a container: the site, the lessons and the SolidCraft web app
//!   (wasm) on one origin, so the page can drive the app through its browser API;
//! - `craftlab-desktop`, a window with a built-in HTML viewer that shows the same site and
//!   bridges it to the SolidCraft desktop app.
//!
//! This crate holds the parts that don't care which shell runs them: where the content comes
//! from ([`content`]), the lesson catalog ([`lessons`]), answering a GET for a file ([`files`])
//! and the commands a page may run on the learner's design ([`commands`]).

pub mod commands;
pub mod content;
pub mod files;
pub mod lessons;

/// The shell's version, reported by `/api/platform`.
pub const VERSION: &str = env!("CARGO_PKG_VERSION");
