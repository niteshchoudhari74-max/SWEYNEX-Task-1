// Runs the three validation cases against the REAL functions in script.js.
// Usage (from the project folder):  node tests/run-tests.js
// Output is printed AND saved to evidence/test-log.txt
const fs = require("fs");
const path = require("path");
const app = require("../script.js");

const root = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const log = [];
const say = (s) => { console.log(s); log.push(s); };
const results = [];

function check(id, name, input, expected, fn) {
  let observed, pass;
  try { ({ observed, pass } = fn()); }
  catch (e) { observed = "CRASH: " + e.message; pass = false; }
  results.push({ id, name, input, expected, observed, pass });
  say(`[${pass ? "PASS" : "FAIL"}] ${id} ${name}\n   observed: ${observed}`);
}

say("SWYNEX Task 1 - validation run " + new Date().toISOString());
say("Runner: Node " + process.version + " | functions loaded from script.js\n");

// T01 - normal case: all 24 supplied records
check("T01", "Normal input", "data/practice-data.csv (24 records)",
  "24 records read, 24 valid, 0 rejected, every record's 5 fields intact",
  () => {
    const v = app.validateAll(app.parseCSV(read("data/practice-data.csv")));
    const first = v.valid[0], last = v.valid[23];
    const intact = first.service_id === "SERVICE-0001" && first.price === 306 && first.duration_min === 84 &&
      first.available_slot === "11:00" && last.service_id === "SERVICE-0024" && last.price === 207;
    const observed = `${v.total} read, ${v.valid.length} valid, ${v.issues.length} rejected; first/last record intact: ${intact}`;
    return { observed, pass: v.total === 24 && v.valid.length === 24 && v.issues.length === 0 && intact };
  });

// T02 - empty input: header only + completely empty text
check("T02", "Missing or empty input", "data/tests/empty.csv (header row only) and an empty string",
  "No crash; 0 valid records, so the page shows the 'No services available' empty state",
  () => {
    const v = app.validateAll(app.parseCSV(read("data/tests/empty.csv")));
    const v2 = app.validateAll(app.parseCSV(""));
    const observed = `header-only: ${v.total} rows, ${v.valid.length} valid; empty string: ${v2.total} rows, headers=${app.parseCSV("").headers.length}, no crash`;
    return { observed, pass: v.valid.length === 0 && v.total === 0 && v2.valid.length === 0 };
  });

// T03 - constraint violation
check("T03", "Constraint violation", "data/tests/invalid.csv (8 rows: 1 valid, 7 broken)",
  "Valid record kept; negative price, duration 0, bad slot, missing name, non-numeric duration, missing price and duplicate ID are rejected with reasons",
  () => {
    const v = app.validateAll(app.parseCSV(read("data/tests/invalid.csv")));
    const lines = v.issues.map(i => `line ${i.line}: ${i.problems.join("; ")}`);
    const observed = `${v.total} read, ${v.valid.length} valid, ${v.issues.length} rejected -> ` + lines.join(" | ");
    const rejectedLines = v.issues.map(i => i.line).join(",");
    return { observed, pass: v.valid.length === 1 && v.issues.length === 7 && rejectedLines === "3,4,5,6,7,8,9" };
  });

say("\n--- Extra checks (search, filter, booking form) ---");
const all = app.validateAll(app.parseCSV(read("data/practice-data.csv"))).valid;
const extra = [];
function extraCheck(name, ok, detail) { extra.push({ name, ok, detail }); say(`[${ok ? "PASS" : "FAIL"}] ${name} (${detail})`); }

let r = app.filterServices(all, { search: "sample a" });
extraCheck("Search 'sample a'", r.length === 6 && r.every(s => s.name === "Sample A"), r.length + " results");
r = app.filterServices(all, { search: "0007" });
extraCheck("Search '0007'", r.length === 1 && r[0].service_id === "SERVICE-0007", r.length + " result");
r = app.filterServices(all, { slot: "09:00" });
extraCheck("Filter slot 09:00", r.length === 4, r.length + " results");
r = app.filterServices(all, { name: "Sample B", maxPrice: 200 });
extraCheck("Filter Sample B and max price 200", r.length === 4, r.length + " results");
r = app.filterServices(all, { maxDuration: 20 });
extraCheck("Filter max duration 20", r.length === 3, r.length + " results");
r = app.filterServices(all, { search: "zzz" });
extraCheck("Search with no match", r.length === 0, "0 results, no crash");
r = app.filterServices(all, { sort: "price-asc" });
extraCheck("Sort price low to high", r[0].price === 81 && r[23].price === 433, "first " + r[0].price + ", last " + r[23].price);

const good = { serviceId: "SERVICE-0001", name: "Test User", email: "test@example.com", date: "2030-01-01" };
extraCheck("Booking form: valid input", Object.keys(app.validateBooking(good, all, "2026-12-15")).length === 0, "no errors");
const bad = app.validateBooking({ serviceId: "", name: "", email: "nope", date: "2020-01-01" }, all, "2026-12-15");
extraCheck("Booking form: invalid input", Object.keys(bad).length === 4, Object.keys(bad).join(", ") + " flagged");

// processed-data.csv
const validation = app.validateAll(app.parseCSV(read("data/practice-data.csv")));
fs.writeFileSync(path.join(root, "output/processed-data.csv"), app.buildProcessedCSV(validation));
say("\nWrote output/processed-data.csv (" + validation.rows.length + " rows)");

// validation-results.csv
const q = (s) => '"' + String(s).replace(/"/g, '""') + '"';
const evidence = {
  T01: "evidence/test-log.txt (line T01); browser screenshot to be added by student: evidence/screenshots/T01-normal.png",
  T02: "evidence/test-log.txt (line T02); browser screenshot to be added by student: evidence/screenshots/T02-empty.png",
  T03: "evidence/test-log.txt (line T03); browser screenshot to be added by student: evidence/screenshots/T03-invalid.png"
};
const csv = ["test_id,test_case,input,expected,observed,pass_fail,evidence"].concat(
  results.map(t => [t.id, t.name, t.input, t.expected, t.observed + " [executed in Node]", t.pass ? "Pass" : "Fail", evidence[t.id]].map(q).join(","))
).join("\n") + "\n";
fs.writeFileSync(path.join(root, "validation-results.csv"), csv);
say("Wrote validation-results.csv");

const failed = results.filter(t => !t.pass).length + extra.filter(e => !e.ok).length;
say(`\nSummary: ${results.length - results.filter(t => !t.pass).length}/${results.length} validation cases passed, ${extra.filter(e => e.ok).length}/${extra.length} extra checks passed`);
fs.mkdirSync(path.join(root, "evidence"), { recursive: true });
fs.writeFileSync(path.join(root, "evidence/test-log.txt"), log.join("\n") + "\n");
process.exit(failed ? 1 : 0);
