# Dependencies

## JSZip 3.10.1

- npm package: `jszip`
- Runtime asset: `dist/jszip.min.js`
- Purpose: Read Office Open XML ZIP packages and create the downloaded ZIP archive.
- License: MIT or GPLv3; this project uses the MIT terms.

## sax 1.6.1

- npm package: `sax`
- Runtime asset: `lib/sax.js`
- Purpose: Parse Office XML metadata and relationships to identify embedded images and where they are used.
- License: Blue Oak Model License 1.0.0 (`BlueOak-1.0.0`).

Both versions are pinned in `dependencies.json`. The build records asset hashes in `dist/dependency-manifest.json`. See [third-party notices](../THIRD_PARTY_NOTICES.md) for license texts, including pako and zlib bundled with JSZip.
