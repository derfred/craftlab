Shelf-bracket family, six members in one design (`family.sc`, configuration rows B060 to B200).
`python3 ci/accept.py family.sc` builds every row headless and checks it against the requirement
table; CI runs the same on every push. `family.sc` is built from `../reference.json`:
`solidcraft-cli run ../reference.json --save family.sc`.
