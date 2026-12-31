# Contributing

Contributions are welcome when they preserve the local-first, self-contained design.

1. Edit `src/index.template.html` and related configuration/docs.
2. Keep dependency versions pinned in `dependencies.json`.
3. Run `./scripts/check-repository.ps1` on Windows. To include the source revision in the checked-in HTML files, commit the build inputs first, then rebuild and commit the generated files. Builds with uncommitted input changes or no Git metadata link to the repository without a revision.
4. Test at least one relevant Excel, PowerPoint, or Word document.
5. Do not include confidential Office files in commits, issues, or pull requests.
