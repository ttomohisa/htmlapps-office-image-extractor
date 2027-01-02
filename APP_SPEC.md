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
5. Filter by location or other criteria. Explicitly replace, add to or narrow the ZIP selection. Review enlarged images in the same order as the results and choose individual copies.
6. Download selected images in one ZIP archive, or save individual originals.
7. Clear the session through the in-app confirmation dialog. Never delete the source documents.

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
- Filter operations preserve selection until a selection action is used. Verify matching-only, additive and subtractive actions against filtered-out selections, collapsed documents, multiple pages, groups and zero matches. Check that the ZIP contains the expected original bytes.
- Confirm that a usage search works in either language and gives the same matches after switching languages. Enlarged previews must navigate the same filtered rows, preserve focus on close without stealing it from controls the user activates before the queued close event, and keep individual saves independent from ZIP selection.
- Same-metadata documents with different bytes are both retained and export their original images under unique document folders; byte-identical copies with the same metadata are skipped.
- Regression coverage includes bounded multi-chunk comparison, overlapping imports, read failures, and removal/clear during pending work. Real-browser checks separately cover picker/drop, keyboard controls, downloads, and direct-file boot; test-only DOM/XML adapters are not evidence of browser verification.

## Header, file picker, and Help

- Use **Office Image Extractor** as the single main heading. Describe the feature below the name: “埋め込み画像を元の形式で抽出” / “Extract images in their original format”. Do not repeat the heading in a hero or put the version in the header.
- Introduce the three supported Office applications and individual or ZIP saving in one short sentence. Keep the local-processing badge separate: “完全ローカル処理” / “Fully local processing”.
- The language button shows the target language: EN in Japanese, JA in English. Localize accessible names and titles for language and Help. Switching languages must preserve the current files and selection.
- Hide the subtitle and local-processing badge at 520px and below. Hide the informational footer at 820px and below. Hide drag-and-drop instructions at 520px and below and on touch devices with no hover. Keep the file picker, results, and save actions available. Retain the privacy explanation inside Help at every width.
- On desktop, show the app version, MIT license, and repository link in the footer. Derive the version from `app.config.json`.
- End Help with “アプリ情報” / “About this app”, including the app version, MIT license, UTC build time, dependency count, and expandable license texts. Keep Help’s title and Close control visible while its content scrolls. Opening a nested disclosure by keyboard must not dismiss the dialog.
- Hide the empty results heading and counters until documents are added. Report unsupported files even when no document was accepted and the results toolbar remains hidden. Removing a filtered document or the last image of a format must clear the unavailable filter without clearing unrelated valid filters. Clearing the session or removing the last file resets filters, sorting, pagination, grouping, and the unique-copy ZIP option.

## Image discovery and recovery

- Lazy raster thumbnails and enlargement show known dimensions and file sizes. Unsupported formats, rejected SVGs, and oversized previews use a placeholder. Preview restrictions do not change a readable original or prevent it from being saved within export limits.
- Presentation IDs determine slide order; workbook relationships determine named sheets, including ordinary Excel rich-value in-cell images when their value metadata and image relationship chain can be resolved. Hidden sheet status is retained. Word shows section/story affiliation, never inferred page numbers. Multiple uses and unknown references are retained.
- Warn that original images can include cropped-out content and do not reproduce Office rendering.
- Filter by document, format, name, usage, dimensions and byte count. Keep minimum width and height (pixels) and minimum and maximum size (bytes) under More filters. Clearing filters preserves selection and sort order. Show at most 100 rows per page. Expanding a document whose matching representative rows are on another page takes the user to its first matching page; show the reason when no rows can be displayed.
- Search document and image names, internal paths, sheet names and both English and Japanese usage labels, regardless of UI language. Examples: `Slide 2`, `スライド 2`, `Header`, `ヘッダー`. Match a bare slide number by presentation order, not the internal part number or a numeric prefix. Keep Excel worksheet names literal and display hidden status in the selected language, retaining the v1 provenance JSON format. A usage match identifies the embedded media entry, not a newly rendered slide or a separate file for each reference.
- Filtering, sorting, paging and grouping do not change ZIP selection. Next to the ZIP action, report selected images excluded by filters, even when the filter panel is closed. Do not count rows merely on another page, in a collapsed document or in an identical-image group as filtered out.
- Select matches only replaces the entire selection. Add matches selects additional matches and Deselect matches clears only matches. Apply these to every matching occurrence across pages and documents, including matching group members. At zero matches, disable all three and keep the previous selection.
- In the enlarged view, Previous/Next and the left/right arrow keys follow the filtered, sorted rows across pages and documents without wrapping. Grouped results represent one matching copy per row. Include in ZIP affects only the current copy, not its entire group. Save original downloads that copy without changing the ZIP selection. Show a placeholder for unavailable previews, keep readable originals downloadable and allow continued navigation.
- Optional grouping requires fingerprint plus exact byte comparison, preserves occurrence selections/provenance and supports mixed groups. A separate explicit unique-copy export includes a JSON provenance manifest.
- Warn above 256 MiB/document. Limit input to 1 GiB/document and 2 GiB/session, expanded data to 2 GiB/document, and each image to 512 MiB. Limit selected originals and the output ZIP to 1 GiB each. A GiB is 1,073,741,824 bytes.
- Accept ordinary single-disk ZIP packages with STORE or DEFLATE compression. Do not imply that the configured 100,000-entry resource limit permits ZIP64: the reader rejects the 65,535-entry sentinel and ZIP64 metadata.
- Metadata bounds: 32 MiB/part, 128 MiB total, 256 nesting levels, 1,000,000 elements/part, bounded tokens and 200,000 usage records. Mapping limitations must not destroy otherwise safe originals.
- Preview limits: 32 megapixels, 16 MiB encoded original, one decode at a time and 32 MiB thumbnail cache; object URLs and bitmaps are released. The decoder may transpose JPEG width and height for EXIF orientation, within the same pixel bound. Encoded dimensions and original bytes remain unchanged. Visible thumbnails reuse a single verified document archive per disposable worker batch (up to 8 images and 16 MiB of encoded originals), with individual errors, no persistent archive cache, and cancellation on dialog navigation or session changes.
- Reject ambiguous ZIP paths/header conflicts, encrypted/unsupported archives and invalid image CRCs with actionable errors. Partial ZIP requires explicit confirmation, lists failed items and records omissions in its manifest.
- JA/EN title metrics stay consistent. Preserve the supplied app artwork.

## Release and distribution

A new stable version on `main` with matching notes in `docs/releases/` triggers distribution. Build input changes require an increase in the version. PRs verify the transferred build, rehearse packaging, and never publish; documentation-only changes do not republish the app. Build once, verify the ordinary and compact HTML artifacts and the ZIP/checksum package, pass Chromium browser QA, deploy those same artifacts to GitHub Pages, and verify the public bytes before publishing the tag and GitHub Release at the exact validated commit. Existing matching releases are verified rather than overwritten; tag-only, draft, incomplete or mismatched releases stop for inspection. The manual Pages entry verifies existing distribution, and explicit manual Release dispatch requires the matching current version. Preserve earlier releases and tags. Package both variants unchanged, along with build manifests, both READMEs and their screenshots, offline verification instructions, app specification, changelog, version notes and licenses.

## Offline application information

- Keep the app title, language switch and Help in the header. Use the desktop footer for the version, the app license and the configured GitHub link. At 820 CSS pixels or less hide the informational footer, preserving controls and operational notices.
- Finish Help with a collapsed **アプリ情報 / About this app** section. Show the same release version, a UTC build timestamp and the original license. Keep the source address readable offline. A repository link opens only at the user's request.
- Copy only the public app name, version, build time, variant and source revision when available. If clipboard access fails, offer the same text for manual copying. Never read the clipboard or include file paths or user input in this operation.
- Keep third-party notices and bundled licenses together in one expandable section. Test both languages with a keyboard, a narrow viewport and a clean offline browser. Verify that the final line of the last expanded license is reachable, Escape closes Help and keyboard focus returns to the trigger.
- Keep `src/app-info.json` aligned with `LICENSE`, the repository configuration and the actual distributed components. The builder reads these files locally through `scripts/expand-app-info.ps1`. Review the original attribution, license, notice, applicable source and distribution terms before changing a component or its recorded digest. Bundled text hashes use UTF-8 without BOM, trimmed and with LF line endings.
