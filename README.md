# SWYNEX Task 1 – Service Booking Website (Build Responsive Pages)

> **Fictional practice project.** All data is synthetic. No real customers, businesses, payments, accounts, passwords or API keys are used.

## 1. Project overview
A responsive, simulated service booking website. It reads the supplied `practice-data.csv` (24 service records), shows each service as a card, lets visitors search and filter, and lets them submit a (simulated) booking that ends in a confirmation screen. Nothing is sent to a server or saved.

## 2. Objectives
- Create accessible service pages from supplied data (official Task 1 goal).
- Work on mobile, tablet and desktop.
- Keep original field names and units; never silently replace missing values.
- Validate data and handle empty or invalid input without crashing.
- Record validation cases with expected result, observed result and evidence.

## 3. Technologies used
HTML5, CSS3 (Grid, Flexbox, media queries), vanilla JavaScript (`fetch`, DOM), CSV parsing written by hand. No frameworks, no backend. Node.js is used **only** to run the test script.

## 4. Folder structure
```
SWYNEX-Task-1/
├── index.html              Page structure
├── style.css               Styles (blue/white theme, responsive)
├── script.js               Data functions + page behaviour
├── README.md               This file
├── PROJECT-REPORT.md       Original-to-output workflow
├── validation-results.csv  Completed validation-template.csv (T01-T03)
├── data/
│   ├── practice-data.csv   ORIGINAL input (unchanged)
│   ├── data-dictionary.csv ORIGINAL (unchanged)
│   ├── mock-input.json     ORIGINAL (unchanged)
│   └── tests/              Synthetic test inputs I created (empty.csv, invalid.csv)
├── evidence/
│   ├── screenshots/        Put YOUR real screenshots here
│   └── test-log.txt        Output of tests/run-tests.js
├── output/
│   └── processed-data.csv  Working output (original rows + validation columns)
└── tests/
    └── run-tests.js        Test runner (extra file, not part of the site)
```
`tests/` and `data/tests/` are the only additions to the required structure; they hold the synthetic test inputs and the script that executes the validation cases.

## 5. Setup and running locally
1. Install **VS Code** and the **Live Server** extension.
2. VS Code → *File → Open Folder…* → choose `SWYNEX-Task-1`.
3. Right-click `index.html` → **Open with Live Server**. (Alternative: in the VS Code terminal run `python -m http.server 8000`, then open `http://localhost:8000`.)

> Double-clicking `index.html` may show an error because browsers block `fetch()` on `file://` pages. The site then shows a clear message and a **Choose CSV manually** button as a fallback.

Optional test run (needs Node.js): `node tests/run-tests.js`

## 6. Data source
`data/practice-data.csv` supplied by SWYNEX – 24 records, 5 fields:

| Field | Meaning | Type used by the site |
|---|---|---|
| service_id | Synthetic identifier, kept as text | text |
| name | Sample A / B / C (kept as supplied) | text |
| duration_min | Duration in minutes | whole number |
| price | Price (no currency given, shown as supplied) | number |
| available_slot | Time slot, 24-hour HH:MM | text |

## 7. Input assumptions
- The first CSV row is the header; field names are never renamed.
- `price` has no currency in the data dictionary, so **no currency symbol is added**.
- `available_slot` is one slot per service, 24-hour `HH:MM`.
- Numbers are converted only in memory; the original file is never edited.
- Data loaded via `?data=` must be inside the project `data/` folder.

## 8. Validation rules
| Rule | Field | Valid when |
|---|---|---|
| R1 | service_id | present, and unique (first occurrence kept, later duplicates rejected) |
| R2 | name | present |
| R3 | duration_min | present, whole number from 1 to 480 |
| R4 | price | present, numeric, 0 or higher |
| R5 | available_slot | present, valid `HH:MM` (00:00–23:59) |

An invalid record is **not shown as a card and not deleted silently**. The page lists it (line number, ID, reasons) in a yellow notice, and `output/processed-data.csv` marks it `invalid` with notes. Header-only/empty files show an empty-state message; missing required columns or an unreadable file show an error message.

Booking form rules: service chosen; name 2+ letters; valid email format; date present and not in the past.

## 9. Design decisions
- Mobile-first CSS: one column on phones, two on tablets (≥700px), three on desktop (≥1000px) with a hamburger menu below 1000px.
- Blue/white palette, subtle fade/hover animations, disabled if the user prefers reduced motion.
- Accessibility: every input has a `<label>`, skip link, visible focus outline, `aria-live` result counts, errors linked with `aria-describedby`, `aria-expanded` on the menu button, Esc closes the menu, all controls work with the keyboard.
- Data is inserted with `textContent` (never raw HTML) so odd data cannot inject markup.
- Slot is taken from the selected service (read-only in the form) so the booking matches the data.

## 10. Testing results
Full evidence: `validation-results.csv` and `evidence/test-log.txt`.

| ID | Case | Input | Expected | Observed | Result |
|---|---|---|---|---|---|
| T01 | Normal | practice-data.csv | 24 read, 24 valid | 24 read, 24 valid, 0 rejected | Pass |
| T02 | Empty input | data/tests/empty.csv, empty text | No crash, empty state | 0 valid, no crash; page shows "No services available" | Pass |
| T03 | Constraint violation | data/tests/invalid.csv (8 rows) | Bad rows rejected with reasons | 1 valid, 7 rejected (negative price, duration 0, bad slot, missing name, non-numeric duration, missing price, duplicate ID) | Pass |

**How these were executed:** T01–T03 plus 9 search/filter/booking checks ran through `node tests/run-tests.js` using the real functions from `script.js` (all passed). During the build, the site was also loaded in headless Chrome at 1280, 820 and 375 px wide: 24 cards displayed, search/filter/reset worked, booking errors and confirmation appeared, no horizontal overflow, and the browser console showed no errors.

**Still your job:** the screenshots in `evidence/screenshots/` are **not** included – capture your own (see section 12) and update the evidence column if you wish.

## 11. Limitations
- Bookings are simulated: nothing is stored, emailed or checked for double-booking.
- One slot per service; no calendar of dates/availability.
- Price has no currency (not given in the data).
- Simple CSV parser (handles quotes, but not line breaks inside quoted cells).
- Tested in Chrome only (headless); not tested on real phones or other browsers.
- Accessibility was checked by code review and keyboard flow, not with a screen reader.

## 12. Beginner guide

### Test every feature
1. **Normal data:** page shows "24 records read · 24 valid" and 24 cards.
2. **Search:** type `sample a` → 6 cards; `0007` → 1 card; `zzz` → "No services match".
3. **Filters:** Time slot = 09:00 → 4 cards; Max price 200 + Name = Sample B → 4 cards; Reset clears all.
4. **Booking:** press *Confirm booking* empty → red errors; click *Book this service* on a card, fill fake details (`Test User`, `test@example.com`, a future date) → confirmation card.
5. **Empty case:** open `index.html?data=data/tests/empty.csv` (with Live Server running).
6. **Invalid case:** open `index.html?data=data/tests/invalid.csv` → 1 card + yellow list of 7 rejected records.
7. **Responsive:** press F12 → device toolbar icon → try 375 px, 820 px, 1280 px; test the menu button on small screens.
8. **Keyboard:** use Tab / Shift+Tab / Enter; focus outline should always be visible.
9. **Console:** F12 → Console should show no red errors.

### Capture genuine screenshots (save in `evidence/screenshots/`)
Use Windows+Shift+S (Windows) or Cmd+Shift+4 (Mac). Suggested names: `T01-normal.png`, `T02-empty.png`, `T03-invalid.png`, `mobile-375.png`, `tablet-820.png`, `desktop.png`, `booking-confirmation.png`, `console-clean.png`.

### Upload to a public GitHub repository
1. Create a free account at github.com → **New repository** → name `SWYNEX-Task-1` → **Public** → Create.
2. In VS Code terminal (inside the project folder):
```
git init
git add .
git commit -m "SWYNEX Task 1 - responsive service booking pages"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/SWYNEX-Task-1.git
git push -u origin main
```
3. Open the repository link in a private window to confirm it is public and all files are visible.

### Prepare the SWYNEX submission
Submit the repository link and be ready to explain: (1) what the site does, (2) how `practice-data.csv` becomes cards, (3) the five validation rules, (4) the three tests and your own screenshots, (5) the limitations above. Tick each item of `submission-checklist.pdf` before sending.
