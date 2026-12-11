// The shells carry the lessons as tools/build-lessons.mjs builds them, not the sources in
// lessons/: say how to make them rather than fail with include_dir's "no such directory".
fn main() {
    let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../build/lessons");
    println!("cargo:rerun-if-changed={}", dir.display());
    if !dir.join("_shared").is_dir() {
        eprintln!(
            "\n\nThe built lessons are missing: run\n\n    node tools/build-lessons.mjs\n\n\
             first (it needs Ruby and solidcraft-cli; add --no-designs to build without the CLI).\n"
        );
        std::process::exit(1);
    }
}
