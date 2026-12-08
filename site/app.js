"use strict";

const STORE_KEY = "dsa-practice:v1";
const RUN_TIMEOUT_MS = 10000;
const DIFF_ORDER = { Easy: 0, Medium: 1, Hard: 2 };

const $ = (id) => document.getElementById(id);
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else n.setAttribute(k, v);
  }
  for (const k of kids) if (k != null) n.append(k);
  return n;
};

/* ---------- progress storage ---------- */

function loadStore() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY)) || { problems: {} };
  } catch {
    return { problems: {} };
  }
}
let store = loadStore();
const saveStore = () => localStorage.setItem(STORE_KEY, JSON.stringify(store));
const rec = (slug) => (store.problems[slug] ||= { status: "todo", attempts: 0 });

/* ---------- Python runner (web worker) ---------- */

class Runner {
  constructor(onStatus) {
    this.onStatus = onStatus;
    this.seq = 0;
    this.pending = new Map();
    this.spawn();
  }
  spawn() {
    this.ready = false;
    this.onStatus("loading");
    this.worker = new Worker("worker.js", { type: "module" });
    this.worker.onmessage = (e) => {
      const { id } = e.data;
      if (id === "warmup") {
        if (e.data.fatal) return this.onStatus("error", e.data.fatal);
        this.ready = true;
        return this.onStatus("ready");
      }
      const p = this.pending.get(id);
      if (!p) return;
      clearTimeout(p.timer);
      this.pending.delete(id);
      e.data.fatal ? p.reject(new Error(e.data.fatal)) : p.resolve(e.data.result);
    };
    this.worker.onerror = (e) => this.onStatus("error", e.message || "Python runtime failed to load.");
    this.worker.postMessage({ id: "warmup" });
  }
  run(code, spec) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        this.worker.terminate();
        this.spawn();
        reject(new Error(`Timed out after ${RUN_TIMEOUT_MS / 1000}s. Check for an infinite loop. Python is restarting.`));
      }, RUN_TIMEOUT_MS);
      this.pending.set(id, { resolve, reject, timer });
      this.worker.postMessage({ id, code, spec });
    });
  }
}

/* ---------- app state ---------- */

let problems = [];
let bySlug = new Map();
let current = null;
let editor = null;
let saveTimer = null;
let running = false;
let runtimeReady = false;

const runner = new Runner((state, msg) => {
  const s = $("runtime-status");
  s.dataset.state = state;
  s.textContent = { loading: "Loading Python…", ready: "Python ready", error: "Python failed to load" }[state];
  s.title = msg || "";
  runtimeReady = state === "ready";
  updateRunButton();
});

function updateRunButton() {
  const btn = $("run-btn");
  btn.disabled = !runtimeReady || running || !current;
  btn.textContent = running ? "Running…" : runtimeReady ? "Run tests" : "Loading Python…";
}

/* ---------- sidebar ---------- */

function statusIcon(slug) {
  const r = store.problems[slug];
  if (r?.status === "solved") return el("span", { class: "status solved", title: "Solved", text: "✓" });
  if (r?.status === "attempted") return el("span", { class: "status attempted", title: "Attempted", text: "•" });
  return el("span", { class: "status todo", text: "" });
}

function renderSidebar() {
  const q = $("filter").value.trim().toLowerCase();
  const list = $("problem-list");
  list.replaceChildren();
  const topics = new Map();
  for (const p of problems) {
    const hay = `${p.title} ${p.topic} ${p.difficulty} ${(p.tags || []).join(" ")}`.toLowerCase();
    if (q && !hay.includes(q)) continue;
    if (!topics.has(p.topic)) topics.set(p.topic, []);
    topics.get(p.topic).push(p);
  }
  for (const [topic, items] of topics) {
    const all = problems.filter((p) => p.topic === topic);
    const done = all.filter((p) => store.problems[p.slug]?.status === "solved").length;
    const group = el("details", { class: "topic", open: "" },
      el("summary", {}, el("span", { text: topic }), el("span", { class: "count", text: `${done}/${all.length}` })));
    const ul = el("ul");
    for (const p of items) {
      const a = el("a", { href: `#/${p.slug}`, class: current?.slug === p.slug ? "active" : "" },
        statusIcon(p.slug), el("span", { class: "title", text: p.title }),
        el("span", { class: `diff ${p.difficulty.toLowerCase()}`, text: p.difficulty }));
      ul.append(el("li", {}, a));
    }
    group.append(ul);
    list.append(group);
  }
  if (!topics.size) list.append(el("p", { class: "muted pad", text: problems.length ? "No matches." : "No problems found." }));
  renderProgress();
}

function renderProgress() {
  const solved = problems.filter((p) => store.problems[p.slug]?.status === "solved");
  $("progress-summary").textContent = problems.length ? `${solved.length} / ${problems.length} solved` : "";
  const stats = $("home-stats");
  stats.replaceChildren();
  for (const d of ["Easy", "Medium", "Hard"]) {
    const total = problems.filter((p) => p.difficulty === d).length;
    if (!total) continue;
    const n = solved.filter((p) => p.difficulty === d).length;
    stats.append(el("div", { class: `stat ${d.toLowerCase()}` },
      el("div", { class: "num", text: `${n}/${total}` }), el("div", { class: "label", text: d })));
  }
}

/* ---------- problem view ---------- */

function showTab(name) {
  document.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
  $("tab-description").hidden = name !== "description";
  $("tab-solution").hidden = name !== "solution";
}

function renderSolutionTab() {
  const r = store.problems[current.slug];
  const open = !!r?.peeked || r?.status === "solved";
  $("solution-locked").hidden = open;
  $("solution-body").hidden = !open;
  if (open) {
    $("p-explanation").innerHTML = current.explanation ? marked.parse(current.explanation) : "";
    $("p-solution").textContent = current.solution;
  }
}

function openProblem(slug) {
  const p = bySlug.get(slug);
  if (!p) {
    current = null;
    $("home").hidden = false;
    $("workspace").hidden = true;
    document.title = "DSA Practice";
    renderSidebar();
    updateRunButton();
    return;
  }
  current = p;
  $("home").hidden = true;
  $("workspace").hidden = false;
  document.title = `${p.title} · DSA Practice`;
  $("p-title").textContent = p.title;
  const meta = $("p-meta");
  meta.replaceChildren(el("span", { class: `diff ${p.difficulty.toLowerCase()}`, text: p.difficulty }),
    el("span", { class: "chip", text: p.topic }), ...(p.tags || []).map((t) => el("span", { class: "chip", text: t })));
  const r = store.problems[slug];
  if (r?.peeked && r.status !== "solved") meta.append(el("span", { class: "chip warn", text: "Solution viewed" }));
  $("p-description").innerHTML = marked.parse(p.description);
  showTab("description");
  renderSolutionTab();
  editor.setValue(r?.code ?? p.starter);
  editor.clearHistory();
  $("results").replaceChildren(el("p", { class: "muted", text: "Run your code to see test results." }));
  renderSidebar();
  updateRunButton();
  setTimeout(() => editor.refresh(), 0);
}

/* ---------- running tests ---------- */

function kv(label, value, cls = "") {
  return el("div", { class: `kv ${cls}` }, el("div", { class: "k", text: label }), el("pre", { class: "v", text: value }));
}

function renderResults(res) {
  const box = $("results");
  box.replaceChildren();
  if (res.error) {
    box.append(el("div", { class: "summary fail", text: "Error" }), el("pre", { class: "error", text: res.error }));
    if (res.stdout) box.append(kv("Stdout", res.stdout));
    return;
  }
  const passed = res.cases.filter((c) => c.passed).length;
  const total = res.cases.length;
  const allPass = passed === total;
  box.append(el("div", { class: `summary ${allPass ? "pass" : "fail"}` },
    el("span", { text: allPass ? "Accepted" : "Wrong answer" }),
    el("span", { class: "muted", text: ` ${passed} / ${total} tests passed` })));
  if (res.stdout) box.append(kv("Stdout (module level)", res.stdout));
  res.cases.forEach((c, i) => {
    const d = el("details", { class: `case ${c.passed ? "pass" : "fail"}` },
      el("summary", {}, el("span", { class: "mark", text: c.passed ? "✓" : "✗" }), el("span", { text: `Case ${i + 1}` }),
        el("span", { class: "muted", text: ` ${c.ms} ms` })));
    if (!c.passed && i === res.cases.findIndex((x) => !x.passed)) d.open = true;
    for (const [k, v] of Object.entries(c.input)) d.append(kv(k, v));
    d.append(kv("Expected", c.expected));
    if (c.error) d.append(kv("Error", c.error, "error"));
    else d.append(kv("Output", c.actual, c.passed ? "" : "wrong"));
    if (c.stdout) d.append(kv("Stdout", c.stdout));
    box.append(d);
  });
}

async function runTests() {
  if (!current || running || !runtimeReady) return;
  const p = current;
  running = true;
  updateRunButton();
  $("results").replaceChildren(el("p", { class: "muted", text: "Running…" }));
  const code = editor.getValue();
  saveCode();
  try {
    const res = await runner.run(code, p.tests);
    if (current !== p) return;
    renderResults(res);
    const r = rec(p.slug);
    r.attempts += 1;
    const ok = !res.error && res.cases.every((c) => c.passed);
    if (ok) {
      if (r.status !== "solved") r.solvedAt = new Date().toISOString();
      r.status = "solved";
    } else if (r.status !== "solved") {
      r.status = "attempted";
    }
    saveStore();
    renderSidebar();
    renderSolutionTab();
  } catch (err) {
    if (current === p) {
      $("results").replaceChildren(el("div", { class: "summary fail", text: "Run failed" }), el("pre", { class: "error", text: err.message }));
    }
  } finally {
    running = false;
    updateRunButton();
  }
}

function saveCode() {
  if (!current) return;
  const code = editor.getValue();
  const r = rec(current.slug);
  if (code === current.starter) delete r.code;
  else r.code = code;
  saveStore();
}

/* ---------- boot ---------- */

async function boot() {
  editor = CodeMirror($("editor"), {
    mode: "python",
    lineNumbers: true,
    indentUnit: 4,
    tabSize: 4,
    matchBrackets: true,
    autoCloseBrackets: true,
    extraKeys: {
      Tab: (cm) => (cm.somethingSelected() ? cm.indentSelection("add") : cm.replaceSelection("    ", "end")),
      "Shift-Tab": (cm) => cm.indentSelection("subtract"),
      "Ctrl-Enter": runTests,
      "Cmd-Enter": runTests,
    },
  });
  editor.on("change", () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveCode, 400);
  });

  $("run-btn").addEventListener("click", runTests);
  $("reset-btn").addEventListener("click", () => {
    if (current && confirm("Replace your code with the starter code?")) {
      editor.setValue(current.starter);
      saveCode();
    }
  });
  $("reveal-btn").addEventListener("click", () => {
    rec(current.slug).peeked = true;
    saveStore();
    renderSolutionTab();
    openMetaRefresh();
  });
  $("copy-solution").addEventListener("click", () => {
    if (confirm("Replace your editor code with the reference solution?")) editor.setValue(current.solution);
  });
  document.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));
  $("filter").addEventListener("input", renderSidebar);
  window.addEventListener("hashchange", route);

  try {
    const res = await fetch("data/problems.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    problems = (await res.json()).problems;
  } catch (err) {
    $("problem-list").replaceChildren(el("p", { class: "muted pad", text: `Could not load problems (${err.message}). Run scripts/build_site.py first.` }));
    return;
  }
  problems.sort((a, b) => a.topic.localeCompare(b.topic) || a.order - b.order || DIFF_ORDER[a.difficulty] - DIFF_ORDER[b.difficulty]);
  bySlug = new Map(problems.map((p) => [p.slug, p]));
  route();
}

function openMetaRefresh() {
  // Re-render the meta chips so "Solution viewed" shows up immediately.
  const r = store.problems[current.slug];
  const meta = $("p-meta");
  if (r?.peeked && r.status !== "solved" && !meta.querySelector(".warn")) meta.append(el("span", { class: "chip warn", text: "Solution viewed" }));
}

function route() {
  const slug = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
  clearTimeout(saveTimer);
  if (current) saveCode();
  openProblem(slug);
}

boot();
