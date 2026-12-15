# Offline verification

Use synthetic documents and test each HTML directly. A hosted preview or a Node test alone cannot verify offline use.

1. On Windows, run `./scripts/check-repository.ps1` while the pinned dependencies are available. Use the generated `dist/index.html` and `dist/index.self-extract.html`. The smaller variant requires gzip support through `DecompressionStream`.
2. Disconnect or block browser networking. Open each HTML through `file://` in a fresh tab. Monitor the browser network panel during startup, file selection, preview, grouping, and save. No runtime HTTP(S) requests should occur. Do not follow the repository link during this test.
3. In Japanese and English, check the single app heading, original-format subtitle, and absence of a header version. On desktop above 520px, check the local-processing badge, drag-and-drop guidance, and footer version, MIT license, and repository link. At 520px and below, the subtitle, badge, drag instructions, and footer should be hidden. Verify the picker still works at 320px. Drag-and-drop guidance should also stay hidden on touch devices without hover.
4. Open **?** and scroll to **アプリ情報 / About this app** at the end. Compare the version, UTC build time, and dependency count to `dist/dependency-manifest.json`. Expand the MIT and third-party notices by keyboard. Check that Close remains reachable on short screens, the page behind Help does not scroll, and Escape and a backdrop click close Help.
5. Try an unsupported file on its own. Confirm a message appears even though the results toolbar is hidden. Then import synthetic `.xlsx`, `.pptx`, and `.docx` files with known embedded originals through the picker. Also test desktop drag and drop. Check counts, available usage locations, and skipped audio/video.
6. Inspect a thumbnail, enlarge it, and save one unchecked image. Verify its bytes and confirm the ZIP selection is unchanged. Test a supported SVG and an SVG rejected for preview. Neither preview should contact an external host.
7. Filter to one image without changing selection. Check the hidden-selection count, then clear all image selections and select matching images. Download the ZIP and compare its files with the expected originals. Group identical images, then test the separate unique-copy export and check `_office-image-provenance.json`.
8. Remove a document that is the active filter. Verify the remaining documents are visible. Confirm **Clear all** and import again. Check that stale filters and the unique-copy option are gone. Repeat by removing the last file instead. Canceling the confirmation must preserve the session.
9. Interrupt a large operation and verify completed results remain available. Retry an interrupted document. Confirm that changing language does not lose files or selections.

## Automated checks

The repository check runs the Node regression tests. The PR build workflow also uses `tests/browser-qa.cjs` with Chromium against the Windows-built files. Review its screenshots and `result.json` separately from manual results; a successful startup check on one variant does not prove the full workflow on both.
