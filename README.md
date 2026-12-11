<img src="assets/icon.svg" width="64" height="64" alt="">

# craftlab

A guided curriculum for [SolidCraft](https://solidcraft.io): lessons that give you a part to
model and check your design as you go. The curriculum is in [docs/curriculum.md](docs/curriculum.md).

Two shells carry the same lessons:

- **craftlab-web**: the demo, nothing to install. A container serving the lessons next to
  SolidCraft's web app (wasm), embedded in the page. Progress stays in the browser.
- **craftlab desktop**: for the whole course, including the Assistant lessons. A window of its
  own, beside the SolidCraft desktop app, which it connects to. Progress is kept in a file.

How they work, and what a lesson provides: [docs/shell.md](docs/shell.md).

```sh
node tools/build-lessons.mjs       # the lessons as the shells carry them (Ruby, solidcraft-cli)
cargo test --workspace
docker build -t craftlab-web . && docker run --rm -p 8080:8080 craftlab-web
cargo run -p craftlab-desktop      # needs WebKitGTK 4.1 on Linux
```

craftlab is an independent project. It uses only SolidCraft's documented interfaces (its
browser API, its control channel) and contains none of its code.
