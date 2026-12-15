# APP_SPEC.md

## 1. Product identity

- **Name:** Office Image Extractor
- **Purpose:** Extract original embedded images from modern Excel, PowerPoint, and Word files without uploading the documents.
- **Primary users:** People who need screenshots, photos, diagrams, or other original media stored inside Office documents.
- **Release artifacts:** `dist/index.html` and `dist/index.self-extract.html`

## 2. Core user flow

1. Open the app locally or through GitHub Pages.
2. Choose one or more supported Office Open XML files. Desktop users can also drag and drop files.
3. Wait for local inspection to complete.
4. Review per-file image counts and skipped non-image media; select all/none across all documents beside the selected-image total, or expand a document to inspect filenames/formats and select images.
5. Download selected images in one ZIP archive, or save individual originals.
6. Clear the session through the in-app confirmation dialog. Never delete the source documents.

## 3. Functional requirements

- Support `.xlsx`, `.xlsm`, `.xltx`, `.xltm`, `.pptx`, `.pptm`, `.potx`, `.potm`, `.ppsx`, `.ppsm`, `.docx`, `.docm`, `.dotx`, and `.dotm`.
- Read only embedded media entries under `xl/media/`, `ppt/media/`, and `word/media/`.
- Classify images from OOXML content types; when metadata is missing or malformed, use a conservative known-image extension fallback. Explicit non-image types are excluded.
- Start each imported document with all images selected; support global all/none across every currently imported document beside the selected-image total, per-document all/none, and individual selection. Preserve expansion and keyboard focus during selection, progress, and language updates. Selection exists only in the current session; global actions do not change the initial selection of later imports.
- Preserve original image bytes and extensions without recompression or conversion.
- Support multiple documents and prevent duplicate output paths.
- Use filename, byte size, and modification time only to find possible duplicate documents. Skip a candidate only after exact local byte equality with an earlier, still-present document is confirmed; retain different content even when all three metadata fields match. Different metadata does not trigger content-wide deduplication.
- Compare duplicate candidates in chunks of at most 256 KiB using the same queue as Office package inspection, with at most two active tasks. Serialize admission decisions within each matching-metadata group, including overlapping imports. A failed comparison keeps the document for normal inspection and displays a warning.
- Removing or clearing records invalidates their pending work; stale comparison or inspection results must not restore them or overwrite newer import status.
- Disable global selection and ZIP download while import, duplicate checking, or inspection is pending; also disable global selection during ZIP or individual-image export. Zero selected images cannot be exported as a ZIP.
- Heavy ZIP/XML/hash/export jobs run sequentially in disposable Workers. Cancel actually terminates running work; completed results and selections remain, and interrupted documents can be retried. JSZip still requires memory, so limits are safety ceilings, not device-capacity guarantees.
- Keep Japanese and English UI switchable without reload.
- Use reusable in-app confirmation for destructive clearing.
- Keep the version, MIT license, UTC build time, dependency count, and license texts available at the end of Help.

## 4. Data and privacy

All processing happens in the browser. The app has no upload, account, analytics, telemetry, or runtime network request. CSP must include `connect-src 'none'`.

## 5. Non-goals

- Legacy binary `.xls`, `.ppt`, `.doc` support.
- Password-protected Office package decryption.
- Rendering document pages or slide appearance.
- Downloading externally linked images.
- Cloud storage or collaboration.

## 6. UX and accessibility

- Mobile-first from 320px upward.
- Visible keyboard focus. After confirmed clearing, focus returns to the visible, enabled Choose files control unless a newer modal owns focus.
- Open modal dialogs lock background page scrolling. The confirmation header stays visible while its body and actions scroll on short screens.
- Keep the product name, language switch, and Help accessible at narrow widths without adding a version badge.
- `prefers-reduced-motion` respected.
- Help dialog documents the real workflow and limitations.
- Confirmation dialog is centered on desktop and becomes a safe-area-aware bottom sheet on smartphones.
- Status updates use `aria-live` regions.
- After importing files, the drop area becomes a compact add-files target; the selection total and ZIP action remain visible while advanced filters stay collapsed until requested.
- SVG originals up to 16 MiB may be previewed as images when they contain no active elements or external references. Unsupported SVG previews do not prevent saving the original.

## 7. Acceptance criteria

- `build-standalone.ps1` generates readable and self-extracting HTML outputs.
- `scripts/verify-standalone.ps1` and `scripts/verify-self-extract.ps1` pass.
- No build placeholders remain in generated HTML.
- No external runtime scripts, stylesheets, frames, or module imports remain.
- Both generated HTML files open directly without a server.
- JSZip 3.10.1 and sax 1.6.1 are pinned and embedded at build time.
- The clear action requires explicit confirmation and cancel / Esc / close / backdrop tap leave the session intact.
- Japanese and English UI fit at 320px width.
- Global all/none updates every imported document and the selected total, preserves document expansion and keyboard focus, and leaves later imports initially selected. Per-document selection and individual original-image Save continue to work.
- Same-metadata documents with different bytes are both retained and export their original images under unique document folders; byte-identical copies with the same metadata are skipped.
- Regression coverage includes bounded multi-chunk comparison, overlapping imports, read failures, and removal/clear during pending work. Real-browser checks separately cover picker/drop, keyboard controls, downloads, and direct-file boot; test-only DOM/XML adapters are not evidence of browser verification.

## Header, file picker, and Help

- Use **Office Image Extractor** as the single main heading. Describe the feature below the name: “埋め込み画像を元の形式で抽出” / “Extract images in their original format”. Do not repeat the heading in a hero or put the version in the header.
- Introduce the three supported Office applications and individual or ZIP saving in one short sentence. Keep the local-processing badge separate: “完全ローカル処理” / “Fully local processing”.
- The language button shows the target language: EN in Japanese, JA in English. Localize accessible names and titles for language and Help. Switching languages must preserve the current files and selection.
- At 520px and below, hide the subtitle, local-processing badge, and informational footer. Hide drag-and-drop instructions on narrow screens and touch devices with no hover. Keep the file picker, results, and save actions available. Retain the privacy explanation inside Help at every width.
- On desktop, show the app version, MIT license, and repository link in the footer. Derive the version from `app.config.json`.
- End Help with “アプリ情報” / “About this app”, including the app version, MIT license, UTC build time, dependency count, and expandable license texts. Keep Help’s title and Close control visible while its content scrolls. Opening a nested disclosure by keyboard must not dismiss the dialog.
- Hide the empty results heading and counters until documents are added. Report unsupported files even when no document was accepted and the results toolbar remains hidden. Removing a filtered document or the last image of a format must clear the unavailable filter without clearing unrelated valid filters. Clearing the session or removing the last file resets filters, sorting, pagination, grouping, and the unique-copy ZIP option.

## Image discovery and recovery

- Lazy raster thumbnails and enlargement show known dimensions and file sizes. Unsupported formats, rejected SVGs, and oversized previews use a placeholder. Preview restrictions do not change a readable original or prevent it from being saved within export limits.
- Presentation IDs determine slide order; workbook relationships determine named sheets; Word shows section/story affiliation, never inferred page numbers. Multiple uses and unknown references are retained.
- Warn that original images can include cropped-out content and do not reproduce Office rendering.
- Document/format/name/usage/dimension/byte filters and stable sorting do not mutate selection. Matching-image selection is distinct from global all/none. Hidden selected count is visible; ZIP includes all selected images. Page image results at 100 rows.
- Optional grouping requires fingerprint plus exact byte comparison, preserves occurrence selections/provenance and supports mixed groups. A separate explicit unique-copy export includes a JSON provenance manifest.
- Warn above 256 MiB/document. Limit input to 1 GiB/document and 2 GiB/session, expanded data to 2 GiB/document, and each image to 512 MiB. Limit selected originals and the output ZIP to 1 GiB each. A GiB is 1,073,741,824 bytes.
- Accept ordinary single-disk ZIP packages with STORE or DEFLATE compression. Do not imply that the configured 100,000-entry resource limit permits ZIP64: the reader rejects the 65,535-entry sentinel and ZIP64 metadata.
- Metadata bounds: 32 MiB/part, 128 MiB total, 256 nesting levels, 1,000,000 elements/part, bounded tokens and 200,000 usage records. Mapping limitations must not destroy otherwise safe originals.
- Preview limits: 32 megapixels, 16 MiB encoded original, one decode at a time and 32 MiB thumbnail cache; object URLs and bitmaps are released.
- Reject ambiguous ZIP paths/header conflicts, encrypted/unsupported archives and invalid image CRCs with actionable errors. Partial ZIP requires explicit confirmation, lists failed items and records omissions in its manifest.
- JA/EN title metrics stay consistent. Preserve the supplied app artwork.
