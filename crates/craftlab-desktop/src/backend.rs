//! What the API needs from the SolidCraft desktop app. A trait, so the API can be tested
//! against a stand-in.

use serde_json::Value;

#[derive(Debug)]
pub enum BackendError {
    /// The app answered no: the engine refused the command, or the request was unauthorized.
    Refused(String),
    /// The app couldn't be asked: not running, the control channel is off, or it went away.
    Unreachable(String),
}

impl std::fmt::Display for BackendError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            BackendError::Refused(s) | BackendError::Unreachable(s) => f.write_str(s),
        }
    }
}

pub type Result<T> = std::result::Result<T, BackendError>;

pub trait Backend: Send {
    /// Run one engine command on the open design and return its result.
    fn execute(&mut self, command: &str, params: Value) -> Result<Value>;
    /// `{document_id, revision}` of the open design.
    fn revision(&mut self) -> Result<Value>;
    /// One of the app's Assistant bridge methods (`assistant.list`, `.send`, `.read`).
    fn assistant(&mut self, method: &str, params: Value) -> Result<Value>;
    /// Open a new, empty design named after a lesson, in a new tab.
    fn start_design(&mut self, name: &str) -> Result<Value>;
    /// A control method that isn't an engine command: `document.export`, `document.import`
    /// (both on the active design) and `ui.home` (a built-in sample). Never sent on the page's
    /// behalf with a method the page chose.
    fn control(&mut self, method: &str, params: Value) -> Result<Value>;
}
