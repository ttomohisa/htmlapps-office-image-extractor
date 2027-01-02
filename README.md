# Office Image Extractor

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-office-image-extractor/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-office-image-extractor/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-office-image-extractor/)

[日本語版 README](README.ja.md)

[Open Office Image Extractor](https://ttomohisa.github.io/htmlapps-office-image-extractor/) to save images from Excel, PowerPoint, and Word individually or as a ZIP. The app extracts embedded images in their original format. It does not recompress the images or upload your documents.

![Three embedded images in a PowerPoint file, with thumbnails, slide numbers, and a selection for ZIP download](assets/screenshot-en.png)

## Save images

1. Click **Choose files** to open one or more documents. On a computer, you can also drag files into the file area. You can add more files later.
2. Open **Select images** under a document. The list shows thumbnails, dimensions and file sizes when available, plus any known slide numbers, sheet names, Word sections or headers. Word page numbers aren’t available. Supported Excel in-cell images are associated with their sheet, including hidden sheets. When a reference is unavailable, the original can still be saved.
3. All images start selected. Check or uncheck individual images, an entire document or all documents. When processing finishes, click **Download selected images (.zip)**. For a single image, click **Save** beside it, even if it’s unchecked.

Click a thumbnail to enlarge it. Use **Previous** and **Next** or the left and right arrow keys to browse the filtered results in order, even across pages and documents. **Include in ZIP** changes the selection for the image you’re viewing. **Save original** downloads just that image without changing the selection. You can still save a readable original if no preview is available. JPEG previews respect the camera’s EXIF orientation; the displayed size metadata and saved bytes remain those of the original.

**Before sharing:** The embedded image can include parts cropped out in Office. Check the saved original, not just the portion visible on the page or slide.

### Save only the matches

Under **Filter & sort**, try a search such as `Slide 2`, `Header` or an Excel sheet name. You can use English or Japanese labels (`スライド 2`, `ヘッダー`) in either language. Search also covers document names, image names and internal paths. Choose a document or format, or open **More filters** for minimum width and height in pixels and a size range in bytes. You can sort by source order, filename, file size or pixel area.

**Filtering alone doesn’t change what goes into the ZIP.** The count beside the ZIP button tells you how many selected images the filters hide. These images are still included. To change the selection:

- **Select matches only** replaces the entire selection with the matching images.
- **Add matches** keeps the existing selection and adds the matches.
- **Deselect matches** removes only the matching images from the selection.

All three actions cover every results page, including collapsed documents. Each page shows up to 100 rows. Opening a document takes you to its first matching page if the current page has none of its displayed images. Empty panels offer a page shortcut or explain that no image matches or that all matches are grouped under other documents. If nothing matches, the actions are unavailable and your selection stays intact.

**Clear filters** keeps the selection and sort order. **Clear all** asks before removing all documents and results from this session. Clearing the session or removing the last document also resets filters, sorting and ZIP options. It doesn’t delete files from your device.

### Identical images and ZIP contents

**Group identical images** shows one row per set of byte-identical images. Expand **All sources / individual selection** to choose individual copies. In the enlarged view, **Include this copy in ZIP** affects only the copy on screen. The filter actions apply to all matching copies, not just the one shown. Grouping alone doesn’t remove copies from the ZIP.

By default, the app puts each selected image in a folder named after its document. It resolves naming conflicts without overwriting files. For example:

```text
extracted-office-images.zip
├── quarterly-report/
│   ├── image1.png
│   └── image2.jpeg
└── project-slides/
    └── image1.png
```

To keep just one copy of each byte-identical image, enable **Save one copy of byte-identical images**. The ZIP then includes `_office-image-provenance.json`, which maps output files to their sources. If some images cannot be read, the app lists the failures and asks before saving only the successful images. That partial ZIP also includes the JSON file, with the omissions recorded. Review it before sharing: it can contain document names, internal media paths, and sheet names.

## Supported formats

| Application | Extensions |
| --- | --- |
| Excel | `.xlsx`, `.xlsm`, `.xltx`, `.xltm` |
| PowerPoint | `.pptx`, `.pptm`, `.potx`, `.potm`, `.ppsx`, `.ppsm` |
| Word | `.docx`, `.docm`, `.dotx`, `.dotm` |

Legacy `.xls`, `.ppt`, and `.doc` files are not supported. The app does not decrypt password-protected documents or fetch linked images.

## Run the app

[Open the web app](https://ttomohisa.github.io/htmlapps-office-image-extractor/) without installing anything or creating an account. Use **JA** or **EN** to switch languages without clearing the files. Open **?** → **About this app** at the end of **How to use & notes** to check the version, MIT license, UTC build time, and third-party notices.

For offline use, download the regular `.html` file from the [latest release](https://github.com/ttomohisa/htmlapps-office-image-extractor/releases/latest) and open it in a browser. The ZIP contains both HTML versions. The smaller `.self-extract.html` version requires gzip support through `DecompressionStream`. If the app opens but can’t read local documents, try the regular version in a current Chrome or Firefox browser. See [Offline verification](VERIFY_OFFLINE.md) for checks you can run with sample files.

### Build and use it fully offline (advanced)

1. Download or clone this repository.
2. Double-click `build-standalone.bat` on Windows.
3. The first build downloads the dependency versions pinned in `dependencies.json`.
4. Copy the generated `dist/index.html` wherever you need it.
5. Open that single file later without an internet connection.

Python, Node.js, and a local web server are not required. The builder uses Windows PowerShell and the built-in `tar.exe`.

## How it works

Modern Office Open XML documents are ZIP packages. The app reads those packages locally with JSZip and copies media entries from these locations:

| Source | Media path |
| --- | --- |
| Excel | `xl/media/` |
| PowerPoint | `ppt/media/` |
| Word | `word/media/` |

The app uses `[Content_Types].xml` to distinguish images from audio, video, and other media. Explicit non-image content types are skipped. If a part has no usable metadata (including missing or malformed metadata), known image extensions are used as a conservative fallback; unrecognized extensions are skipped. The skipped-media count is displayed for each document.

The app reads the embedded files directly. It uses sax to parse Office XML and follow references to these files. If a reference is missing or cannot be verified, the original image may still be available to save.

Macro-enabled files such as `.xlsm`, `.pptm`, and `.docm` can be inspected, but macros are never executed.

The app checks for duplicate documents only when the filename, size, and modification time match. It skips a document only if the contents also match byte for byte. If the comparison fails, it warns you and tries to read the document instead.

## Publish with GitHub Pages

The repository includes a workflow that builds the fully embedded HTML and deploys it to GitHub Pages automatically.

1. Push the repository to GitHub as `htmlapps-office-image-extractor`.
2. Open **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. Merge a PR with a new version into `main`. The distribution workflow builds and validates both variants, then deploys the same verified bytes to Pages and GitHub Release.
4. After a successful deployment, the demo is available at `https://ttomohisa.github.io/htmlapps-office-image-extractor/`.

For a new version, the distribution workflow builds `dist/index.html` from the pinned dependencies, verifies the standalone and self-extracting variants, and publishes the validated files.

The legacy `/office-image-extractor.html` path is also generated as an alias for compatibility.

## GitHub Release publishing

Prepare a new stable version in `app.config.json` and matching `docs/releases/vX.Y.Z.md` notes. Merging the version bump to `main` starts the distribution workflow. After the Windows build, artifact validation and Chromium `file://` checks pass, it deploys the verified HTML to Pages, checks the public files, then publishes the exact commit as `vX.Y.Z` with both HTML files, a ZIP and `SHA256SUMS.txt`.

PRs run checks and package the artifacts without publishing. Build input changes require a version increase; documentation-only changes do not create another release. When manually dispatching the Pages workflow, it checks the existing exact publication rather than rebuilding a released version. To explicitly publish an unreleased version after reviewing the current commit, dispatch **Publish versioned GitHub Release** with that exact version. A tag without a Release, draft, mismatched or incomplete Release requires inspection; the workflow never overwrites them.

## Development and build layout

This repository follows [`ttomohisa/htmlapps-template`](https://github.com/ttomohisa/htmlapps-template).

```text
.
├─ src/index.template.html             # UI and application logic
├─ src/office-worker.js                # Office package, preview, and export jobs
├─ src/office-jobs.js                  # Worker queue and cancellation
├─ src/office-view.js                  # Results, filters, and preview cache
├─ dependencies.json                   # Pinned JSZip and sax versions and assets
├─ app.config.json                     # App metadata and build settings
├─ build-standalone.bat                # Windows build entry point
├─ build-standalone.ps1                # Standalone HTML builder
├─ scripts/
│  ├─ build-self-extract.ps1           # Self-extracting HTML builder
│  ├─ check-repository.ps1             # Full repository validation
│  ├─ verify-standalone.ps1            # Standalone HTML validation
│  └─ verify-self-extract.ps1          # Self-extract payload validation
├─ dist/index.html                     # Generated deployment artifact
├─ dist/index.self-extract.html        # Generated gzip self-extracting artifact
└─ .github/workflows/
   ├─ build-standalone.yml              # Pull request build validation
   ├─ deploy-pages.yml                  # Automatic Pages deployment from main
   └─ publish-release.yml               # Versioned tag and GitHub Release
```

Edit the files in `src/`. The builder generates the root-level `index.html` and `office-image-extractor.html` copies.

### Build and verify

Run:

```bat
build-standalone.bat
```

or run the complete repository check (Node.js 18+ is needed for the dependency-free regression tests; the HTML builders themselves do not need Node.js):

```powershell
.\scripts\check-repository.ps1
```

To discard the package cache and download the pinned dependencies again:

```bat
build-standalone.bat -ForceDownload
```

The build process automatically:

- Downloads the pinned JSZip and sax packages from the official npm registry when needed
- Embeds both libraries and the app scripts into the standalone HTML
- Records dependency metadata and SHA-256 hashes
- Rejects unresolved build placeholders and external runtime script or stylesheet references
- Verifies that the Content Security Policy blocks runtime connections
- Generates `dist/dependency-manifest.json`
- Generates and verifies `dist/index.self-extract.html`

## Privacy and runtime network protection

The generated HTML includes:

- A Content Security Policy containing `connect-src 'none'`
- No external runtime script or stylesheet dependency
- JSZip and sax embedded directly in the generated HTML
- Local-only Office package inspection and ZIP creation
- No account, analytics, telemetry, tracking, or remote logging

GitHub Pages serves the initial HTML. The app reads your documents, creates previews, compares images, and builds the ZIP on your device. It does not upload the selected files. For use with the network completely disconnected, open the generated `dist/index.html` locally.

## Limitations and recovery

- The app extracts stored media. It does not render pages, slides, charts, shapes, or the effects applied in Office. It cannot recover detail lost when Office compressed an image or discarded cropped areas.
- A missing preview does not necessarily mean the image is missing. Formats such as EMF, WMF, and TIFF can be saved as stored. Raster previews are limited to 32 megapixels and 16 MiB per image. SVG previews are limited to 16 MiB and reject active content and external references. **Saving an SVG does not sanitize it.**
- The app supports ordinary ZIP packages using STORE or DEFLATE. It rejects encrypted archives, ZIP64, and unsupported compression methods. Corrupt data can prevent inspection or saving.
- The app warns you if a document exceeds 256 MiB. Limits are 1 GiB per document, 2 GiB of input per session, 2 GiB expanded per document, and 512 MiB per image. Selected originals and the final ZIP must each fit within 1 GiB, even when saving one copy. 1 GiB = 1,073,741,824 bytes.
- Your browser can run out of memory below these limits. Try fewer documents or save images individually. **Cancel processing** keeps completed results; use **Retry** for interrupted documents.

### Regression tests and browser checks

`node --test tests/extraction.test.cjs` runs the application script with its real embedded JSZip 3.10.1 against synthetic Office packages. The lightweight DOM/XML adapters are test-only and do not replace a browser smoke test. The following is a manual checklist, not a record of completed browser verification:

- Use synthetic Office files through the real file picker and drag/drop; check mixed-media counts and zero-image/error states.
- Across at least three documents, try global all/none, per-document controls, and individual selection. Check the selected total, retained expansion, keyboard focus, and disabled global controls during pending work and export. Add another document after global none and confirm its images start selected.
- Import synthetic documents with the same filename, byte size, and modification time but different contents, then a byte-identical copy with the same metadata. Confirm both different documents remain, only the copy is skipped, and selected ZIP paths and original image bytes are correct.
- Search by slide number, Word header and sheet name in both languages (including Excel in-cell images and hidden sheets). Compare an oriented JPEG preview to its unchanged original. Open a document whose images fall on another result page. Check the hidden-selection count, one-step replacement, additive selection and deselection across pages. Browse the enlarged images and save an unchecked original without changing the ZIP selection.
- Check individual **Save** without changing ZIP selection; switch Japanese/English and check desktop and 360px layouts.
- Remove a document or confirm **Clear all** during pending work, then import again. Check that old results do not return; cancel/Esc/close/backdrop dismissal must preserve the session.
- Open standalone and self-extracting outputs directly through `file://` where supported, and verify that processing does not transmit document data or make runtime network requests.

## Dependencies

| Library | Version | License | Purpose |
| --- | ---: | --- | --- |
| JSZip | 3.10.1 | MIT or GPL-3.0-or-later | Reading Office Open XML ZIP packages and generating the output ZIP |
| sax | 1.6.1 | BlueOak-1.0.0 | Parsing XML to identify images and trace where they are used |

This project uses JSZip under its MIT terms. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for details.

## Contributing

Bug reports and feature proposals are welcome through GitHub Issues. See [CONTRIBUTING.md](https://github.com/ttomohisa/htmlapps-office-image-extractor/blob/main/CONTRIBUTING.md) for development guidance.

## License

Copyright © 2026 Tomohisa Takagi

Licensed under the [MIT License](LICENSE).

Microsoft, Excel, PowerPoint, Word, and Office are trademarks of the Microsoft group of companies. This project is independent and is not affiliated with, endorsed by, or sponsored by Microsoft.

## Version and licensing

In Help, open **About this app** for the version, UTC build time, full app license and source address. This works even in a saved HTML file with no connection. **Copy version info** copies only public build details. Input and filenames stay out of the clipboard. Review the separate credits and licenses for bundled software or assets.
