# Ordinary Office files for regression testing

These are synthetic documents containing only small, programmatically drawn rectangles.

- `native-in-cell.xlsx`: created by XlsxWriter 3.3.5. Inventory has one inserted floating picture and one in-cell picture; Archive is hidden and has another in-cell picture.
- `native-in-cell-mixed.xlsx`: created with XlsxWriter and dynamic-array metadata; includes optional alt descriptions, repeated pictures across visible and very-hidden sheets, and floating pictures.
- `oriented-photos.docx`: created by python-docx with two 60 × 40 synthetic JPEGs. The first uses EXIF orientation 6 and the second orientation 1.
- `orientation-6.jpg`: the first JPEG reproduced outside the Word file.

The app and tests require no Python package; these are fixed Office fixtures.
