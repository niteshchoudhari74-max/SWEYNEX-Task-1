# Project Report – Original-to-Output Workflow

**Project:** SWYNEX Task 1 – Build Responsive Pages (simulated service booking site)
**Data:** synthetic practice data only. No real clients, customers or systems.

## 1. Inputs
| File | Role | Changed? |
|---|---|---|
| `data/practice-data.csv` | Source of the 24 service records | No (byte-identical copy of the supplied file) |
| `data/data-dictionary.csv` | Field meanings | No |
| `data/mock-input.json` | Supplied JSON version of the same 24 records; kept for reference, not used by the page | No |
| `validation-template.csv` | Template for tests | Completed copy saved as `validation-results.csv` |
| `data/tests/empty.csv`, `data/tests/invalid.csv` | Synthetic inputs I created for tests T02 and T03 | New |

## 2. Workflow
1. **Record assumptions** (README section 7) before coding: field names kept, price has no currency, slots are 24-hour HH:MM.
2. **Read** – `script.js` fetches `data/practice-data.csv` and `parseCSV()` splits it into rows, keeping every cell as original text plus its line number.
3. **Validate** – `validateAll()` applies rules R1–R5 to each row. Valid rows get `duration_min` and `price` converted to numbers (in memory only). Invalid rows are collected with reasons.
4. **Display** – valid records become service cards; rejected records are listed in a visible notice, not hidden.
5. **Interact** – search, filters and sort run on the valid list; "Book this service" fills the booking form; the form is validated; a valid submit shows the confirmation card.
6. **Working output** – `output/processed-data.csv` holds all 24 original rows with two added columns, `validation_status` and `validation_notes`.
7. **Test** – `tests/run-tests.js` runs T01–T03 and extra checks against the real functions and writes `evidence/test-log.txt` and `validation-results.csv`.

## 3. Transformations (all documented)
| What | From | To | Why |
|---|---|---|---|
| duration_min, price | text in CSV | numbers in memory | needed for sorting/filtering |
| Added columns in output | – | `validation_status`, `validation_notes` | show which rows are valid and why others are not |
| Nothing else | | | field names, values and units are unchanged |

Result on the supplied file: 24 read → 24 valid → 0 rejected, so `processed-data.csv` has all 24 rows marked `valid`.

## 4. Validation summary
| ID | Case | Result | Evidence |
|---|---|---|---|
| T01 | Normal input (24 records) | Pass | `evidence/test-log.txt` |
| T02 | Empty / header-only input | Pass | `evidence/test-log.txt` |
| T03 | Invalid records (7 of 8 rows) | Pass | `evidence/test-log.txt` |

Tests were executed with Node against the real site functions. Browser behaviour (24 cards, filters, booking, responsive widths, clean console) was also checked in headless Chrome during the build. Student-captured screenshots belong in `evidence/screenshots/`.

## 5. Assumptions and limitations
See README sections 7 and 11. In short: simulated bookings only, one slot per service, no currency, simple CSV parser, limited browser testing.
