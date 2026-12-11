//! What the API needs from the SolidCraft desktop app. A trait, so the API can be tested
//! against a stand-in.

use serde_json::Value;

#[derive(Debug)]
pub enum BackendError {
    /// It tried and failed: not connected, the engine refused, the app went away.
    Failed(String),
}

impl std::fmt::Display for BackendError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            BackendError::Failed(s) => f.write_str(s),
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
}
