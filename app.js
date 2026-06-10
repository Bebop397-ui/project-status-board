/* ============================================================
   PROJECT STATUS BOARD — APPLICATION
   Scans a local projects folder, parses quote / submittal / RFI
   logs (Excel or CSV), and renders a status dashboard.
   Everything runs client-side; no data leaves the browser.
   ============================================================ */

"use strict";

const CFG = DASHBOARD_CONFIG;
const CATEGORIES = ["quotes", "submittals", "rfis"];
const CAT_LABELS = Object.assign(
  { quotes: "Quotes", submittals: "Submittals", rfis: "RFIs" },
  CFG.categoryLabels || {}
);
const TODAY = startOfDay(new Date());

const state = {
  projects: [],      // [{ name, files: [..], items: { quotes:[], submittals:[], rfis:[] }, notes:[] }]
  source: null,      // "folder" | "fallback" | "sample"
  rootName: null,
  rootHandle: null,
  scannedAt: null,
};

/* ============================================================
   SMALL UTILITIES
   ============================================================ */

function $(sel) { return document.querySelector(sel); }

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function daysBetween(a, b) {
  return Math.round((startOfDay(b) - startOfDay(a)) / 86400000);
}

function fmtDate(d) {
  if (!d) return "—";
  return d.toLocaleDateString(undefined, { month: "numeric", day: "numeric", year: "2-digit" });
}

function norm(s) {
  return String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/* ============================================================
   FILE DISCOVERY
   ============================================================ */

function hasGoodExtension(name) {
  const lower = name.toLowerCase();
  return CFG.extensions.some(ext => lower.endsWith(ext));
}

function isIgnored(name) {
  return CFG.ignorePatterns.some(re => re.test(name));
}

function categorize(filename) {
  for (const cat of CATEGORIES) {
    if (CFG.filePatterns[cat].some(re => re.test(filename))) return cat;
  }
  return null;
}

/* --- Primary path: File System Access API (Chrome / Edge) --- */

async function scanDirectoryHandle(rootHandle) {
  const projects = new Map();

  async function collect(dirHandle, projectName, depth) {
    for await (const entry of dirHandle.values()) {
      if (isIgnored(entry.name)) continue;

      if (entry.kind === "directory") {
        // Top-level folders define projects; deeper folders are searched
        const nextProject = depth === 0 ? entry.name : projectName;
        if (depth < 4) await collect(entry, nextProject, depth + 1);
      } else if (entry.kind === "file" && hasGoodExtension(entry.name)) {
        const cat = categorize(entry.name);
        if (!cat) continue;
        const projName = projectName ?? rootHandle.name;
        if (!projects.has(projName)) projects.set(projName, []);
        projects.get(projName).push({ name: entry.name, cat, getFile: () => entry.getFile() });
      }
    }
  }

  await collect(rootHandle, null, 0);
  return projects;
}

/* --- Fallback path: <input webkitdirectory> (Firefox / Safari) --- */

function scanFileList(fileList) {
  const projects = new Map();
  for (const file of fileList) {
    if (!hasGoodExtension(file.name) || isIgnored(file.name)) continue;
    const cat = categorize(file.name);
    if (!cat) continue;

    const rel = file.webkitRelativePath || file.name;
    const parts = rel.split("/");
    if (parts.slice(0, -1).some(seg => isIgnored(seg))) continue;
    // parts[0] is the chosen root folder; parts[1] is the project folder
    const projName = parts.length >= 3 ? parts[1] : (parts[0] || "Projects");
    if (!projects.has(projName)) projects.set(projName, []);
    projects.get(projName).push({ name: file.name, cat, getFile: () => Promise.resolve(file) });
  }
  return projects;
}

/* ============================================================
   SPREADSHEET PARSING
   ============================================================ */

/* Build a flat alias lookup: normalized alias -> field, longest first */
const ALIAS_LIST = (() => {
  const list = [];
  for (const [field, aliases] of Object.entries(CFG.columnAliases)) {
    for (const a of aliases) list.push({ alias: norm(a), field });
  }
  list.sort((x, y) => y.alias.length - x.alias.length);
  return list;
})();

function matchHeader(cellText) {
  const m = matchHeaderDetailed(cellText);
  return m ? m.field : null;
}

function matchHeaderDetailed(cellText) {
  const nh = norm(cellText);
  if (!nh) return null;
  // exact match first
  for (const { alias, field } of ALIAS_LIST) {
    if (nh === alias) return { field, exact: true };
  }
  // then containment (longest aliases win because of sort order)
  for (const { alias, field } of ALIAS_LIST) {
    if (alias.length >= 4 && nh.includes(alias)) return { field, exact: false };
  }
  return null;
}

/* Find the most header-like row within the first 12 rows */
function findHeaderRow(rows) {
  let best = { index: -1, score: 0 };
  const limit = Math.min(rows.length, 12);
  for (let r = 0; r < limit; r++) {
    const row = rows[r] || [];
    let score = 0;
    for (const cell of row) {
      if (cell != null && matchHeader(cell)) score++;
    }
    if (score > best.score) best = { index: r, score };
  }
  return best.score >= 2 ? best.index : -1;
}

function buildColumnMap(headerRow) {
  const map = {}; // field -> column index
  // Pass 1: exact header matches win their field outright
  headerRow.forEach((cell, i) => {
    const m = cell != null ? matchHeaderDetailed(cell) : null;
    if (m && m.exact && map[m.field] === undefined) map[m.field] = i;
  });
  // Pass 2: containment matches fill remaining fields
  headerRow.forEach((cell, i) => {
    const m = cell != null ? matchHeaderDetailed(cell) : null;
    if (m && !m.exact && map[m.field] === undefined &&
        !Object.values(map).includes(i)) map[m.field] = i;
  });
  return map;
}

/* A data row that re-states the header (stacked tables share one
   sheet) should be skipped, not parsed as an item. A row counts as a
   repeated header only when 2+ cells EXACTLY match an alias of the
   field already mapped to that same column — data words that happen
   to resemble other columns' headers don't count. */
function looksLikeHeaderRow(row, colMap) {
  let score = 0;
  for (const [field, idx] of Object.entries(colMap)) {
    const cell = row[idx];
    if (cell == null || typeof cell === "number" || cell instanceof Date) continue;
    const m = matchHeaderDetailed(cell);
    if (m && m.exact && m.field === field) score++;
  }
  return score >= 2;
}

function parseDateValue(v) {
  if (v == null || v === "") return null;
  if (v instanceof Date) return isNaN(v) ? null : startOfDay(v);
  if (typeof v === "number") {
    // Excel serial date (rough sanity window: 1995–2060)
    if (v > 34700 && v < 58500) {
      return startOfDay(new Date(Math.round((v - 25569) * 86400000)));
    }
    return null;
  }
  const s = String(v).trim();
  if (!s || /^(n\/?a|tbd|pending|-+)$/i.test(s)) return null;
  const d = new Date(s);
  return isNaN(d) ? null : startOfDay(d);
}

function parseAmount(v) {
  if (v == null || v === "") return null;
  if (typeof v === "number") return v;
  const n = parseFloat(String(v).replace(/[$,\s]/g, ""));
  return isNaN(n) ? null : n;
}

function classifyItem(raw, cat) {
  const statusText = String(raw.status ?? "").trim();
  const ns = norm(statusText);

  const isRevise = CFG.reviseStatuses.some(s => ns.includes(norm(s)));
  const isClosedByStatus = !isRevise && ns &&
    CFG.closedStatuses.some(s => ns.includes(norm(s)));
  const isClosedByDate = !isRevise && !ns && raw.dateClosed != null;
  const closed = isClosedByStatus || isClosedByDate;

  // Determine effective due date
  let due = raw.dateDue;
  let dueAssumed = false;
  if (!due && !closed && raw.dateSubmitted) {
    due = new Date(raw.dateSubmitted.getTime() + CFG.defaultDueDays[cat] * 86400000);
    dueAssumed = true;
  }

  const overdue = !closed && !!due && due < TODAY;
  const daysLate = overdue ? daysBetween(due, TODAY) : 0;
  const daysOpen = raw.dateSubmitted ? daysBetween(raw.dateSubmitted, raw.dateClosed || TODAY) : null;

  let stateKey, stampText;
  if (isRevise)      { stateKey = "revise";  stampText = statusText || "Revise"; }
  else if (closed)   { stateKey = "closed";  stampText = statusText || "Closed"; }
  else if (overdue)  { stateKey = "overdue"; stampText = "Overdue"; }
  else if (!statusText && !raw.dateSubmitted) { stateKey = "open"; stampText = "Not sent"; }
  else               { stateKey = "open";    stampText = statusText || "Open"; }

  return { ...raw, cat, statusText, closed, overdue, isRevise, due, dueAssumed, daysLate, daysOpen, stateKey, stampText };
}

async function parseFile(fileEntry, projectName, notes) {
  let workbook;
  try {
    const file = await fileEntry.getFile();
    const buf = await file.arrayBuffer();
    workbook = XLSX.read(buf, { cellDates: true });
  } catch (err) {
    notes.push(`Could not read "${fileEntry.name}" — ${err.message}`);
    return [];
  }

  // Use the first sheet that yields a recognizable header row
  for (const sheetName of workbook.SheetNames) {
    const ws = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });
    const headerIdx = findHeaderRow(rows);
    if (headerIdx === -1) continue;

    const colMap = buildColumnMap(rows[headerIdx]);
    const items = [];

    for (let r = headerIdx + 1; r < rows.length; r++) {
      const row = rows[r] || [];
      if (looksLikeHeaderRow(row, colMap)) continue; // stacked second table header
      const get = f => (colMap[f] !== undefined ? row[colMap[f]] : null);

      const description = get("description");
      const id = get("id");
      const hasDesc = description != null && String(description).trim() !== "";
      const hasId = id != null && String(id).trim() !== "";
      if (!hasDesc && !hasId) continue;

      // Pre-numbered template rows and section-title rows: an id-ish
      // cell with no other substance is not a real item.
      if (!hasDesc) {
        const substance = ["party", "status", "ballInCourt", "amount",
          "dateSubmitted", "dateDue", "dateClosed"]
          .some(f => { const v = get(f); return v != null && String(v).trim() !== ""; });
        if (!substance) continue;
      }

      const raw = {
        id: id != null ? String(id).trim() : "",
        description: description != null ? String(description).trim() : "",
        party: get("party") != null ? String(get("party")).trim() : "",
        status: get("status"),
        ballInCourt: get("ballInCourt") != null ? String(get("ballInCourt")).trim() : "",
        dateSubmitted: parseDateValue(get("dateSubmitted")),
        dateDue: parseDateValue(get("dateDue")),
        dateClosed: parseDateValue(get("dateClosed")),
        amount: parseAmount(get("amount")),
        project: projectName,
        file: fileEntry.name,
      };
      items.push(classifyItem(raw, fileEntry.cat));
    }

    if (items.length === 0) {
      notes.push(`"${fileEntry.name}" — header found on sheet "${sheetName}" but no data rows.`);
    }
    return items;
  }

  notes.push(`"${fileEntry.name}" — could not find a header row. Add your column names to config.js.`);
  return [];
}

/* ============================================================
   BUILD PROJECT MODELS
   ============================================================ */

async function buildProjects(projectMap) {
  const projects = [];
  for (const [name, files] of projectMap.entries()) {
    const notes = [];
    const items = { quotes: [], submittals: [], rfis: [] };
    for (const f of files) {
      const parsed = await parseFile(f, name, notes);
      items[f.cat].push(...parsed);
    }
    projects.push({ name, files: files.map(f => f.name), items, notes });
  }
  projects.sort((a, b) => a.name.localeCompare(b.name));
  return projects;
}

function projectStats(project) {
  const stats = {};
  let urgent = null;
  for (const cat of CATEGORIES) {
    const items = project.items[cat];
    const open = items.filter(i => !i.closed);
    const overdue = open.filter(i => i.overdue);
    stats[cat] = { total: items.length, open: open.length, overdue: overdue.length };
    for (const i of overdue) {
      if (!urgent || i.daysLate > urgent.daysLate) urgent = i;
    }
  }
  stats.urgent = urgent;
  return stats;
}

/* ============================================================
   RENDERING
   ============================================================ */

function show(view) {
  $("#empty-state").hidden = view !== "empty";
  $("#reconnect-state").hidden = view !== "reconnect";
  $("#dashboard").hidden = view !== "dashboard";
}

function allItems() {
  const out = [];
  for (const p of state.projects) {
    for (const cat of CATEGORIES) out.push(...p.items[cat]);
  }
  return out;
}

function renderDashboard() {
  show("dashboard");
  renderSummary();
  renderAttention();
  renderProjectGrid();
  renderNotes();
  renderScanMeta();
  $("#btn-rescan").hidden = state.source === "sample" || state.source === "fallback";
}

function renderScanMeta() {
  const when = state.scannedAt
    ? state.scannedAt.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    : "";
  const label = state.source === "sample"
    ? "Sample data"
    : `${state.rootName ?? ""}`;
  $("#scan-meta").textContent = state.scannedAt
    ? `${label} — scanned ${when}`
    : "No folder connected";
}

function renderSummary() {
  const items = allItems();
  const openIn = cat => items.filter(i => i.cat === cat && !i.closed).length;
  const overdueAll = items.filter(i => i.overdue).length;
  const reviseAll = items.filter(i => i.isRevise).length;

  const cells = [
    { n: state.projects.length, l: "Projects" },
    { n: openIn("quotes"), l: "Open quotes" },
    { n: openIn("submittals"), l: "Open submittals" },
    { n: openIn("rfis"), l: "Open RFIs" },
    { n: overdueAll, l: "Overdue", alert: overdueAll > 0 },
    { n: reviseAll, l: "Revise / resubmit", alert: reviseAll > 0 },
  ];

  $("#summary-strip").innerHTML = cells.map(c => `
    <div class="summary-cell${c.alert ? " alert" : ""}">
      <div class="num">${c.n}</div>
      <div class="lbl">${c.l}</div>
    </div>`).join("");
}

function renderAttention() {
  const overdue = allItems()
    .filter(i => i.overdue || i.isRevise)
    .sort((a, b) => (b.daysLate - a.daysLate));
  const box = $("#attention-section");

  if (overdue.length === 0) {
    box.innerHTML = "";
    return;
  }

  const rows = overdue.slice(0, 10).map(i => `
    <div class="attention-row" data-project="${escapeHtml(i.project)}" data-cat="${i.cat}" role="button" tabindex="0">
      <span class="proj">${escapeHtml(i.project)}</span>
      <span class="desc">${escapeHtml(catTag(i))} ${escapeHtml(i.description || "(no description)")}</span>
      <span class="stamp stamp-${i.stateKey}">${escapeHtml(i.stampText)}</span>
      <span class="meta">${i.overdue ? `${i.daysLate}d late` : "action needed"}</span>
    </div>`).join("");

  box.innerHTML = `
    <div class="attention">
      <div class="attention-head">Needs attention — ${overdue.length} item${overdue.length === 1 ? "" : "s"}</div>
      ${rows}
    </div>`;

  box.querySelectorAll(".attention-row").forEach(row => {
    const open = () => openDetail(row.dataset.project, row.dataset.cat);
    row.addEventListener("click", open);
    row.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
  });
}

function catTag(item) {
  const prefix = { quotes: "Quote", submittals: "Sub", rfis: "RFI" }[item.cat];
  return item.id ? `${prefix} ${item.id} —` : `${prefix} —`;
}

function renderProjectGrid() {
  const grid = $("#project-grid");
  if (state.projects.length === 0) {
    grid.innerHTML = `<p>No project folders with recognizable log files were found.
      Check the filename patterns in <code>config.js</code>.</p>`;
    return;
  }

  grid.innerHTML = state.projects.map(p => {
    const s = projectStats(p);
    const rows = CATEGORIES.map(cat => {
      const c = s[cat];
      const overdueTxt = c.overdue > 0
        ? `<span class="stamp stamp-overdue">${c.overdue} overdue</span>`
        : `<span class="stamp stamp-closed">on track</span>`;
      return `
        <div class="cat-row">
          <span class="cat-name">${CAT_LABELS[cat]}</span>
          <span class="cat-open${c.open === 0 ? " zero" : ""}"><span class="n">${c.open}</span> open / ${c.total}</span>
          ${c.total === 0 ? `<span class="stamp" style="color:var(--line-2)">no log</span>` : overdueTxt}
        </div>`;
    }).join("");

    const urgentLine = s.urgent
      ? `<span class="urgent">${escapeHtml(catTag(s.urgent))} ${escapeHtml(s.urgent.description)} · ${s.urgent.daysLate}d late</span>`
      : `<span>Nothing overdue</span>`;

    return `
      <article class="project-card" data-project="${escapeHtml(p.name)}" role="button" tabindex="0"
               aria-label="Open ${escapeHtml(p.name)} details">
        <div class="card-head">
          <h3>${escapeHtml(p.name)}</h3>
          <span class="files">${p.files.length} file${p.files.length === 1 ? "" : "s"}</span>
        </div>
        <div class="card-rows">${rows}</div>
        <div class="card-foot">${urgentLine}</div>
      </article>`;
  }).join("");

  grid.querySelectorAll(".project-card").forEach(card => {
    const open = () => openDetail(card.dataset.project, null);
    card.addEventListener("click", open);
    card.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
  });
}

function renderNotes() {
  const notes = state.projects.flatMap(p => p.notes.map(n => `${p.name}: ${n}`));
  $("#parse-notes").innerHTML = notes.length === 0 ? "" : `
    <div class="notes-box">
      <h4>Scan notes</h4>
      <ul>${notes.map(n => `<li>${escapeHtml(n)}</li>`).join("")}</ul>
    </div>`;
}

/* ---------- Detail overlay ---------- */

let detail = { project: null, tab: "rfis" };

function openDetail(projectName, cat) {
  const project = state.projects.find(p => p.name === projectName);
  if (!project) return;
  detail.project = project;
  detail.tab = cat || CATEGORIES.find(c => project.items[c].length > 0) || "quotes";
  renderDetail();
  $("#detail-overlay").hidden = false;
  document.body.style.overflow = "hidden";
}

function closeDetail() {
  $("#detail-overlay").hidden = true;
  document.body.style.overflow = "";
}

function renderDetail() {
  const p = detail.project;
  $("#detail-title").textContent = p.name;
  $("#detail-sub").textContent = p.files.join("  ·  ");

  $("#detail-tabs").innerHTML = CATEGORIES.map(cat => {
    const open = p.items[cat].filter(i => !i.closed).length;
    return `<button class="tab${cat === detail.tab ? " active" : ""}" data-tab="${cat}">
      ${CAT_LABELS[cat]}<span class="count">${open}/${p.items[cat].length}</span>
    </button>`;
  }).join("");

  $("#detail-tabs").querySelectorAll(".tab").forEach(t =>
    t.addEventListener("click", () => { detail.tab = t.dataset.tab; renderDetail(); })
  );

  renderDetailTable(p.items[detail.tab], detail.tab);
}

function renderDetailTable(items, cat) {
  const wrap = $("#detail-table");
  if (items.length === 0) {
    wrap.innerHTML = `<p class="empty-tab">No ${CAT_LABELS[cat].toLowerCase()} log found for this project.</p>`;
    return;
  }

  const isQuotes = cat === "quotes";
  const sorted = [...items].sort((a, b) => {
    if (a.closed !== b.closed) return a.closed ? 1 : -1;
    return (b.daysLate - a.daysLate);
  });
  const anyAssumed = sorted.some(i => i.dueAssumed && !i.closed);

  const head = `
    <tr>
      <th>No.</th>
      <th>Description</th>
      <th>${isQuotes ? "Vendor" : "Party / section"}</th>
      ${isQuotes ? "<th>Amount</th>" : ""}
      <th>Status</th>
      <th>Sent</th>
      <th>Due</th>
      <th>Ball in court</th>
      <th>Days</th>
    </tr>`;

  const body = sorted.map(i => `
    <tr class="${i.overdue ? "row-overdue" : ""}">
      <td class="mono">${escapeHtml(i.id || "—")}</td>
      <td>${escapeHtml(i.description || "—")}</td>
      <td>${escapeHtml(i.party || "—")}</td>
      ${isQuotes ? `<td class="mono">${i.amount != null ? "$" + i.amount.toLocaleString() : "—"}</td>` : ""}
      <td><span class="stamp stamp-${i.stateKey}">${escapeHtml(i.stampText)}</span></td>
      <td class="mono">${fmtDate(i.dateSubmitted)}</td>
      <td class="mono${i.dueAssumed ? " assumed" : ""}">${fmtDate(i.due)}</td>
      <td>${escapeHtml(i.ballInCourt || "—")}</td>
      <td class="mono">${i.overdue ? `<span class="days-late">${i.daysLate}d late</span>`
        : (i.daysOpen != null ? `${i.daysOpen}d` : "—")}</td>
    </tr>`).join("");

  wrap.innerHTML = `
    <table class="log"><thead>${head}</thead><tbody>${body}</tbody></table>
    ${anyAssumed ? `<p class="table-note">* Due date assumed (${CFG.defaultDueDays[cat]} days after sent) — no due-date column in this log.</p>` : ""}`;
}

/* ============================================================
   FOLDER HANDLE PERSISTENCE (IndexedDB)
   ============================================================ */

const DB_NAME = "project-status-board";

function idb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore("handles");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveHandle(handle) {
  try {
    const db = await idb();
    const tx = db.transaction("handles", "readwrite");
    tx.objectStore("handles").put(handle, "root");
    await new Promise(res => { tx.oncomplete = res; tx.onerror = res; });
  } catch { /* persistence is best-effort */ }
}

async function loadHandle() {
  try {
    const db = await idb();
    return await new Promise(resolve => {
      const req = db.transaction("handles").objectStore("handles").get("root");
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch { return null; }
}

/* ============================================================
   ACTIONS
   ============================================================ */

async function connectFolder() {
  if (!window.showDirectoryPicker) {
    // Fallback for browsers without the File System Access API
    $("#fallback-picker").click();
    return;
  }
  try {
    const handle = await window.showDirectoryPicker({ mode: "read" });
    state.rootHandle = handle;
    state.rootName = handle.name;
    state.source = "folder";
    await saveHandle(handle);
    await rescan();
  } catch (err) {
    if (err.name !== "AbortError") alert(`Could not open folder: ${err.message}`);
  }
}

async function reconnectSaved() {
  const handle = await loadHandle();
  if (!handle) { connectFolder(); return; }
  try {
    const perm = await handle.requestPermission({ mode: "read" });
    if (perm !== "granted") return;
    state.rootHandle = handle;
    state.rootName = handle.name;
    state.source = "folder";
    await rescan();
  } catch {
    connectFolder();
  }
}

async function rescan() {
  if (!state.rootHandle) return;
  const map = await scanDirectoryHandle(state.rootHandle);
  state.projects = await buildProjects(map);
  state.scannedAt = new Date();
  renderDashboard();
}

async function handleFallbackPick(e) {
  const files = e.target.files;
  if (!files || files.length === 0) return;
  const map = scanFileList(files);
  const first = files[0].webkitRelativePath || "";
  state.rootName = first.split("/")[0] || "Selected folder";
  state.source = "fallback";
  state.projects = await buildProjects(map);
  state.scannedAt = new Date();
  renderDashboard();
}

function loadSample() {
  state.source = "sample";
  state.rootName = "Sample data";
  state.projects = SAMPLE_PROJECTS.map(p => ({
    name: p.name,
    files: p.files,
    notes: [],
    items: {
      quotes: p.items.quotes.map(i => hydrateSample(i, "quotes", p.name)),
      submittals: p.items.submittals.map(i => hydrateSample(i, "submittals", p.name)),
      rfis: p.items.rfis.map(i => hydrateSample(i, "rfis", p.name)),
    },
  }));
  state.scannedAt = new Date();
  renderDashboard();
}

/* Sample data stores dates as day-offsets from today so the
   demo always shows a realistic mix of current and overdue. */
function hydrateSample(item, cat, projectName) {
  const toDate = off => (off == null ? null : new Date(TODAY.getTime() + off * 86400000));
  const raw = {
    id: item.id, description: item.description, party: item.party || "",
    status: item.status, ballInCourt: item.bic || "",
    dateSubmitted: toDate(item.sent), dateDue: toDate(item.due), dateClosed: toDate(item.closed),
    amount: item.amount ?? null, project: projectName, file: "sample",
  };
  return classifyItem(raw, cat);
}

/* ============================================================
   WIRE-UP
   ============================================================ */

document.addEventListener("DOMContentLoaded", async () => {
  $("#btn-connect").addEventListener("click", connectFolder);
  $("#btn-rescan").addEventListener("click", rescan);
  $("#btn-sample").addEventListener("click", loadSample);
  $("#fallback-picker").addEventListener("change", handleFallbackPick);
  $("#btn-close-detail").addEventListener("click", closeDetail);
  $("#detail-overlay").addEventListener("click", e => {
    if (e.target === $("#detail-overlay")) closeDetail();
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !$("#detail-overlay").hidden) closeDetail();
  });

  document.querySelectorAll("[data-action]").forEach(btn => {
    btn.addEventListener("click", () => {
      const a = btn.dataset.action;
      if (a === "connect") connectFolder();
      if (a === "sample") loadSample();
      if (a === "reconnect") reconnectSaved();
    });
  });

  // Returning visit? Offer one-click reconnect.
  const saved = window.showDirectoryPicker ? await loadHandle() : null;
  if (saved) {
    $("#reconnect-name").textContent = saved.name;
    show("reconnect");
  } else {
    show("empty");
  }
});
