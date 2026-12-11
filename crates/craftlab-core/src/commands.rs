//! The engine commands a lesson page may run on the learner's design: the one allow-list both
//! shells enforce (the web page in `site/js/app.js` takes it from `/api/platform`, the desktop
//! shell refuses everything else in `/api/execute`).
//!
//! Every entry only reads: it leaves the design, its undo history and the view as they were. The
//! checker (`checker/checker.mjs`, shipped as `lessons/_shared/checker.mjs`) sends exactly its own
//! `READ_ONLY` set to the learner's design, and a test keeps that set inside this one. Commands
//! that change something (`parameters.change`, `component.insert_design`, `config.activate`, …)
//! run only on a scratch copy of the design, never here. Each new entry is a review: some
//! commands that sound like inspections write (`joint.drive`, `motion.play`, `config.activate`,
//! `render.settings.set`).
pub const READ_ONLY: &[&str] = &[
    "document.revision",
    "document.inspect",
    "inspect.measure",
    "inspect.parameter_variants",
    "inspect.holes",
    "parameters.list",
    "parameters.users",
    "model.threads",
    "model.faces",
    "model.edges",
    "sketch.inspect",
    "config.table",
    "config.preview",
    "timeline.export_script",
    "named_selection.list",
    "note.list",
    "weld.status",
    "component.list",
];

/// Whether a lesson page may run `command` on the learner's design.
pub fn allowed(command: &str) -> bool {
    READ_ONLY.contains(&command)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::content::Content;

    /// The commands named in the checker's `READ_ONLY = new Set([...])`.
    fn checker_commands(src: &str) -> Vec<String> {
        let start = src.find("READ_ONLY = new Set([").unwrap_or(src.len());
        let rest = &src[start..];
        let end = rest.find("])").unwrap_or(0);
        rest[..end]
            .split('\'')
            .skip(1)
            .step_by(2)
            .map(str::to_string)
            .collect()
    }

    #[test]
    fn the_shipped_checker_asks_only_for_allowed_commands() {
        let lessons = Content::embedded().lessons;
        let src = lessons.get("_shared/checker.mjs").unwrap_or_default();
        assert!(!src.is_empty(), "the built lessons carry the checker");
        let wanted = checker_commands(&String::from_utf8_lossy(&src));
        assert!(wanted.len() > 10, "{wanted:?}");
        let refused: Vec<_> = wanted.iter().filter(|c| !allowed(c)).collect();
        assert!(refused.is_empty(), "the checker needs {refused:?}");
    }
}
