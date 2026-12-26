# oncoredact.io

The `docs` folder is a complete browser edition. The PDF reader, OCR engine, language packs, rules and reference data are included. No R installation, server process or API key is needed.

## Publish to rahulnath04/OncoRedact.github.io

1. Extract the ZIP on your computer. Keep the folder structure intact.
2. Go to [the repository](https://github.com/rahulnath04/OncoRedact.github.io) and select the `main` branch. From the repository root, choose **Add file → Upload files**. Drag the entire extracted **docs** folder into the upload area. Commit the upload to `main`. Check that `docs/index.html`, `docs/main.js`, `docs/assets`, `docs/data` and `docs/lib` are present. Keep your existing root files.
3. Open [Settings → Pages](https://github.com/rahulnath04/OncoRedact.github.io/settings/pages). Under **Build and deployment**, select **Deploy from a branch**, branch **main**, folder **/docs**. Click **Save**.
4. When GitHub finishes deployment, click **Visit site**. The expected project URL is [https://rahulnath04.github.io/OncoRedact.github.io/](https://rahulnath04.github.io/OncoRedact.github.io/). Check the repository's **Actions** tab for any Pages build errors.
5. Choose **Try a sample report**. Check both pages, mark each reviewed, confirm and download the Markdown. Clear the document and try **Processing settings → Text extraction → OCR every page** with the same sample.

[GitHub Pages publishing instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Verify with synthetic data

- The sample is fictional. TMC and Tata Medical Center, Kolkata should both map to `<Organisation_1>`. The same patient and JC/MRN should keep their tags across pages. Check the Doctor Id. column and the preserved headings.
- The two visit dates on page 2 should match each other, differ from the original and leave 14:35:10 intact. The standalone diagnosis year stays 2025. Each document gets a fresh nonzero shift within 90 days either way. Ambiguous dates default to day first. A year in first position defaults to year-month-day when ambiguous. Month-only inputs use the first of the month and keep month precision by default. The default random shift excludes small positive offsets when necessary to ensure the displayed month changes.
- The default Markdown is one continuous line with literal tags. The layout option encodes spacing and line breaks in a single line. Use a plain-text viewer for literal tags. Rendering depends on the Markdown software. Neither format preserves the original page graphics.
- Only one PDF at a time, up to 30 MB and 75 pages. OCR and large files require sufficient device memory. Use a current browser with JavaScript and WebAssembly enabled. Directly opening index.html from the filesystem may block module and worker loading.

## Protect records

Keep patient PDFs, screenshots, exports, dictionaries containing real patient identifiers and credentials out of the repository. The app processes documents in the browser. The host receives ordinary requests for site files. Browser extensions, shared devices and synced downloads can expose information. Protect the hosting account, repository and devices used for this work.

Use synthetic data until the workflow has been approved and validated by your institution. Automated rules and OCR may miss identifying information or alter clinical text. The medicine reference is incomplete. Compare every page with the original. A shifted full date is still a full date, and years can identify ages over 89. This tool does not establish HIPAA de-identification. See the [HHS guidance](https://www.hhs.gov/hipaa/for-professionals/special-topics/de-identification/index.html). The original PDF remains unchanged.

## Maintenance

Edit the files under `docs` to update the GitHub Pages copy. The GitHub deployment and the separately hosted public site are independent. Retain all included licence and attribution files. See `docs/data/SOURCES.txt` and `docs/lib/NOTICES.txt`. The browser edition adapts the local Shiny rules. Differences in extraction, OCR, layout and pattern matching can produce different suggestions.
