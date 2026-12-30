# Carefolio

A local development prototype for personal checkups and treatment history. Use synthetic records while evaluating it. Choose **Sign in** or **Create account** on the mountain landing page for persistent data. The sign-in window fades to 50% opacity and drifts after 15 seconds of inactivity. Interacting pauses it. Reduced motion disables drifting. Signed-out visits to /checkups still use temporary sample records.

## Install Carefolio

Open the HTTPS site in a regular browser window. In Chrome or Edge, choose **Install Carefolio** on the sign-in screen or in account preferences when offered. You can also use the browser's install menu. On iPhone or iPad, open the site in Safari and choose **Share → Add to Home Screen → Add**. Enable **Open as Web App** if offered.

Medical records, reports, edits and sign-in require a connection. The service worker stores only a public offline page in Cache Storage. It retries the original URL when the connection returns. The service worker runs in production builds on HTTPS or localhost. Increment the offline cache version in `public/sw.js` when changing `public/offline.html`.

Run `node generate-icons.mjs` after changing the SVG. Run `npm run build` followed by `node pwa-test.mjs` to test installation and offline recovery against an isolated local server. Both scripts use Chrome.

## Run locally

Install Node.js 22.12+ and Docker Desktop with Linux containers. From this folder run the following commands. Run the first command only once. It creates a private .env with random database and JWT secrets and refuses to overwrite an existing file.

```sh
node setup.cjs
docker compose up -d --wait db
npm ci
npm run db
npm run build
npm start
```

Open [Carefolio](http://127.0.0.1:4173). For development, use `npm run dev` in place of the build and start steps. Reload manually after client changes and restart for server changes. Stop the foreground process with Ctrl+C. Stop the database with `docker compose stop db`. Keep .env and the database volume together.

To run both services in Docker, stop any existing app on port 4173 and run `docker compose up -d --build` after creating .env. The two launch modes share the database. The container uses an uploads volume and the host uses ./uploads. Copy the files when switching modes or use the same private S3 bucket in both. Avoid switching storage with live records.

## User profile

Select your initials or **My account**. Bio-Name is separate from the account name. Age updates from DOB. NRIC is masked by default. Select **Other** for a blood group outside the eight listed ABO/Rh options. Choose **Save profile** to persist your entries.

The server encrypts profile fields in a separate table. Keep a secure backup of `PROFILE_KEY` separately from database backups. Losing or replacing it prevents reading saved profiles. Fresh installations generate the key in `setup.cjs`. For an existing installation with no previous profile data or key, run `node setup-profile-key.cjs` once before restarting. Use `node --import tsx profile-test.mjs` for a local check with synthetic accounts.

## Administration

Open [Admin sign in](http://127.0.0.1:4173/admin). On a fresh database run `npm run setup:admin` once on the host after `npm run db`. It creates a dedicated administrator only if none exists. The temporary credentials are in the local, ignored `.env.admin-login` file. Keep it private. The host server removes it after the initial password change. When using a separate container, delete the host copy after that change.

- **Users** supports search, creation, editing, role assignment, password reset and permanent deletion. A reset signs out existing sessions and requires the user to change the temporary password. Share it privately. To delete an account and its associated records and attachments, type its exact email address. Admins cannot delete or demote themselves.
- **Tests → Import from checkups** adds missing definitions from saved checkups across accounts. It reads test names, units and limits without selecting patient identifiers or measured values. The local dictionary recognizes English and Chinese names and common aliases. The importer skips existing definitions, unknown names and conflicting ranges. Add skipped tests manually after checking the source report. Different units stay separate. Select **Add from test catalog** in the checkup form to prefill a new row, then verify the limits against the actual report. Catalog changes leave historical results unchanged.
- **Test groups** lets admins create, search, rename and delete groups with an optional Chinese name. On a fresh database, `node seed-test-groups.mjs` adds Haematology and General Biochemistry. In **Tests**, use **Group** when adding or editing a test. Deleting a group moves its tests to **Ungrouped** and preserves all results.
- **Tests → Auto-assign groups** matches ungrouped tests by known names and aliases. It creates missing groups as needed and leaves existing assignments intact. Search for **Ungrouped** to review unknown names and assign them manually.
- In **Tests → Add test** or **Edit**, select **Reference ranges → Custom ranges and statuses**. Set two to twenty ordered ranges, enter a status for each, and optionally supply Chinese text and select **Highlight**. The upper boundary uses `<` or `≤`. The following range starts at the same cutoff with the complementary operator. The last range extends upward without a limit. Verify the previews against the report before saving.
- Custom rules use the first and last cutoffs for the catalog Low and High fields. Checkups use the current status definitions when the name, unit and saved limits match. Changing labels or intermediate cutoffs can update how existing results appear. Saved values and limits are preserved. The dashboard excludes custom results from its numeric in-range count. Select **Standard** to return to Low, In range and High.
- Run `node admin-test.mjs` with the local app and Chrome available to exercise the administration workflows with disposable accounts.

## Features and limits

Signed-in members can optionally use [OpenAI Vision capture](SERVICES.md#openai-vision--文件辨識) for checkups and treatment records. The following local OCR workflow remains available without an API key.

- Choose **Checkups → Add record → Import report**. Select a PDF, JPEG, PNG, WebP or GIF up to 25 MB. Fill in the report title, date and provider. Check every extracted row against the original, correct or remove mistakes and add missed results before confirming review. Equal limits count as in range. Trends match test names ignoring case and require identical units.
- PDF.js reads selectable text on the first 12 pages. Pages without a complete matching row and standalone images use Tesseract OCR in English, with Traditional or Simplified Chinese added when the matching interface language is selected. The app serves the OCR model and workers locally. Recognition runs in the browser with a two-minute timeout. In demo mode only the form values are kept in memory. With an account, saving uploads the original file and saves reviewed fields. Raw extracted text is discarded when you close the form.
- Checkups can contain a summary, test results or both. Enter height in centimetres and weight in kilograms to calculate BMI automatically, or enter BMI directly if either measurement is missing. Enter both blood pressure readings together. Pulse and SpO₂ are optional.
- When viewing a checkup, collapse **Checkup summary** to hide the date, provider and measurements. Select **Edit checkup** at the top right to make changes. On Add and Edit, collapse the import, report summary and new result sections independently.
- On View, Add and Edit, combine **Search tests** with **Test group** to narrow the displayed rows. The count shows matching rows out of the total. Saving includes all rows, including edits hidden by the filters. **Clear filters** restores the full list.
- Select a column heading to sort results, then select it again to reverse the order. Sorting changes only the displayed order. During editing the active row stays in place until focus leaves it. Missing values sort last.
- The supplied EBV VCA IgA report uses Negative below 11.1 AU/mL, Equivocal from 11.1 through 12.0, and Positive above 12.0. These labels apply to matching IgA results with that unit and those saved limits. The dashboard excludes these results from its numeric in-range count.
- Use the highlighted first row to enter a test or choose a catalog definition. Select **Add test** or press Enter in the row to move it into **Test results**. The first row clears for the next test. Save the checkup to keep your changes.
- Type part of a test name, abbreviation or Chinese translation in any test row. Click a suggestion or use the arrow keys and Enter. Escape closes the list. Selecting a definition fills blank units and compatible missing limits, preserving existing values. Check the unit and limits before saving.
- Checkups open on dedicated pages for adding, viewing and editing. Local extraction and OpenAI Vision match imported numeric results against catalog names, translations and recognized aliases. A unique compatible match fills missing Unit, Low and High fields. Review the marked defaults against the report. Conflicting units or multiple possible matches require manual review.
- For an unknown name, select **Add new test** in the imported row. Check the name, translation, unit and limits before submitting. Signed-in users can reuse their proposed definitions immediately. Administrators can approve or dismiss proposals in **Admin → Tests**. The proposal excludes the measured value and report file. Demo proposals only apply to the current form.
- The local parser expects one test per line with a numeric result, such as `Glucose 92 mg/dL 70 - 99` or `Glucose 92`. It also accepts units after the range. It can miss or misread complex tables, decimal commas, handwritten text, partial scans, one-sided thresholds and mixed text/image pages. Check the original for missing or incorrect rows. The app does not interpret diagnoses or recommend treatments.
- Open an entry in **Treatments → Edit treatment** to change the original visit, add dated follow-ups with **Add treatment**, or import a PDF or image. Each import creates one editable visit under the same concern. Local capture reads single-line labels such as `Visit date: 2025-03-07`, `Clinic: South clinic`, `Treatment: Follow-up review` and `Notes: Example` in English or Chinese. Fill in missing fields and verify the document before saving. Each save accepts one new attachment. Earlier files stay with the record. Search includes follow-up treatments, notes, providers and dates. The list shows the latest visit date.
- Self-registered accounts have MEMBER access. Use **Users** to assign VIEWER for read-only access. The admin panel does not display individual health records. In-app notices are created when records are added. Notices retain record titles after deletion.
- Open a checkup under **Checkups → Edit checkup** to change saved results, add tests manually or import additional results from a PDF or image. Each save can add one more report. Earlier attachments remain available. Review the appended rows for duplicate tests before saving. Each file is limited to 25 MB. The app supports PDF, common images, audio and video. Local files are stored outside the production web root. To enable S3, set S3_BUCKET, AWS_REGION, AWS credentials via the SDK provider chain, and optionally S3_ENDPOINT. Use a private bucket.
- To enable email activity notices, set SMTP_URL and MAIL_FROM. Email is opt-in. See the [configuration guide](SERVICES.md) for provider setup and local testing. Push notifications are deferred.
- This prototype uses local HTTP, Prisma db push and simple file type checks. Before handling real health information, review privacy and retention needs, implement production migrations, HTTPS with SECURE_COOKIES=true, account recovery, request throttling, content inspection, encryption, backup and recovery, and access auditing.

## Checks

Run `node --import tsx --test parseReport.test.mjs` for parser tests. With the app running and Chrome installed, run `node report-test.mjs` for browser-generated text PDF, PNG and scanned PDF fixtures. These use demo mode and check the mobile review workflow and network requests.

With the app running locally, Chrome installed and email disabled, run `node smoke.mjs` from this folder. It uses two temporary accounts and removes them on completion. Screenshots go to the system temporary directory. It checks responsive layout, registration, file retrieval and isolation, record persistence, treatment search, token refresh, deletion, logout, login and viewer permissions.

The React client uses React Router, TanStack Query, Axios, Tailwind and a local shadcn-style Button built with Radix Slot and class-variance-authority. The Express API and Prisma schema live in server.ts and prisma/schema.prisma. Shared validation and comparisons are in model.ts.


