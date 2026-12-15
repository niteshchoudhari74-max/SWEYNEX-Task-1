/* =========================================================
   SWYNEX Task 1 - Service Booking Website
   Vanilla JavaScript. Two parts:
     PART 1 - Data functions (parse CSV, validate, search/filter, export).
              These have no DOM code so they can also be tested in Node.
     PART 2 - Page code (render cards, filters, booking form).
   ========================================================= */

/* ---------------------------------------------------------
   PART 1 - DATA FUNCTIONS
   --------------------------------------------------------- */

var EXPECTED_FIELDS = ["service_id", "name", "duration_min", "price", "available_slot"];
var DEFAULT_CSV_PATH = "data/practice-data.csv";

/** Split one CSV line into cells. Handles "quoted, values". */
function splitCSVLine(line) {
  var cells = [];
  var current = "";
  var inQuotes = false;
  for (var i = 0; i < line.length; i++) {
    var ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') { current += '"'; i++; }
      else if (ch === '"') { inQuotes = false; }
      else { current += ch; }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      cells.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current);
  return cells;
}

/**
 * Turn CSV text into { headers, rows }.
 * Each row keeps the ORIGINAL text of every cell (nothing is converted here)
 * and a _line number so problems can be reported precisely.
 */
function parseCSV(text) {
  if (typeof text !== "string") { return { headers: [], rows: [] }; }
  text = text.replace(/^﻿/, ""); // remove BOM if present
  var lines = text.split(/\r?\n/).filter(function (l) { return l.trim() !== ""; });
  if (lines.length === 0) { return { headers: [], rows: [] }; }

  var headers = splitCSVLine(lines[0]).map(function (h) { return h.trim(); });
  var rows = [];
  for (var i = 1; i < lines.length; i++) {
    var cells = splitCSVLine(lines[i]);
    var row = { _line: i + 1 };
    headers.forEach(function (h, idx) {
      row[h] = cells[idx] === undefined ? "" : cells[idx].trim();
    });
    rows.push(row);
  }
  return { headers: headers, rows: rows };
}

/**
 * VALIDATION RULES (documented in README):
 *  R1 service_id : required, not empty, must be unique
 *  R2 name       : required, not empty
 *  R3 duration_min: required, whole number, 1 to 480 minutes
 *  R4 price      : required, a number, 0 or more (negative = invalid)
 *  R5 available_slot: required, 24-hour time HH:MM (00:00 to 23:59)
 * An invalid record is NOT shown as a service and NOT deleted silently:
 * it is reported in "issues" with its line number and reasons.
 */
function validateRecord(row) {
  var problems = [];

  var id = (row.service_id || "").trim();
  var name = (row.name || "").trim();
  var durText = (row.duration_min || "").trim();
  var priceText = (row.price || "").trim();
  var slot = (row.available_slot || "").trim();

  if (id === "") problems.push("service_id is missing");
  if (name === "") problems.push("name is missing");

  var duration = NaN;
  if (durText === "") {
    problems.push("duration_min is missing");
  } else if (!/^\d+$/.test(durText)) {
    problems.push("duration_min '" + durText + "' is not a whole positive number");
  } else {
    duration = Number(durText);
    if (duration < 1 || duration > 480) {
      problems.push("duration_min " + duration + " is outside 1-480");
    }
  }

  var price = NaN;
  if (priceText === "") {
    problems.push("price is missing");
  } else if (isNaN(Number(priceText))) {
    problems.push("price '" + priceText + "' is not a number");
  } else {
    price = Number(priceText);
    if (price < 0) problems.push("price " + price + " is negative");
  }

  if (slot === "") {
    problems.push("available_slot is missing");
  } else if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(slot)) {
    problems.push("available_slot '" + slot + "' is not a valid HH:MM time");
  }

  return {
    ok: problems.length === 0,
    problems: problems,
    record: problems.length === 0
      ? { service_id: id, name: name, duration_min: duration, price: price, available_slot: slot }
      : null
  };
}

/**
 * Validate all rows. Returns:
 *  valid   - clean records (numbers converted) ready to display
 *  issues  - [{line, service_id, problems[]}] for every rejected record
 *  total   - number of data rows read
 *  rows    - every row with its status (used for processed-data.csv)
 */
function validateAll(parsed) {
  var result = { valid: [], issues: [], total: 0, rows: [], missingHeaders: [] };
  if (!parsed || !parsed.headers) return result;

  result.missingHeaders = EXPECTED_FIELDS.filter(function (f) { return parsed.headers.indexOf(f) === -1; });
  result.total = parsed.rows.length;
  var seenIds = {};

  parsed.rows.forEach(function (row) {
    var check = validateRecord(row);
    var problems = check.problems.slice();

    // R1b: duplicate IDs - first one is kept, later ones are rejected
    var id = (row.service_id || "").trim();
    if (id !== "") {
      if (seenIds[id]) problems.push("service_id '" + id + "' is a duplicate of line " + seenIds[id]);
      else seenIds[id] = row._line;
    }

    var status = problems.length === 0 ? "valid" : "invalid";
    result.rows.push({ row: row, status: status, notes: problems.join("; ") });

    if (status === "valid") {
      result.valid.push(check.record);
    } else {
      result.issues.push({ line: row._line, service_id: id || "(missing)", problems: problems });
    }
  });
  return result;
}

/** Search + filter + sort. `f` holds the current filter values. */
function filterServices(services, f) {
  f = f || {};
  var q = (f.search || "").trim().toLowerCase();
  var maxPrice = f.maxPrice === "" || f.maxPrice == null ? null : Number(f.maxPrice);
  var maxDur = f.maxDuration === "" || f.maxDuration == null ? null : Number(f.maxDuration);

  var out = services.filter(function (s) {
    if (q) {
      var haystack = (s.service_id + " " + s.name + " " + s.available_slot).toLowerCase();
      if (haystack.indexOf(q) === -1) return false;
    }
    if (f.name && s.name !== f.name) return false;
    if (f.slot && s.available_slot !== f.slot) return false;
    if (maxPrice !== null && !isNaN(maxPrice) && s.price > maxPrice) return false;
    if (maxDur !== null && !isNaN(maxDur) && s.duration_min > maxDur) return false;
    return true;
  });

  var sorters = {
    "id": function (a, b) { return a.service_id.localeCompare(b.service_id); },
    "price-asc": function (a, b) { return a.price - b.price; },
    "price-desc": function (a, b) { return b.price - a.price; },
    "duration-asc": function (a, b) { return a.duration_min - b.duration_min; },
    "duration-desc": function (a, b) { return b.duration_min - a.duration_min; }
  };
  out.sort(sorters[f.sort] || sorters.id);
  return out;
}

/** Build the text of output/processed-data.csv from validateAll() result. */
function buildProcessedCSV(validation) {
  function esc(v) {
    v = String(v);
    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  var lines = [EXPECTED_FIELDS.concat(["validation_status", "validation_notes"]).join(",")];
  validation.rows.forEach(function (r) {
    var cells = EXPECTED_FIELDS.map(function (f) { return esc(r.row[f] === undefined ? "" : r.row[f]); });
    cells.push(r.status, esc(r.notes));
    lines.push(cells.join(","));
  });
  return lines.join("\n") + "\n";
}

/** Booking form rules. Returns an object of error messages ({} = valid). */
function validateBooking(values, services, todayISO) {
  var errors = {};
  var chosen = services.filter(function (s) { return s.service_id === values.serviceId; })[0];
  if (!values.serviceId || !chosen) errors.service = "Please select a service.";

  var name = (values.name || "").trim();
  if (name === "") errors.name = "Full name is required.";
  else if (name.length < 2) errors.name = "Name must be at least 2 characters.";
  else if (!/^[A-Za-zÀ-ɏ .'-]+$/.test(name)) errors.name = "Name can only contain letters, spaces, . ' and -.";

  var email = (values.email || "").trim();
  if (email === "") errors.email = "Email is required.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = "Enter a valid email like name@example.com.";

  if (!values.date) errors.date = "Please choose a date.";
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(values.date) || isNaN(Date.parse(values.date))) errors.date = "Enter a valid date.";
  else if (todayISO && values.date < todayISO) errors.date = "The date cannot be in the past.";

  return errors;
}

/* Let Node load these functions for the test runner (browsers ignore this). */
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    parseCSV: parseCSV, validateRecord: validateRecord, validateAll: validateAll,
    filterServices: filterServices, buildProcessedCSV: buildProcessedCSV,
    validateBooking: validateBooking, EXPECTED_FIELDS: EXPECTED_FIELDS
  };
}

/* ---------------------------------------------------------
   PART 2 - PAGE CODE (runs only in a browser)
   --------------------------------------------------------- */
if (typeof document !== "undefined") {
  (function () {
    var state = { services: [], validation: null, sourceLabel: "" };

    var el = {
      list: document.getElementById("service-list"),
      count: document.getElementById("result-count"),
      heroCount: document.getElementById("hero-count"),
      sourceNote: document.getElementById("data-source-note"),
      issues: document.getElementById("data-issues"),
      empty: document.getElementById("empty-state"),
      emptyTitle: document.getElementById("empty-title"),
      emptyMsg: document.getElementById("empty-message"),
      fallback: document.getElementById("file-fallback"),
      fileInput: document.getElementById("csv-file"),
      search: document.getElementById("search"),
      fName: document.getElementById("filter-name"),
      fSlot: document.getElementById("filter-slot"),
      fPrice: document.getElementById("filter-price"),
      fDur: document.getElementById("filter-duration"),
      sort: document.getElementById("sort-by"),
      reset: document.getElementById("reset-filters"),
      filterForm: document.getElementById("filter-form"),
      navToggle: document.getElementById("nav-toggle"),
      nav: document.getElementById("main-nav"),
      form: document.getElementById("booking-form"),
      bService: document.getElementById("book-service"),
      bName: document.getElementById("book-name"),
      bEmail: document.getElementById("book-email"),
      bDate: document.getElementById("book-date"),
      bSlot: document.getElementById("book-slot"),
      bNotes: document.getElementById("book-notes"),
      summary: document.getElementById("summary-text"),
      confirmSec: document.getElementById("confirmation"),
      confirmCard: document.getElementById("confirm-card"),
      confirmList: document.getElementById("confirm-details"),
      newBooking: document.getElementById("new-booking")
    };

    /* ---- helpers ---- */
    function todayISO() {
      var d = new Date();
      var m = String(d.getMonth() + 1).padStart(2, "0");
      var day = String(d.getDate()).padStart(2, "0");
      return d.getFullYear() + "-" + m + "-" + day;
    }

    // Safe text insertion: we always use textContent, never innerHTML with data.
    function make(tag, className, text) {
      var node = document.createElement(tag);
      if (className) node.className = className;
      if (text !== undefined) node.textContent = text;
      return node;
    }

    /* ---- loading data ---- */
    function getCsvPath() {
      // Optional: index.html?data=data/tests/empty.csv  (used for validation tests)
      var param = new URLSearchParams(window.location.search).get("data");
      // Only allow files inside the project's data/ folder
      if (param && /^data\/[\w\-\/]+\.csv$/.test(param) && param.indexOf("..") === -1) return param;
      return DEFAULT_CSV_PATH;
    }

    function loadCSV(path) {
      el.sourceNote.textContent = "Loading " + path + " …";
      fetch(path)
        .then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status + " while reading " + path);
          return res.text();
        })
        .then(function (text) { handleCSVText(text, path); })
        .catch(function (err) {
          showFatal(
            "Could not load the service data",
            "The file " + path + " could not be read (" + err.message + "). " +
            "Browsers block file loading when index.html is opened by double-click. " +
            "Run the project with a local server (see README), or choose the CSV file manually below.",
            true
          );
        });
    }

    function handleCSVText(text, label) {
      try {
        var parsed = parseCSV(text);
        if (parsed.headers.length === 0) {
          showFatal("No data found", "The CSV file is empty, so there are no services to show.", false);
          return;
        }
        var validation = validateAll(parsed);
        if (validation.missingHeaders.length > 0) {
          showFatal("Unexpected CSV format",
            "These required columns are missing: " + validation.missingHeaders.join(", ") + ".", false);
          return;
        }
        state.validation = validation;
        state.services = validation.valid;
        state.sourceLabel = label;
        el.fallback.hidden = true;
        el.sourceNote.textContent =
          "Source: " + label + " · " + validation.total + " records read · " +
          validation.valid.length + " valid" +
          (validation.issues.length ? " · " + validation.issues.length + " rejected" : "") + ".";
        el.heroCount.textContent = validation.valid.length;
        renderIssues(validation.issues);
        populateFilters();
        populateBookingSelect();
        render();
      } catch (e) {
        showFatal("Something went wrong", "The data could not be processed: " + e.message, false);
      }
    }

    function showFatal(title, message, offerFile) {
      state.services = [];
      el.list.textContent = "";
      el.count.textContent = "";
      el.heroCount.textContent = "0";
      el.sourceNote.textContent = "No data loaded.";
      el.empty.classList.add("is-error");
      el.empty.hidden = false;
      el.emptyTitle.textContent = title;
      el.emptyMsg.textContent = message;
      el.fallback.hidden = !offerFile;
      populateBookingSelect();
    }

    /* ---- rendering ---- */
    function renderIssues(issues) {
      el.issues.textContent = "";
      if (!issues.length) { el.issues.hidden = true; return; }
      el.issues.hidden = false;
      el.issues.appendChild(make("h3", "", issues.length + " record(s) were not displayed because they failed validation"));
      var ul = make("ul");
      issues.forEach(function (i) {
        ul.appendChild(make("li", "", "Line " + i.line + " (" + i.service_id + "): " + i.problems.join("; ")));
      });
      el.issues.appendChild(ul);
    }

    function fillSelect(select, values, firstLabel) {
      var keep = select.value;
      select.textContent = "";
      select.appendChild(make("option", "", firstLabel)).value = "";
      values.forEach(function (v) {
        var o = make("option", "", v); o.value = v; select.appendChild(o);
      });
      select.value = values.indexOf(keep) !== -1 ? keep : "";
    }

    function unique(arr) {
      return arr.filter(function (v, i) { return arr.indexOf(v) === i; }).sort();
    }

    function populateFilters() {
      fillSelect(el.fName, unique(state.services.map(function (s) { return s.name; })), "All names");
      fillSelect(el.fSlot, unique(state.services.map(function (s) { return s.available_slot; })), "All slots");
    }

    function populateBookingSelect() {
      var keep = el.bService.value;
      el.bService.textContent = "";
      el.bService.appendChild(make("option", "", state.services.length ? "Select a service" : "No services available")).value = "";
      state.services.forEach(function (s) {
        var o = make("option", "", s.service_id + " – " + s.name + " – " + s.available_slot + " – " + s.price);
        o.value = s.service_id;
        el.bService.appendChild(o);
      });
      el.bService.value = keep;
      updateSummary();
    }

    function currentFilters() {
      return {
        search: el.search.value, name: el.fName.value, slot: el.fSlot.value,
        maxPrice: el.fPrice.value, maxDuration: el.fDur.value, sort: el.sort.value
      };
    }

    function render() {
      var shown = filterServices(state.services, currentFilters());
      el.list.textContent = "";
      el.empty.classList.remove("is-error");

      if (state.services.length === 0) {
        el.count.textContent = "";
        el.empty.hidden = false;
        el.emptyTitle.textContent = "No services available";
        el.emptyMsg.textContent = "The data file contains no valid service records.";
        return;
      }
      if (shown.length === 0) {
        el.count.textContent = "Showing 0 of " + state.services.length + " services";
        el.empty.hidden = false;
        el.emptyTitle.textContent = "No services match your search";
        el.emptyMsg.textContent = "Try a different search word or press Reset to clear all filters.";
        return;
      }

      el.empty.hidden = true;
      el.count.textContent = "Showing " + shown.length + " of " + state.services.length + " services";
      shown.forEach(function (s, idx) { el.list.appendChild(buildCard(s, idx)); });
    }

    function buildCard(s, idx) {
      var card = make("article", "card");
      card.style.animationDelay = Math.min(idx, 12) * 30 + "ms";
      card.setAttribute("aria-label", s.name + " " + s.service_id);

      var top = make("div", "card-top");
      top.appendChild(make("h3", "", s.name));
      top.appendChild(make("span", "service-id", s.service_id));
      card.appendChild(top);

      var price = make("p", "card-price", String(s.price));
      price.appendChild(make("small", "", " price"));
      card.appendChild(price);

      var meta = make("ul", "card-meta");
      var li1 = make("li"); li1.appendChild(make("strong", "", "Duration: ")); li1.appendChild(document.createTextNode(s.duration_min + " min"));
      var li2 = make("li"); li2.appendChild(make("strong", "", "Available slot: ")); li2.appendChild(make("span", "slot-badge", s.available_slot));
      meta.appendChild(li1); meta.appendChild(li2);
      card.appendChild(meta);

      var btn = make("button", "btn btn-primary", "Book this service");
      btn.type = "button";
      btn.setAttribute("aria-label", "Book " + s.name + ", " + s.service_id);
      btn.addEventListener("click", function () { selectService(s.service_id); });
      card.appendChild(btn);
      return card;
    }

    /* ---- booking ---- */
    function selectService(id) {
      el.bService.value = id;
      updateSummary();
      clearErrors();
      document.getElementById("booking").scrollIntoView({ behavior: "smooth" });
      setTimeout(function () { el.bName.focus({ preventScroll: true }); }, 400);
    }

    function findService(id) {
      return state.services.filter(function (s) { return s.service_id === id; })[0];
    }

    function updateSummary() {
      var s = findService(el.bService.value);
      if (!s) {
        el.summary.textContent = "No service selected yet.";
        el.bSlot.value = "";
        return;
      }
      el.summary.textContent =
        s.service_id + " · " + s.name + " · " + s.duration_min + " min · price " + s.price + " · slot " + s.available_slot;
      el.bSlot.value = s.available_slot;
    }

    function clearErrors() {
      ["service", "name", "email", "date"].forEach(function (k) {
        document.getElementById("err-" + k).textContent = "";
      });
      [el.bService, el.bName, el.bEmail, el.bDate].forEach(function (f) {
        f.classList.remove("invalid"); f.removeAttribute("aria-invalid");
      });
    }

    function showErrors(errors) {
      var map = { service: el.bService, name: el.bName, email: el.bEmail, date: el.bDate };
      var firstField = null;
      Object.keys(map).forEach(function (k) {
        var msg = errors[k] || "";
        document.getElementById("err-" + k).textContent = msg;
        if (msg) {
          map[k].classList.add("invalid");
          map[k].setAttribute("aria-invalid", "true");
          if (!firstField) firstField = map[k];
        } else {
          map[k].classList.remove("invalid");
          map[k].removeAttribute("aria-invalid");
        }
      });
      if (firstField) firstField.focus();
    }

    function onBookingSubmit(e) {
      e.preventDefault();
      var values = {
        serviceId: el.bService.value, name: el.bName.value, email: el.bEmail.value,
        date: el.bDate.value, notes: el.bNotes.value
      };
      var errors = validateBooking(values, state.services, todayISO());
      showErrors(errors);
      if (Object.keys(errors).length > 0) return;

      var s = findService(values.serviceId);
      var ref = "BK-" + Math.floor(100000 + Math.random() * 900000);
      var rows = [
        ["Booking reference", ref],
        ["Service", s.name + " (" + s.service_id + ")"],
        ["Date", values.date],
        ["Time slot", s.available_slot],
        ["Duration", s.duration_min + " min"],
        ["Price", String(s.price)],
        ["Name", values.name.trim()],
        ["Email", values.email.trim()]
      ];
      if (values.notes.trim()) rows.push(["Notes", values.notes.trim()]);

      el.confirmList.textContent = "";
      rows.forEach(function (r) {
        el.confirmList.appendChild(make("dt", "", r[0]));
        el.confirmList.appendChild(make("dd", "", r[1]));
      });
      el.confirmSec.hidden = false;
      el.confirmSec.scrollIntoView({ behavior: "smooth" });
      el.confirmCard.focus({ preventScroll: true });
    }

    function resetBooking() {
      el.form.reset();
      el.bSlot.value = "";
      clearErrors();
      updateSummary();
      el.confirmSec.hidden = true;
      document.getElementById("booking").scrollIntoView({ behavior: "smooth" });
      el.bService.focus({ preventScroll: true });
    }

    /* ---- events ---- */
    el.filterForm.addEventListener("submit", function (e) { e.preventDefault(); });
    [el.search, el.fPrice, el.fDur].forEach(function (f) { f.addEventListener("input", render); });
    [el.fName, el.fSlot, el.sort].forEach(function (f) { f.addEventListener("change", render); });
    el.reset.addEventListener("click", function () {
      el.search.value = ""; el.fName.value = ""; el.fSlot.value = "";
      el.fPrice.value = ""; el.fDur.value = ""; el.sort.value = "id";
      render(); el.search.focus();
    });

    el.bService.addEventListener("change", updateSummary);
    el.form.addEventListener("submit", onBookingSubmit);
    el.newBooking.addEventListener("click", resetBooking);

    el.fileInput.addEventListener("change", function () {
      var file = el.fileInput.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () { handleCSVText(String(reader.result), file.name + " (manual)"); };
      reader.onerror = function () { showFatal("File error", "The chosen file could not be read.", true); };
      reader.readAsText(file);
    });

    // Mobile menu
    el.navToggle.addEventListener("click", function () {
      var open = el.nav.classList.toggle("open");
      el.navToggle.setAttribute("aria-expanded", String(open));
    });
    el.nav.addEventListener("click", function (e) {
      if (e.target.tagName === "A") {
        el.nav.classList.remove("open");
        el.navToggle.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && el.nav.classList.contains("open")) {
        el.nav.classList.remove("open");
        el.navToggle.setAttribute("aria-expanded", "false");
        el.navToggle.focus();
      }
    });

    // Start
    el.bDate.min = todayISO();
    loadCSV(getCsvPath());

    // Handy for testing in the browser console: window.__state
    window.__state = state;
  })();
}
