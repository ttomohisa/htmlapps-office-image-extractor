# Changelog

## 1.2.1

- Preview EXIF-oriented JPEGs without changing their original bytes.
- Resolve supported Excel in-cell images through value metadata, including shared images and hidden sheet names.
- Reuse one verified archive for a bounded batch of visible thumbnails; preserve cancellation and per-image errors.
- Open a document at the first page that contains its matching images, explain empty result panels, and keep keyboard focus on newly activated controls after closing the preview.
- Align the publication workflow, verification and release assets.

- Place the version and app license in the desktop footer. Make version details, source and the license available offline in Help on phones and desktops.
- Copy the app name, version and UTC build time, plus the variant and source revision when available. Offer manual copying when clipboard access is denied.
- Show the local-processing badge and subtitle above 520px and the informational footer above 820px. Consolidate third-party notices and licenses in Help.

## 1.2.0

- Replace the ZIP selection with matching images in one step, or add and deselect matches across all result pages. Show how many selected images filters hide next to the ZIP action.
- Search by Japanese or English usage labels, including slide numbers and Word headers, and by Excel sheet name. Keep numeric filters under More filters.
- Browse enlarged images across documents with Previous, Next and the arrow keys. Change the current copy’s ZIP selection or save its original independently.
- Simplify the file picker and mobile layout. Move the version and UTC build details to the end of Help, retain desktop footer details and hide drag instructions on touch devices without hover.
- Report unsupported files even if no document was accepted. Drop stale document and format filters, and reset view and ZIP options when the last document is removed.
- Avoid reopening the same document for every image while grouping identical copies. Keep exact byte comparisons and per-copy selection.
- Refresh both READMEs, Help, screenshots and offline checks. Include the screenshot files and verification guide in the release ZIP.

## 1.1.1 - 2026-11-05

- Shrink the Office drop target after adding documents and hide the empty results area until it is needed.
- Replace the busy toolbar with a clear selection/ZIP action, collapsible filters and secondary controls; tighten mobile spacing.
- Hide the fully-local-processing badge on narrow mobile screens without removing the privacy guidance.
- Preview bounded local SVG files in thumbnails and the preview dialog after rejecting active content and external references; preserve original bytes in downloads.
- Add SVG safety and loaded/empty-state regressions. Keep the app offline and bilingual.

## 1.1.0 - 2026-10-25

- Add bounded raster previews, enlargement, dimensions, byte sizes and relationship-based Office provenance.
- Add filters/sorting, optional exact-image grouping and explicit unique-copy ZIP manifests without losing selections.
- Move package processing and export into terminable Workers with generous resource budgets, CRC/path validation and explicit partial-save recovery.
- Explain uncropped originals, stabilize bilingual titles, move complete licenses into Help and replace the drop icon.
- Preserve offline standalone/self-extract HTML and strict document-byte deduplication. Add unit, worker lifecycle and real-browser regression coverage.

## 1.0.4 - 2026-10-10

- Keep the page stationary behind modal dialogs and make Clear confirmation content scrollable on short screens.
- Wrap the compact title/version without shrinking language and Help controls.
- Return keyboard focus to Choose files after confirmed clearing; preserve cancellation and extraction behavior.
- Add responsive dialog and actual Clear-handler regression coverage.

## 1.0.3 - 2026-10-09

- Add a genuine English screenshot for the app catalog and documentation.

## 1.0.2 - 2026-10-09

- Apply the supplied redesigned icon to the canonical SVG asset, app header, and embedded favicons across standalone releases.
- Preserve the original SVG artwork and viewBox; add regression checks for asset and release icon parity.

## 1.0.1 - 2026-10-06

- Standardize the local-processing badge and compact EN / JA target-language control, including localized accessible names, titles, and Help.
- Keep application processing, data formats, privacy boundaries, dependencies, and layouts unchanged.
- Add source and generated-artifact header regressions. Real-browser verification is tracked separately.


## 1.0.0 - 2026-08-17

- Align repository structure with `ttomohisa/htmlapps-template`.
- Add `src/index.template.html`, `app.config.json`, pinned dependency configuration, PowerShell build/verification scripts, and GitHub Actions workflows.
- Add gzip self-extracting HTML output.
- Add in-app confirmation before clearing selected files.
- Add build metadata display and template-style bilingual documentation.
- Keep root `index.html` and `office-image-extractor.html` as direct-access generated copies.
