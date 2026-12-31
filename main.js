"use strict";
// Lowpoint Sales Goal: work back from a revenue goal to the leads, calls and proposals you need, from a ```salesgoal code block.
const obsidian = require("obsidian");

const SVGNS = "http://www.w3.org/2000/svg";
const AMT_KEYS = ["goal", "deal size", "won", "months", "weeks per month"];
const ALIASES = { "revenue goal": "goal", "target": "goal", "revenue": "goal", "average deal": "deal size", "avg deal": "deal size", "deal": "deal size",
  "average sale": "deal size", "order value": "deal size", "closed": "won", "won so far": "won", "already won": "won", "period months": "months" };

function num(v) { if (typeof v === "number") return isFinite(v) ? v : NaN; const x = parseFloat(String(v == null ? "" : v).replace(/[,\s%$]/g, "")); return isFinite(x) ? x : NaN; }
function key(k) { k = String(k).toLowerCase().trim().replace(/\s+/g, " "); return ALIASES[k] || k; }

// "deal size +20%" scales, "deal size 4000" sets, "goal +10000" adds; "<stage name> 30%" sets that stage's rate, "<stage name> +5%" adds points.
function parseChanges(txt, stageNames) {
  const out = [], errs = [];
  const names = (stageNames || []).map((n) => n.toLowerCase());
  String(txt).split(",").map((x) => x.trim()).filter(Boolean).forEach((part) => {
    const m = /^(.+?)\s+([+-]?)\s*([\d.,]+)\s*(%?)$/i.exec(part);
    if (!m) { errs.push(part); return; }
    const raw = m[1].toLowerCase().trim(), k = key(raw);
    if (AMT_KEYS.indexOf(k) >= 0) { out.push({ k: k, sign: m[2], v: num(m[3]), pct: m[4] === "%" }); return; }
    const si = names.indexOf(raw);
    if (si >= 0 || raw === "all stages") { out.push({ stage: si, all: raw === "all stages", sign: m[2], v: num(m[3]) }); return; }
    errs.push(part);
  });
  return { changes: out, errs: errs };
}

function apply(s, changes) {
  const q = Object.assign({}, s, { stages: s.stages.map((x) => Object.assign({}, x)) });
  (changes || []).forEach((c) => {
    if (c.k) {
      if (c.sign && c.pct) q[c.k] = q[c.k] * (1 + (c.sign === "-" ? -c.v : c.v) / 100);
      else q[c.k] = c.sign === "+" ? q[c.k] + c.v : c.sign === "-" ? q[c.k] - c.v : c.v;
      return;
    }
    const targets = c.all ? q.stages : [q.stages[c.stage]];
    targets.forEach((st) => { const v = c.v / 100; st.rate = c.sign === "+" ? st.rate + v : c.sign === "-" ? st.rate - v : v; });
  });
  q.stages.forEach((st) => { st.rate = Math.min(1, Math.max(0.001, st.rate)); });
  q.goal = Math.max(0, q.goal); q.won = Math.max(0, q.won); q["deal size"] = Math.max(0.01, q["deal size"]);
  q.months = Math.max(0.25, q.months); q["weeks per month"] = Math.max(1, q["weeks per month"]);
  return q;
}

function parseBlock(src) {
  const s = { currency: "", goal: NaN, "deal size": NaN, won: 0, months: 12, "weeks per month": 4.33, stages: [], scenLines: [], scen: [] }, errors = [];
  String(src).split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/\s+#.*$/, "").trim();
    if (!line || line.charAt(0) === "#" || line.indexOf("//") === 0) return;
    const parts = line.split("|").map((x) => x.trim());
    if (/^stage$/i.test(parts[0])) {
      const r = num(parts[2]);
      if (!parts[1] || isNaN(r)) { errors.push((i + 1) + ": expected stage | Leads | 20%  (share that moves to the next stage)"); return; }
      s.stages.push({ name: parts[1].slice(0, 30), rate: /%/.test(parts[2]) || r > 1 ? r / 100 : r });
      return;
    }
    if (/^scenario$/i.test(parts[0])) {
      if (parts.length < 3) { errors.push((i + 1) + ": expected scenario | name | deal size +20%, Calls 50%"); return; }
      s.scenLines.push({ line: i + 1, name: parts[1] || "Scenario", txt: parts.slice(2).join(",") });
      return;
    }
    const m = /^([a-z ]+?)\s*:\s*(.+)$/i.exec(line);
    if (!m) { errors.push((i + 1) + ": not understood: " + line.slice(0, 60)); return; }
    const k = key(m[1]), v = m[2].trim();
    if (k === "currency") { s.currency = v.slice(0, 6); return; }
    const n = num(v);
    if (isNaN(n)) { errors.push((i + 1) + ": expected a number for " + k); return; }
    if (AMT_KEYS.indexOf(k) >= 0) { s[k] = Math.max(0, n); return; }
    errors.push((i + 1) + ": unknown setting: " + m[1].slice(0, 30));
  });
  const names = s.stages.map((x) => x.name);
  s.scenLines.forEach((x) => {
    const p = parseChanges(x.txt, names);
    if (p.errs.length) errors.push(x.line + ": not understood in scenario: " + p.errs.join(", ").slice(0, 60));
    s.scen.push({ name: x.name, changes: p.changes });
  });
  if (isNaN(s.goal)) { errors.push("add goal: the revenue you want in this period"); s.goal = 0; }
  if (isNaN(s["deal size"])) { errors.push("add deal size: the average value of one won deal or sale"); s["deal size"] = 1; }
  if (!s.stages.length) errors.push("add stage lines, for example stage | Leads | 20%");
  return { state: apply(s, []), errors: errors };
}

// Deals = remaining goal / deal size, rounded up. Each stage, bottom up: needed = next stage / rate, rounded up.
function calc(s0, changes) {
  const s = apply(s0, changes);
  const remaining = Math.max(0, s.goal - s.won), deals = Math.ceil(remaining / s["deal size"] - 1e-9);
  const rows = [];
  let next = deals;
  for (let i = s.stages.length - 1; i >= 0; i--) {
    const need = Math.ceil(next / s.stages[i].rate - 1e-9);
    rows.unshift({ name: s.stages[i].name, rate: s.stages[i].rate, total: need, month: need / s.months, week: need / s.months / s["weeks per month"] });
    next = need;
  }
  const overall = s.stages.reduce((a, x) => a * x.rate, 1);
  return { s: s, remaining: remaining, deals: deals, dealsMonth: deals / s.months, dealsWeek: deals / s.months / s["weeks per month"], rows: rows, overall: overall, top: rows.length ? rows[0] : null };
}

function fmt(n, d) { if (n === null || n === undefined || !isFinite(n)) return "n/a"; d = d || 0; const p = Math.pow(10, d), v = Math.round(Math.abs(n) * p) / p;
  const t = v.toFixed(d).split("."); return (n < 0 && v !== 0 ? "-" : "") + t[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (t[1] ? "." + t[1] : ""); }
function f1(n) { return n !== null && isFinite(n) && n < 10 ? fmt(n, 1) : fmt(n); }
function pc(x) { if (x === null || x === undefined || !isFinite(x)) return "n/a"; const r = x * 100; return fmt(r, r < 10 && Math.round(r * 10) % 10 ? 1 : 0) + "%"; }

function svg(tag, attrs, parent) { const e = document.createElementNS(SVGNS, tag); Object.keys(attrs).forEach((k) => e.setAttribute(k, String(attrs[k]))); if (parent) parent.appendChild(e); return e; }

function drawFunnel(el, r) {
  const items = r.rows.map((x) => [x.name, x.week]).concat([["Won", r.dealsWeek]]);
  const rowH = 34, w = 1000, mid = w / 2, h = items.length * rowH + 8, max = Math.max.apply(null, items.map((x) => x[1]).concat([1e-9]));
  const g = svg("svg", { viewBox: "0 0 " + w + " " + h, class: "lsg-chart", role: "img", "aria-label": "Sales funnel per week" }, el);
  items.forEach((it, k) => {
    const y = 4 + k * rowH, bw = Math.max(230, (w - 80) * (it[1] / max));
    svg("rect", { x: mid - bw / 2, y: y + 3, width: bw, height: rowH - 8, rx: 4, class: "lsg-bar" + (k === items.length - 1 ? " lsg-won" : "") }, g);
    const t = svg("text", { x: mid, y: y + 22, class: "lsg-val", "text-anchor": "middle" }, g); t.textContent = it[0].slice(0, 24) + ": " + f1(it[1]) + " a week";
  });
}

function render(src, el, ctx, plugin) {
  const p = parseBlock(src), s = p.state, cur = s.currency ? s.currency + " " : "";
  const base = calc(s), cases = [["Base", base]].concat(s.scen.map((x) => [x.name, calc(s, x.changes)]));
  const box = el.createDiv({ cls: "lsg-box" });
  const head = box.createDiv({ cls: "lsg-head" });
  head.createDiv({ cls: "lsg-big", text: base.top ? "You need " + f1(base.top.week) + " " + base.top.name.toLowerCase() + " a week (" + fmt(base.top.total) + " in " + fmt(s.months, s.months % 1 ? 1 : 0) + " months) to win " + fmt(base.deals) + " deals" : "Add stage lines to see your funnel" });
  const bits = ["Goal " + cur + fmt(s.goal) + (s.won > 0 ? ", " + cur + fmt(s.won) + " already won, " + cur + fmt(base.remaining) + " to go" : "") + ". At " + cur + fmt(s["deal size"]) + " a deal that is " + fmt(base.deals) + " deals (" + f1(base.dealsMonth) + " a month, " + f1(base.dealsWeek) + " a week)."];
  if (base.top) bits.push("Overall " + pc(base.overall) + " of " + base.top.name.toLowerCase() + " become deals, so each one is worth about " + cur + fmt(s["deal size"] * base.overall, s["deal size"] * base.overall < 10 ? 2 : 0) + ".");
  head.createDiv({ cls: "lsg-lines", text: bits.join(" ") });
  if (base.rows.length) drawFunnel(box, base);
  const sHead = ["Stage", "Moves on", "Total", "Per month", "Per week"];
  const sRows = base.rows.map((x) => [x.name, pc(x.rate), fmt(x.total), f1(x.month), f1(x.week)]).concat([["Won deals", "", fmt(base.deals), f1(base.dealsMonth), f1(base.dealsWeek)]]);
  const t = box.createEl("table", { cls: "lsg-table" });
  const hr = t.createEl("thead").createEl("tr"); sHead.forEach((x) => hr.createEl("th", { text: x }));
  const tb = t.createEl("tbody"); sRows.forEach((row) => { const tr = tb.createEl("tr"); row.forEach((x) => tr.createEl("td", { text: x })); });
  let cHead = null, cRows = null;
  if (cases.length > 1 && base.top) {
    cHead = ["Case", "Deal size", "Deals", base.top.name + " total", base.top.name + " per week", "Overall rate"];
    cRows = cases.map((c) => [c[0], fmt(c[1].s["deal size"]), fmt(c[1].deals), fmt(c[1].top.total), f1(c[1].top.week), pc(c[1].overall)]);
    const t2 = box.createEl("table", { cls: "lsg-table lsg-cases" });
    const h2 = t2.createEl("thead").createEl("tr"); cHead.forEach((x) => h2.createEl("th", { text: x }));
    const b2 = t2.createEl("tbody"); cRows.forEach((row, k) => { const tr = b2.createEl("tr", { cls: k === 0 ? "lsg-base" : "" }); row.forEach((x) => tr.createEl("td", { text: x })); });
  }
  proBar(plugin, box, ctx, "sales goal", () => "**" + head.firstChild.textContent + "**\n\n" + bits.join(" ") + "\n\n" + mdTable(sHead, sRows) + "\n" + (cHead ? "\n" + mdTable(cHead, cRows) + "\n" : ""),
    () => csvText(sHead, base.rows.map((x) => [x.name, Math.round(x.rate * 1000) / 10, x.total, Math.round(x.month * 10) / 10, Math.round(x.week * 10) / 10]).concat([["Won deals", "", base.deals, Math.round(base.dealsMonth * 10) / 10, Math.round(base.dealsWeek * 10) / 10]])));
  box.createDiv({ cls: "lsg-note", text: "Deals = (goal - already won) / deal size, rounded up. Each stage, from the bottom: needed = next stage / share that moves on, rounded up. Per week uses " + fmt(s["weeks per month"], 2) + " weeks a month." });
  if (p.errors.length) { const er = box.createDiv({ cls: "lsg-errors" }); er.createEl("strong", { text: "Lines skipped" }); p.errors.forEach((x) => er.createDiv({ text: "Line " + x })); }
}

// ---- Lowpoint Pro (optional, paid): license check + Copy as Markdown + Export CSV ----
const PRO_PRODUCT_ID = "SwUTTnDUFGDDcmzZxdZ3Jw==";
const PRO_URL = "https://machinebout.gumroad.com/l/lowpoint-pro-obsidian";
const PRO_DEFAULTS = { licenseKey: "", pro: false };

async function verifyLicense(key) {
  const k = String(key || "").trim();
  if (!k) return { ok: false, msg: "Paste the license key from your receipt first." };
  try {
    const r = await obsidian.requestUrl({
      url: "https://api.gumroad.com/v2/licenses/verify",
      method: "POST",
      contentType: "application/x-www-form-urlencoded",
      body: "product_id=" + encodeURIComponent(PRO_PRODUCT_ID) + "&license_key=" + encodeURIComponent(k) + "&increment_uses_count=false",
      throw: false
    });
    let j = null;
    try { j = r.json; } catch (e) { j = null; }
    const p = j && j.purchase;
    if (j && j.success && p && !p.refunded && !p.chargebacked && !p.disputed) return { ok: true, msg: "Pro is on. Thank you!" };
    return { ok: false, msg: "This key was not accepted. Check it against your receipt email." };
  } catch (e) {
    return { ok: false, msg: "Could not reach the license check. Are you online?" };
  }
}

function mdTable(head, rows) {
  const esc = (v) => String(v).replace(/\|/g, "\\|");
  return ["| " + head.map(esc).join(" | ") + " |", "|" + head.map(() => " --- |").join(""), ...rows.map((r) => "| " + r.map(esc).join(" | ") + " |")].join("\n");
}

function csvText(head, rows) {
  const q = (v) => { const s = String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return [head, ...rows].map((r) => r.map(q).join(",")).join("\n") + "\n";
}

class ProModal extends obsidian.Modal {
  constructor(app, plugin) { super(app); this.plugin = plugin; }
  onOpen() {
    const c = this.contentEl;
    c.createEl("h3", { text: "Lowpoint Pro" });
    c.createEl("p", { text: "Pro adds Copy as Markdown (summary and tables ready to paste into an update, email or review note) and Export CSV (opens in Excel or Google Sheets) under every Lowpoint block, plus 9 ready money notes. One license key, paid once, works in every Lowpoint plugin (Sales Goal, Price, Rate, MRR, Hire, Runway, Break Even, Cash Flow)." });
    const a = c.createEl("a", { text: "Get a license key (paid, US$12)", href: PRO_URL });
    a.setAttr("target", "_blank");
    c.createEl("p", { text: "Already have a key? Paste it here. It is checked once with Gumroad's license service; nothing else is sent." });
    const inp = c.createEl("input", { type: "text", placeholder: "License key" });
    inp.style.width = "100%";
    const msg = c.createDiv();
    const b = c.createEl("button", { text: "Verify", cls: "mod-cta" });
    b.onclick = async () => {
      msg.setText("Checking...");
      const r = await this.plugin.setLicense(inp.value);
      msg.setText(r.msg);
      if (r.ok) setTimeout(() => this.close(), 900);
    };
  }
  onClose() { this.contentEl.empty(); }
}

class ProSettingTab extends obsidian.PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }
  display() {
    const c = this.containerEl;
    c.empty();
    c.createEl("p", { text: "The calculator is free and complete. Lowpoint Pro (optional, paid once) adds Copy as Markdown and Export CSV buttons under each block. Verifying a key sends it once to Gumroad's license service (api.gumroad.com); nothing else leaves your vault." });
    let val = this.plugin.settings.licenseKey;
    const st = new obsidian.Setting(c).setName("License key").setDesc(this.plugin.settings.pro ? "Pro is on." : "Not verified yet.")
      .addText((t) => t.setPlaceholder("License key").setValue(val).onChange((v) => { val = v; }))
      .addButton((b) => b.setButtonText("Verify").setCta().onClick(async () => {
        st.setDesc("Checking...");
        const r = await this.plugin.setLicense(val);
        st.setDesc(r.msg);
      }));
    new obsidian.Setting(c).setName("Get Lowpoint Pro").setDesc("US$12, one time, includes 9 ready money notes.")
      .addButton((b) => b.setButtonText("Open the page").onClick(() => window.open(PRO_URL)));
  }
}

function proBar(plugin, box, ctx, kind, getMd, getCsv) {
  if (!plugin) return;
  const bar = box.createDiv({ cls: "lp-pro-bar" });
  const tag = plugin.settings.pro ? "" : " (Pro)";
  const b1 = bar.createEl("button", { text: "Copy as Markdown" + tag });
  const b2 = bar.createEl("button", { text: "Export CSV" + tag });
  b1.onclick = async () => {
    if (!plugin.settings.pro) return new ProModal(plugin.app, plugin).open();
    await navigator.clipboard.writeText(getMd());
    new obsidian.Notice("Copied as Markdown.");
  };
  b2.onclick = async () => {
    if (!plugin.settings.pro) return new ProModal(plugin.app, plugin).open();
    const src = (ctx && ctx.sourcePath) || "Lowpoint.md";
    const base = src.replace(/\.md$/i, "");
    const d = new Date(), day = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const path = obsidian.normalizePath(base + " " + kind + " " + day + ".csv");
    const ex = plugin.app.vault.getAbstractFileByPath(path);
    if (ex instanceof obsidian.TFile) await plugin.app.vault.modify(ex, getCsv()); else await plugin.app.vault.create(path, getCsv());
    new obsidian.Notice("Saved " + path);
  };
}
// ---- end Lowpoint Pro ----

const TEMPLATE = [
  "```salesgoal",
  "currency: USD",
  "goal: 120000           # revenue you want in this period",
  "months: 12",
  "deal size: 2500        # average value of one won deal",
  "won: 10000             # optional, already closed",
  "stage | Leads | 30%    # share of leads that book a call",
  "stage | Calls | 50%    # share of calls that get a proposal",
  "stage | Proposals | 40%  # share of proposals you win",
  "scenario | Bigger deals | deal size +20%",
  "scenario | Better proposals | Proposals 55%",
  "scenario | Everything a bit better | all stages +5%",
  "```",
  ""
].join("\n");
class LowpointSalesGoal extends obsidian.Plugin {
  async onload() {
    this.settings = Object.assign({}, PRO_DEFAULTS, await this.loadData());
    this.addSettingTab(new ProSettingTab(this.app, this));
    this.registerMarkdownCodeBlockProcessor("salesgoal", (src, el, ctx) => render(src, el, ctx, this));
    this.addCommand({ id: "insert-sales-goal-calculator", name: "Insert a sales goal calculator", editorCallback: (editor) => editor.replaceSelection(TEMPLATE) });
  }
  async setLicense(key) {
    const r = await verifyLicense(key);
    this.settings.licenseKey = String(key || "").trim();
    this.settings.pro = r.ok;
    await this.saveData(this.settings);
    return r;
  }
}

module.exports = LowpointSalesGoal;
module.exports._test = { mdTable: mdTable, csvText: csvText, verifyLicense: verifyLicense, parseBlock: parseBlock, calc: calc, template: () => TEMPLATE, parseChanges: parseChanges };
