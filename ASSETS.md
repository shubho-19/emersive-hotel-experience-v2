# Asset register

Record the source and licence for every external model, texture, font, or sound **before** adding it to the project (see CLAUDE.md).

| Asset | Type | Source | Licence | Used in | Added |
| --- | --- | --- | --- | --- | --- |
| _None yet_ | | | | | |

## Phase 2 notes

- The room interiors, furniture, balconies, surrounding city (including its window lights, drawn in a shader) and dusk sky are generated in code. No external models or textures.
- Reflections come from an environment generated at runtime with Drei `Lightformer`s. No HDR files.

## Phase 1 notes

- The exterior tower, windows, and room markers are built from three.js primitives in code. No external models or textures.
- Typography uses the operating system's fonts. No font files.
- No sounds.
- npm packages and their licences are tracked through `package.json` and `package-lock.json`.
