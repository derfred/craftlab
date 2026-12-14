# The test bundle

Six lessons as `tools/build-lessons.mjs` builds them (with solidcraft-cli 0.59.0), in the bundle
format of docs/contract.md. The shells' tests run on it: one lesson for each kind of start (a
built design, a sample, a folder, a file handed out) and a reference a check compares with.
It is test data, not the curriculum: the lessons themselves are published by the content
pipeline. Rebuild it when the bundle format changes.
