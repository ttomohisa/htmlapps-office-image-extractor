# Offline verification

Use synthetic documents with known contents. Check both HTML files directly. A hosted preview or a Node test alone cannot verify offline use.

## Prepare the files

- **Release ZIP:** Unzip it first. Open `htmlapps-office-image-extractor-vX.Y.Z.html` and `htmlapps-office-image-extractor-vX.Y.Z.self-extract.html` separately, replacing `vX.Y.Z` with the release tag. The included build manifests use the original build names `index.html` and `index.self-extract.html`. Their SHA-256 values apply to the corresponding versioned HTML files. To verify the published downloads, put both HTML assets, the ZIP and `SHA256SUMS.txt` together and run `sha256sum -c SHA256SUMS.txt` where available.
- **Source build:** On Windows, run `./scripts/check-repository.ps1` with the pinned packages available. Use `dist/index.html` and `dist/index.self-extract.html`. The manifests are in `dist/`.
- **Browser:** The smaller HTML needs gzip support through `DecompressionStream`. Open each file through `file://` in a fresh tab with networking blocked. Record the browser, version and OS. Check for runtime HTTP(S) requests during startup, import, preview, grouping and download. There should be none. Do not follow the repository link during this check.

**Local-file compatibility:** Linux WebKit 26 can open the HTML but fail to read a local document from a Worker (`NotReadableError`). This was observed with `file://`, not the hosted app. Test a regular HTML download in Chrome or Firefox if this occurs. This result does not establish Safari behavior on macOS or iOS.

## Open, import and inspect

1. In Japanese and English, check the single heading and absence of a header version. At 320px and 520px, the file picker should work and the subtitle, local-processing badge and footer should be hidden. At 521px, 600px and 820px, check that the subtitle and badge are visible while the footer stays hidden. At 821px, the footer should also show the version, MIT license and repository link. Drop instructions should appear only above 520px on devices with hover.
2. Open **?** and scroll to **アプリ情報 / About this app** at the end. Compare the version, UTC build time and dependency count to `dependency-manifest.json`. Use the keyboard to expand the app license and the single third-party section, including its nested licenses. Scroll to the final line of the last license. Check that Close stays visible on short screens and the page behind Help stays still. Escape should close Help and return focus to **?**. Reopen Help and check backdrop dismissal.
3. Try an unsupported file on its own. Confirm that a message appears even when the results toolbar is hidden. Import synthetic `.xlsx`, `.pptx` and `.docx` files with known media through the picker and by desktop drag and drop. Verify image and skipped-media counts and the initial selection of all images.
4. Prepare a presentation with an image on the second slide, a Word header image and an Excel sheet with a distinctive name. Search for `スライド 2` / `Slide 2`, `ヘッダー` / `Header` and the sheet name. Check the same files in both UI languages. Confirm that switching language keeps the search and selection.
5. With a document loaded, open **About this app** and use **Copy version info**. Check the localized confirmation and paste into a local editor. Expect only the app name, version, UTC build time and any available variant and source revision. Deny clipboard access and repeat. The same text should be selected for manual copying. Switch languages and check the button, messages and manual selection again.

## Check exactly what goes into a ZIP

1. Start with three different images selected and filter to one. Verify a total of three selected with two hidden, even after collapsing **Filter & sort**. Download a ZIP and verify all three originals. Filtering alone must not change selection.
2. Use **Select matches only**. Expect one selected, none hidden and only that original in the ZIP. Filter to a second image and use **Add matches**, then **Deselect matches**. Expect two selected, then just the first. Try a query with no results: all three match actions must be unavailable without changing the selection.
3. Open **More filters** and set minimum width, height and a size range in bytes. Confirm that closing it does not discard the limits. **Clear filters** should clear the limits and text, not the sort order or selection. Test more than 100 matching rows across pages and collapsed documents. Check that other pages do not inflate the filtered-out count.
4. Group byte-identical images in different documents. Check that selecting only matches does not include a nonmatching copy. Check the group’s individual sources. The default ZIP must preserve selected copies in separate document folders. Enable the separate unique-copy option and verify the original bytes and `_office-image-provenance.json` against the selected sources.

## Review, save and recover

1. Open a thumbnail. Use **Previous**, **Next** and the arrow keys to browse sorted matches across pages and documents. Verify boundaries, filenames and displayed images. Move quickly between large images to check for stale previews. Try a supported SVG and an SVG rejected for preview. The latter must not fetch resources or block navigation.
2. Toggle **Include in ZIP**. Check that **Include this copy in ZIP** changes only the displayed member of an identical group. Use **Save original** on an unchecked image and compare its bytes with the embedded original. The download must not change selection. Close with Escape, the close button and a backdrop click; verify the list, selection and keyboard focus.
3. Remove a document that is the active filter. Check that its filter disappears without clearing other valid criteria. Cancel **Clear all** and verify that the session remains intact. Confirm it, then import again. Check that stale filters, sort order, grouping and unique-copy export are reset. Repeat by removing the last document.
4. Interrupt a large operation, check completed results and retry an interrupted document. For a partial export, check that the app asks before downloading and lists the omissions in the manifest.

## Automated checks

The repository check runs Node regression tests. PR builds also run `tests/browser-qa.cjs` with Chromium against Windows-built artifacts. Review the screenshots and `result.json` separately from manual results. A startup check alone does not prove that the browser can read local documents from a Worker.
