// ====== DƏYƏRLƏR ======
const CFG = {
  creditType: "Adi",          // Kreditin növü
  // Banklar: bu siyahıdan HƏR DƏFƏ təsadüfi biri seçilir.
  // Böyük/kiçik hərf, ə/e, ı/i, ö/o, ü/u, ş/s, ç/c, ğ/g, dırnaq, ASC/QSC, boşluq fərq etmir.
  bankNames: [
    "Azərbaycan Sənaye Bankı",
    "Bank VTB (Azərbaycan)",
    "Bank of Baku",
    "Expressbank",
    "Rabitəbank",
    "TuranBank",
    "YapıKredi Bank Azərbaycan",
    "Yelo Bank",
    "Ziraat Bank Azərbaycan"
  ],
  branchRandom: true,         // Filial: siyahıdan təsadüfi biri (false -> branchIndex-ci)
  branchIndex: 1,
  creditAmount: 150000,
  termYears: 25,
  downPayment: 50000,

  autoOnAdi: true,            // "Kreditin növü"-də Adi seçilən kimi (sən seçsən də) qalanını özü doldurur
  autoRunOnLoad: false,       // true -> səhifə açılan kimi Adi-ni də özü seçir
  clickCalculate: false,      // true -> sonda "Hesabla" düyməsinə də basır

  branchWaitMs: 5000,         // bank seçiləndən sonra filial siyahısını ən çox nə qədər gözləsin
  stepTimeoutMs: 10000,       // qalan addımlar üçün ən çox gözləmə

  human: true,                // true -> əl ilə doldurulmuş kimi: fasilələr, rəqəmləri bir-bir yazmaq, siçan hərəkəti
  slow: 0.3,                  // tempo çarpanı: 1 = yavaş (əvvəlki), 0.3 = sürətli, 0.15 = çox sürətli, 0 = ani
  quiet: false                 // true -> ekranda düymə/yazı çıxmır (yalnız xəta və Alt+D göstərilir). Alt+F işləyir
};

// Xananın səhifədə necə adlana biləcəyi (soldan sağa yoxlanır)
const LABELS = {
  type:   ["Kreditin növü", "Kredit növü", "Kreditin tipi", "Kredit tipi"],
  bank:   ["Bank", "Bankı seçin", "Bank seçin", "Müvəkkil bank", "Bankın adı"],
  branch: ["Baş ofis/filial", "Baş ofis / filial", "Filial", "Bankın filialı", "Filiallar", "Baş ofis"],
  amount: ["Kredit məbləği", "Kreditin məbləği", "Məbləğ"],
  term:   ["Müddət", "Kreditin müddəti", "Müddəti", "Kredit müddəti"],
  down:   ["İlkin ödəniş", "İlkin ödənişin məbləği", "İlkin ödəniş məbləği"]
};
// =======================

const NUMS = [
  { name: "Məbləğ", key: "amount", val: () => CFG.creditAmount },
  { name: "Müddət", key: "term",   val: () => CFG.termYears },
  { name: "İlkin",  key: "down",   val: () => CFG.downPayment }
];

// ---------- Köməkçilər ----------
const norm = s => (s || "").toLocaleLowerCase("az").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const fold = s => norm(s).replace(/ /g, "").replace(/ı/g, "i").replace(/ə/g, "e").replace(/ö/g, "o").replace(/ü/g, "u").replace(/ç/g, "c").replace(/ş/g, "s").replace(/ğ/g, "g");
const digits = s => (s || "").replace(/\D/g, "");
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rnd = (a, b) => a + Math.random() * (b - a);
const pause = (a, b) => CFG.human && CFG.slow > 0 ? sleep(rnd(a, b) * CFG.slow) : Promise.resolve();   // insan kimi təsadüfi fasilə
const cls = el => (el && el.getAttribute && el.getAttribute("class")) || "";
const isMine = el => !!(el.closest && el.closest("#__autofill_btn, #__autofill_toast"));
const innermost = arr => arr.filter(a => !arr.some(b => b !== a && a.contains(b)));
const clock = () => { const d = new Date(); return d.toTimeString().slice(0, 8) + "." + String(d.getMilliseconds()).padStart(3, "0"); };

function visible(el) {
  if (!el || !el.isConnected || !el.getBoundingClientRect) return false;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return false;
  const cs = getComputedStyle(el);
  return cs.visibility !== "hidden" && cs.display !== "none";
}

let cancelled = false;
const STOP = "__stop__";
const checkStop = () => { if (cancelled) throw new Error(STOP); };

// Şərt ödənənə qədər gözlə. Səhifədə hər dəyişiklikdə DƏRHAL yoxlayır (+ ehtiyat üçün hər 50 ms)
function waitFor(fn, ms = Infinity, every = 50) {
  return new Promise(resolve => {
    let done = false, scheduled = false, timer = null;
    const finish = r => { if (done) return; done = true; mo.disconnect(); clearInterval(iv); clearTimeout(timer); resolve(r); };
    const check = () => {
      scheduled = false;
      if (done) return;
      if (cancelled) return finish(null);
      let r = null; try { r = fn(); } catch (e) {}
      if (r) finish(r);
    };
    const mo = new MutationObserver(() => { if (!scheduled) { scheduled = true; Promise.resolve().then(check); } });
    mo.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    const iv = setInterval(check, every);
    if (ms !== Infinity) timer = setTimeout(() => finish(null), ms);
    check();
  });
}

// Shadow DOM daxil hər yerdə axtarış
let rootsCache = null, rootsAt = 0;
function roots() {
  if (rootsCache && performance.now() - rootsAt < 500) return rootsCache;
  const out = [document];
  const walk = root => {
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) if (n.shadowRoot) { out.push(n.shadowRoot); walk(n.shadowRoot); }
  };
  try { walk(document); } catch (e) {}
  rootsCache = out; rootsAt = performance.now();
  return out;
}
const qsa = sel => roots().flatMap(r => [...r.querySelectorAll(sel)]);

function closestUp(el, sel, depth) {
  for (let a = el, i = 0; a && i <= depth; a = a.parentElement, i++) if (a.matches && a.matches(sel)) return a;
  return null;
}

// ---------- Hadisələr (real istifadəçi kimi) ----------
const fire = (el, types) => types.forEach(t => el.dispatchEvent(new Event(t, { bubbles: true })));

function mouse(el) {
  try { el.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (e) {}
  const r = el.getBoundingClientRect();
  // Həmişə düz mərkəzə yox, elementin içində təsadüfi nöqtəyə
  const cx = r.left + r.width * (CFG.human ? rnd(0.25, 0.75) : 0.5);
  const cy = r.top + r.height * (CFG.human ? rnd(0.3, 0.7) : 0.5);
  const o = { bubbles: true, cancelable: true, composed: true, view: window, clientX: cx, clientY: cy, button: 0 };
  const P = window.PointerEvent || MouseEvent;
  if (CFG.human) {                                   // əvvəl üzərinə gəlir
    el.dispatchEvent(new P("pointerover", { ...o, pointerType: "mouse", isPrimary: true }));
    el.dispatchEvent(new MouseEvent("mouseover", o));
    el.dispatchEvent(new P("pointermove", { ...o, pointerType: "mouse", isPrimary: true }));
    el.dispatchEvent(new MouseEvent("mousemove", o));
  }
  el.dispatchEvent(new P("pointerdown", { ...o, pointerType: "mouse", isPrimary: true }));
  el.dispatchEvent(new MouseEvent("mousedown", o));
  try { el.focus({ preventScroll: true }); } catch (e) {}
  el.dispatchEvent(new P("pointerup", { ...o, pointerType: "mouse", isPrimary: true }));
  el.dispatchEvent(new MouseEvent("mouseup", o));
  el.dispatchEvent(new MouseEvent("click", o));
}

const KEYCODES = { Enter: 13, Escape: 27, ArrowDown: 40, " ": 32 };
function key(el, k) {
  const o = { key: k, code: k === " " ? "Space" : k, keyCode: KEYCODES[k] || 0, which: KEYCODES[k] || 0, bubbles: true, cancelable: true, composed: true };
  el.dispatchEvent(new KeyboardEvent("keydown", o));
  el.dispatchEvent(new KeyboardEvent("keyup", o));
}

// ---------- Etiketi və xananı tapmaq ----------
const LABEL_SEL = "label, span, div, p, legend, h1, h2, h3, h4, h5, h6, td, th, dt, strong, b, small, mat-label";
const DD_SEL = "mat-select, .mat-mdc-select, .mat-select, ng-select, .ng-select, p-dropdown, .p-dropdown, p-select, .p-select, " +
  ".ant-select, .select2-container, .el-select, .v-select, .v-autocomplete, .choices, .multiselect, .vs__dropdown-toggle, " +
  ".MuiSelect-select, .bootstrap-select, .chosen-container, .dropdown-toggle";
const CTRL_SEL = "select, input:not([type=hidden]), textarea, [role=combobox], [role=listbox], [aria-haspopup]:not([aria-haspopup=false]), " + DD_SEL;
const SELECTISH = "[class*=select i], [class*=dropdown i], [class*=combo i], [class*=autocomplete i]";

function findLabels(aliases) {
  const els = qsa(LABEL_SEL).filter(e => !isMine(e) && e.textContent.length < 80 && visible(e));
  const texts = els.map(e => norm(e.textContent));
  for (const mode of ["exact", "starts"]) {
    for (const a of aliases.map(norm)) {
      const hits = els.filter((e, i) => mode === "exact" ? texts[i] === a : texts[i].startsWith(a + " "));
      if (hits.length) return innermost(hits);
    }
  }
  return [];
}

function toField(c) {
  if (!c || isMine(c)) return null;
  if (c.tagName === "SELECT") {
    if (visible(c)) return { kind: "select", el: c };
    const box = c.parentElement;
    const ui = box && [...box.querySelectorAll(DD_SEL + ", [role=combobox], [aria-haspopup]")].find(visible);
    return ui ? { kind: "dropdown", el: closestUp(ui, DD_SEL, 3) || ui, native: c } : { kind: "select", el: c, hidden: true };
  }
  const dd = closestUp(c, DD_SEL, 4);
  if (dd) return { kind: "dropdown", el: dd };
  const role = c.getAttribute("role"), hp = c.getAttribute("aria-haspopup");
  if (role === "combobox" || role === "listbox" || (hp && hp !== "false")) return { kind: "dropdown", el: c };
  if (c.matches("input[type=radio], input[type=checkbox]")) return { kind: "radio", el: c };
  if (c.matches("input, textarea")) {
    if (c.getAttribute("aria-hidden") === "true") return null;            // MUI-nin gizli köməkçi xanası
    const box = c.type !== "number" && c.type !== "range" && closestUp(c.parentElement, SELECTISH, 3);
    if (box && (c.readOnly || box.querySelector("[class*=arrow i], [class*=caret i], [class*=chevron i], svg"))) return { kind: "dropdown", el: box, input: c };
    return { kind: "input", el: c };
  }
  return { kind: "dropdown", el: c };
}

let labelsCache = null, labelsAt = 0;
function allFieldLabels() {
  if (labelsCache && performance.now() - labelsAt < 1000 && labelsCache.every(l => l.isConnected)) return labelsCache;
  labelsCache = Object.keys(LABELS).flatMap(k => findLabels(LABELS[k]));
  labelsAt = performance.now();
  return labelsCache;
}
const after = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);   // b, a-dan sonradır
function clickable(e) {
  if (isMine(e) || !visible(e)) return false;
  if (e.matches("button, [tabindex], [role=button], [role=combobox], [aria-haspopup]")) return true;
  return getComputedStyle(e).cursor === "pointer";
}

function fieldNearLabel(label) {
  const root = label.getRootNode();
  if (label.htmlFor && root.getElementById) { const f = toField(root.getElementById(label.htmlFor)); if (f) return f; }
  if (label.id) { const c = qsa("[aria-labelledby]").find(e => e.getAttribute("aria-labelledby").split(/\s+/).includes(label.id)); if (c) { const f = toField(c); if (f) return f; } }
  const others = allFieldLabels().filter(l => l !== label && !l.contains(label) && !label.contains(l));
  let a = label.parentElement;
  for (let lvl = 0; lvl < 7 && a; lvl++, a = a.parentElement) {
    let cs = [...a.querySelectorAll(CTRL_SEL)].filter(c => !isMine(c) && (visible(c) || c.tagName === "SELECT"));
    const inside = others.filter(o => a.contains(o));
    if (inside.length) {
      // Bu səviyyədə başqa sahənin etiketi də var: yalnız bu etiketlə növbəti etiket ARASINA bax
      const next = inside.filter(o => after(label, o)).sort((x, y) => after(x, y) ? -1 : 1)[0] || null;
      const between = c => after(label, c) && (!next || after(c, next));
      cs = cs.filter(between);
      if (!cs.length) {
        const ck = [...a.querySelectorAll("*")].filter(e => between(e) && !next?.contains(e) && clickable(e));
        return ck.length ? { kind: "dropdown", el: ck[0] } : null;
      }
    }
    if (!cs.length) continue;
    const fields = [];
    for (const c of cs) { const f = toField(c); if (f && !fields.some(x => x.el === f.el)) fields.push(f); }
    const vis = fields.filter(f => visible(f.el));
    const pool = vis.length ? vis : fields;
    if (!pool.length) continue;
    return pool.find(f => label.compareDocumentPosition(f.el) & Node.DOCUMENT_POSITION_FOLLOWING) || pool[0];
  }
  return null;
}

function fieldByAttr(aliases) {
  const as = aliases.map(norm);
  const c = qsa("input:not([type=hidden]), select, textarea, [role=combobox], [aria-label], [placeholder]").find(e =>
    !isMine(e) && visible(e) && ["placeholder", "aria-label", "title"].some(k => as.includes(norm(e.getAttribute(k)))));
  return toField(c);
}

const fieldCache = {};
function findField(k) {
  const c = fieldCache[k];
  if (c && c.el.isConnected && (c.hidden || visible(c.el))) return c;
  let f = null;
  for (const l of findLabels(LABELS[k])) { f = fieldNearLabel(l); if (f) break; }
  f = f || fieldByAttr(LABELS[k]);
  if (f) fieldCache[k] = f;
  return f;
}

function isDisabled(f) {
  const els = [f.el, f.native, f.input, f.el.querySelector && f.el.querySelector("input, select, [role=combobox]")].filter(Boolean);
  return els.some(e => e.disabled || e.getAttribute("aria-disabled") === "true" || /(^|[\s_-])(is-)?disabled\b/i.test(cls(e)) || /select-disabled|p-disabled/i.test(cls(e)));
}

// Radio / düymə şəklində seçim (məs. "Adi" düyməsi)
function findChoice(k, text) {
  const t = norm(text);
  for (const label of findLabels(LABELS[k])) {
    let a = label.parentElement;
    for (let l = 0; l < 4 && a; l++, a = a.parentElement) {
      const c = [...a.querySelectorAll("label, button, [role=radio], [role=tab], [role=button], .btn, li, span, div, a")]
        .filter(e => !isMine(e) && visible(e) && norm(e.textContent) === t && !e.closest("select, " + DD_SEL + ", [role=combobox], [role=listbox], [role=option]"));
      if (c.length) return innermost(c)[0];
    }
  }
  return null;
}

// ---------- Siyahılar ----------
const BAD_OPT = /seçin|secin|seçim edin|seçilməyib|^select|^choose|məlumat (tapılmadı|yoxdur)|nəticə (tapılmadı|yoxdur)|^no (data|items|results|options)|yüklənir|^loading|^axtar/;
const isPlaceholder = (o, i) => !norm(o.text) || BAD_OPT.test(norm(o.text)) || (i === 0 && o.value === "");
const realOpts = el => [...el.options].filter((o, i) => !o.disabled && !isPlaceholder(o, i));
const sig = el => [...el.options].map(o => o.value + "|" + o.text).join(";");

function pickIndex(texts, step, complete) {
  if (step.random) return texts.length ? Math.floor(Math.random() * texts.length) : -2;
  if (step.byText) {
    const t = norm(step.byText());
    let i = texts.findIndex(x => norm(x) === t);
    if (i < 0) i = texts.findIndex(x => norm(x).startsWith(t + " "));
    return i;
  }
  if (step.byDigits) { const d = String(step.byDigits()); return texts.findIndex(x => digits(x) === d); }
  const n = step.byIndex();
  if (texts.length >= n) return n - 1;
  return complete ? texts.length - 1 : -2;
}

function setSelect(el, o) {
  try { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(el, o.value); } catch (e) {}
  el.selectedIndex = o.index;
  fire(el, ["input", "change"]);
}

function chooseNative(el, step, force) {
  const opts = realOpts(el);
  const i = pickIndex(opts.map(o => o.text), step, true);
  if (i < 0) throw new Error("uyğun seçim yoxdur");
  const o = opts[i];
  const changed = el.selectedIndex !== o.index;
  if (changed || force) setSelect(el, o);
  return { text: o.text.trim(), changed };
}

const OPT_SEL = "[role=option], mat-option, .mat-option, .mat-mdc-option, .ng-option, .p-dropdown-item, .p-select-option, " +
  ".ant-select-item-option, .select2-results__option, .el-select-dropdown__item, .v-list-item, .choices__item--choice, " +
  ".vs__dropdown-option, .multiselect__option, .MuiMenuItem-root, .dropdown-menu .dropdown-item, .dropdown-menu li, " +
  ".chosen-results li, [role=listbox] li, [role=menu] li";

const optDisabled = o => o.getAttribute("aria-disabled") === "true" || /disabled/i.test(cls(o));

// Hazırda açıq olan siyahının bütün elementləri (aktiv olmayanlar da, işarə ilə)
// Hərəkətdən əvvəl görünən elementlərin "şəkli" — sonra yeni çıxanları tapmaq üçün
let baseVis = null;
function snapshot() { baseVis = new Set(qsa("*").filter(e => !isMine(e) && visible(e))); genAt = 0; }

// Heç bir tanınan işarəsi olmayan siyahı: yeni görünən, eyni valideyndə yan-yana duran yazılar
let genCache = [], genAt = 0;
function genericList() {
  if (!baseVis) return [];
  if (performance.now() - genAt < 25) return genCache;
  const fresh = qsa("li, div, span, a, button, p, td, label").filter(e => !baseVis.has(e) && !isMine(e) && e.children.length <= 3 &&
    e.textContent.trim().length > 1 && e.textContent.length < 150 && !BAD_OPT.test(norm(e.textContent)) && visible(e));
  const groups = new Map();
  for (const e of innermost(fresh)) {
    let it = e;
    while (it.parentElement && it.parentElement.children.length < 2) it = it.parentElement;
    const parent = it.parentElement;
    if (!parent || baseVis.has(parent) || parent.querySelector("input:not([type=hidden]):not([aria-hidden=true]), select, textarea")) continue;
    if (!groups.has(parent)) groups.set(parent, new Set());
    groups.get(parent).add(it);
  }
  let best = [];
  for (const g of groups.values()) if (g.size > best.length) best = [...g];
  genCache = best; genAt = performance.now();
  return best;
}

function openList() {
  let os = innermost(qsa(OPT_SEL).filter(o => !isMine(o) && visible(o)));
  const generic = !os.length;
  if (generic) os = genericList();
  const list = os.map(o => ({ el: o, text: o.textContent.trim(), disabled: optDisabled(o) }))
                 .filter(x => norm(x.text) && !BAD_OPT.test(norm(x.text)));
  list.generic = generic;
  return list;
}
const visibleOptions = () => openList().filter(x => !x.disabled).map(x => x.el);

function displayText(f) {
  const parts = [f.el.textContent];
  [f.el, ...f.el.querySelectorAll("input")].forEach(i => { if ("value" in i && typeof i.value === "string") parts.push(i.value); });
  if (f.native && f.native.selectedIndex >= 0) parts.push(f.native.options[f.native.selectedIndex].text);
  return norm(parts.join(" "));
}

const POPUP_SEL = "[role=listbox], [role=menu], .MuiPopover-root, .MuiMenu-paper, .cdk-overlay-pane, .ng-dropdown-panel, " +
  ".ant-select-dropdown, .p-dropdown-panel, .select2-dropdown, .el-select-dropdown, .dropdown-menu.show";
const popupOpen = () => qsa(POPUP_SEL).some(e => !isMine(e) && visible(e));

function trigger(f) {
  const el = f.el;
  if (el.matches("[role=combobox], [aria-haspopup]")) return el;
  return el.querySelector("[role=combobox], .ng-select-container, .ant-select-selector, .select2-selection, .el-input__inner, " +
    ".p-dropdown-label, .vs__dropdown-toggle, .chosen-single, .dropdown-toggle, .multiselect__tags, [aria-haspopup]") || f.input || el;
}

async function closePopups() {
  if (!openList().length) return;
  key(document.activeElement || document.body, "Escape");
  if (!openList().length) return;
  const bd = qsa(".cdk-overlay-backdrop, .MuiBackdrop-root, .MuiPopover-root > div:first-child").find(visible);
  if (bd) mouse(bd);
  await waitFor(() => !openList().length, 300);
}

function openWith(f, method) {
  const t = trigger(f);
  if (method === 0) mouse(t);
  else if (method === 1) { t.focus && t.focus(); key(t, "ArrowDown"); }
  else if (method === 2) { t.focus && t.focus(); key(t, "Enter"); key(t, " "); }
  else mouse(f.el);
}

async function waitOptions(before, ms) {
  let prev = -1, same = 0;
  return waitFor(() => {
    const o = visibleOptions().filter(x => !before.has(x));
    if (o.length && o.length === prev) same++; else same = 0;
    prev = o.length;
    return same >= 1 ? o : null;
  }, ms, 30);
}

function scroller(el) {
  for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
    const s = getComputedStyle(a).overflowY;
    if ((s === "auto" || s === "scroll") && a.scrollHeight > a.clientHeight + 2) return a;
  }
  return null;
}

async function pickWithScroll(opts, step, before) {
  const texts = opts.map(o => o.textContent.trim());
  let i = pickIndex(texts, step, false);
  const sc = scroller(opts[0]);
  while ((i === -2 || i === -1) && sc && sc.scrollTop + sc.clientHeight < sc.scrollHeight - 2) {
    sc.scrollTop += Math.max(40, sc.clientHeight * 0.8);
    sc.dispatchEvent(new Event("scroll"));
    await sleep(100);
    visibleOptions().filter(x => !before.has(x)).forEach(o => { const t = o.textContent.trim(); if (!texts.includes(t)) texts.push(t); });
    i = pickIndex(texts, step, false);
  }
  if (i === -2) i = pickIndex(texts, step, true);
  if (i < 0) return null;
  const want = texts[i];
  const el = visibleOptions().find(o => o.textContent.trim() === want);
  return el ? { el, text: want } : null;
}

async function clickOption(f, el, text) {
  const shownBefore = displayText(f);
  await pause(250, 700);                       // siyahıya "baxır", sonra klikləyir
  mouse(el);
  await waitFor(() => !visible(el), 700, 30);
  if (visible(el)) { key(el, "Enter"); await sleep(100); }
  const now = displayText(f);
  if (now.includes(norm(text)) || (now && now !== shownBefore)) return true;
  if (f.native) {
    const o = [...f.native.options].find(x => norm(x.text) === norm(text));
    if (o) { setSelect(f.native, o); return true; }
  }
  return false;
}

async function chooseDropdown(f, step, timeoutMs = CFG.stepTimeoutMs, force = false) {
  if (!force && step.byText && displayText(f).split(" ").length < 12 && ` ${displayText(f)} `.includes(` ${norm(step.byText())} `))
    return { text: step.byText(), changed: false };

  await pause(300, 800);
  const deadline = performance.now() + timeoutMs;
  let method = 0, lastErr = "siyahı açılmadı";
  while (performance.now() < deadline) {
    checkStop();
    await closePopups();
    snapshot();
    const before = new Set(visibleOptions());
    openWith(f, method % 4);
    const opts = await waitOptions(before, 400);
    if (!opts) {
      if (!popupOpen()) method++;              // bu üsul açmadısa, növbəti üsulu yoxla
      continue;                                // açıldı, amma boşdur: bir azdan yenidən aç
    }
    const hit = await pickWithScroll(opts, step, before);
    if (!hit) { lastErr = "uyğun seçim yoxdur"; continue; }
    if (await clickOption(f, hit.el, hit.text)) return { text: hit.text, changed: true };
    lastErr = "seçim qəbul olunmadı";
  }
  await closePopups();
  throw new Error(lastErr);
}

// ---------- 1. Kreditin növü ----------
async function waitType() {
  let f = null, choice = null;
  await waitFor(() => {
    choice = findChoice("type", CFG.creditType); if (choice) return true;
    f = findField("type");
    if (!f || isDisabled(f)) return false;
    if (f.kind === "select") return pickIndex(realOpts(f.el).map(o => o.text), { byText: () => CFG.creditType }, true) >= 0;
    return true;
  });
  checkStop();
  return { f, choice };
}

function typeIsSet(t) {
  const want = norm(CFG.creditType);
  if (t.choice) return !!t.clicked || /active|selected|checked/i.test(cls(t.choice)) || t.choice.getAttribute("aria-checked") === "true" ||
    !!(t.choice.querySelector("input:checked") || (t.choice.htmlFor && document.getElementById(t.choice.htmlFor)?.checked));
  const f = findField("type") || t.f;
  if (!f) return false;
  if (f.kind === "select") { const o = f.el.options[f.el.selectedIndex]; return !!o && norm(o.text) === want; }
  const d = displayText(f);
  return d.split(" ").length < 12 && ` ${d} `.includes(` ${want} `);
}

async function selectType(t, force) {
  const step = { byText: () => CFG.creditType };
  if (t.choice) {
    const on = /active|selected|checked/i.test(cls(t.choice)) || t.choice.getAttribute("aria-checked") === "true";
    if (!on || force) {
      mouse(t.choice);
      const radio = t.choice.querySelector("input[type=radio]") || (t.choice.htmlFor && document.getElementById(t.choice.htmlFor));
      if (radio && !radio.checked) { radio.checked = true; fire(radio, ["input", "change"]); }
      t.clicked = true;
    }
    return { text: t.choice.textContent.trim() };
  }
  const f = findField("type") || t.f;
  if (f.kind === "select") return chooseNative(f.el, step, force);
  return chooseDropdown(f, step, CFG.stepTimeoutMs, force);
}

// ---------- 2. Bank ----------
// Bu yazı bizim siyahıdakı banklardan biridir?
function isTargetBank(text) {
  const full = fold(text);
  return CFG.bankNames.some(n => { const k = fold(n); return k && full.includes(k); });
}

// Bank siyahısı: [{text, disabled, opt | el}]
function readBanks() {
  const f = findField("bank");
  if (f && f.kind === "select") {
    const list = [...f.el.options].map((o, i) => ({ o, i })).filter(({ o, i }) => !isPlaceholder(o, i))
      .map(({ o }) => ({ text: o.text.trim(), disabled: o.disabled, opt: o }));
    return list.length ? { f, list } : null;
  }
  const list = openList();                     // sayt siyahını özü açıbsa
  if (list.length >= (list.generic ? 3 : 1) && !list.some(x => norm(x.text) === norm(CFG.creditType))) return { f, list, open: true };
  return null;
}

// Hər işləmədə bir bank təsadüfi seçilir və həmin işləmə boyu dəyişmir
let chosenKey = null;
function findTarget(list) {
  const ok = list.filter(x => !x.disabled && isTargetBank(x.text));
  if (!ok.length) return null;
  const keep = chosenKey && ok.find(x => fold(x.text) === chosenKey);
  if (keep) return keep;
  const p = ok[Math.floor(Math.random() * ok.length)];
  chosenKey = fold(p.text);
  return p;
}

async function waitBanks(status) {
  let lastProbe = 0;
  const tStart = performance.now();
  for (;;) {
    checkStop();
    if (performance.now() - tStart > 30000)
      throw new Error("Bank siyahısı 30 s-də açılmadı.\n   Xanalar: " + curVals() + "\n   Rəqəmlər sayta uyğun deyilsə bank çıxmır — CFG-də məbləğ/müddət/ilkin ödənişi yoxla.");
    const r = await waitFor(readBanks, 200);
    if (r) {
      if (findTarget(r.list)) return r;
      // siyahıda uyğun bank hələ yoxdursa (hissə-hissə gəlir / aktiv deyil) bir az da gözlə
      const r2 = await waitFor(() => { const x = readBanks(); return x && findTarget(x.list) ? x : null; }, 1500);
      return r2 || readBanks() || r;
    }
    status("⏳ Banklar gözlənilir... " + curVals());
    const now = performance.now();
    const f = findField("bank");
    if (f && f.kind !== "select" && !isDisabled(f) && now - lastProbe > 1500) {   // özəl siyahı: açıb bax
      lastProbe = now;
      snapshot();
      openWith(f, 0);
      if (await waitFor(readBanks, 400)) continue;
      await closePopups();
    }
  }
}

async function selectBank(r, b) {
  if (r.f && r.f.kind === "select") {
    if (CFG.human) { mouse(r.f.el); await pause(500, 1200); }
    setSelect(r.f.el, b.opt); return true;
  }
  if (r.open && b.el && b.el.isConnected) {
    if (r.f) return clickOption(r.f, b.el, b.text);
    mouse(b.el); return true;
  }
  return !!(await chooseDropdown(r.f, { byText: () => b.text }, 3000, true));
}

// ---------- 3. Filial ----------
async function selectBranch(beforeSig) {
  const step = CFG.branchRandom ? { random: true } : { byIndex: () => CFG.branchIndex };
  const f = await waitFor(() => {
    const x = findField("branch");
    if (!x || isDisabled(x)) return null;
    if (x.kind === "select") return realOpts(x.el).length && sig(x.el) !== beforeSig ? x : null;
    return x;
  }, CFG.branchWaitMs);
  checkStop();
  if (!f) return null;
  if (f.kind === "select") { await pause(500, 1100); return chooseNative(f.el, step); }
  try { return await chooseDropdown(f, step, CFG.branchWaitMs); } catch (e) { if (e.message === STOP) throw e; return null; }
}

// ---------- 4. Rəqəm xanaları ----------
function nativeSet(el, v) {
  const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(el, v);
}
function valueOk(raw, v) {
  const d = digits(raw);
  if (d === v) return true;
  return d.startsWith(v) && /^0+$/.test(d.slice(v.length)) && /[.,]\d{1,2}\s*\D*$/.test((raw || "").trim());
}

function typeInto(el, v, mode) {
  try { el.focus(); } catch (e) {}
  if (mode === 0) {
    nativeSet(el, v); fire(el, ["input", "change"]);
  } else if (mode === 1) {
    try { el.select(); } catch (e) {}
    let ok = false;
    try { ok = document.execCommand("selectAll") && document.execCommand("insertText", false, v); } catch (e) {}
    if (!ok) { nativeSet(el, v); fire(el, ["input"]); }
    fire(el, ["change"]);
  } else {
    nativeSet(el, ""); fire(el, ["input"]);
    for (const ch of v) {
      const o = { key: ch, code: "Digit" + ch, keyCode: 48 + +ch, which: 48 + +ch, bubbles: true, cancelable: true };
      el.dispatchEvent(new KeyboardEvent("keydown", o));
      el.dispatchEvent(new KeyboardEvent("keypress", { ...o, charCode: 48 + +ch }));
      nativeSet(el, el.value + ch);
      el.dispatchEvent(new InputEvent("input", { bubbles: true, data: ch, inputType: "insertText" }));
      el.dispatchEvent(new KeyboardEvent("keyup", o));
    }
    fire(el, ["change"]);
  }
  try { el.blur(); } catch (e) { fire(el, ["blur"]); }
}

function numInput(f) {
  if (f.kind === "input") return f.el;
  if (f.input && !f.input.readOnly) return f.input;
  return null;
}

// Rəqəmi bir-bir, təsadüfi sürətlə yazır (bəzən fasilə ilə)
async function typeHuman(el, v) {
  if (!CFG.human) { typeInto(el, v, 0); return; }
  mouse(el);
  try { el.focus(); } catch (e) {}
  await pause(200, 500);
  if (el.value) {                                   // köhnə dəyər varsa əvvəl silir
    try { el.select(); } catch (e) {}
    await pause(150, 350);
    nativeSet(el, "");
    el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContentBackward" }));
    await pause(120, 300);
  }
  let acc = "";
  for (const ch of v) {
    checkStop();
    acc += ch;
    const o = { key: ch, code: "Digit" + ch, keyCode: 48 + +ch, which: 48 + +ch, bubbles: true, cancelable: true };
    el.dispatchEvent(new KeyboardEvent("keydown", o));
    el.dispatchEvent(new KeyboardEvent("keypress", { ...o, charCode: 48 + +ch }));
    nativeSet(el, acc);
    el.dispatchEvent(new InputEvent("input", { bubbles: true, data: ch, inputType: "insertText" }));
    el.dispatchEvent(new KeyboardEvent("keyup", o));
    if (CFG.slow > 0) await sleep((rnd(70, 190) + (Math.random() < 0.12 ? rnd(200, 450) : 0)) * CFG.slow);
  }
  await pause(150, 400);
  fire(el, ["change"]);
  try { el.blur(); } catch (e) { fire(el, ["blur"]); }
  if (!valueOk(el.value, v)) { await pause(100, 250); typeInto(el, v, 0); }   // sayt səhv saxlayıbsa: dərhal düzəlt
}

// Bank siyahısı çox vaxt rəqəmlər yazılandan SONRA açılır: banklardan əvvəl, açıq olan xanaları doldur
async function earlyNumbers() {
  await waitFor(() => NUMS.some(x => { const f = findField(x.key); return f && !isDisabled(f) && numInput(f); }), 3000);
  let n = 0;
  for (const x of NUMS) {
    checkStop();
    const f = findField(x.key);
    if (!f || isDisabled(f)) continue;
    const el = numInput(f), v = String(x.val());
    if (!el) continue;
    if (!valueOk(el.value, v)) { await typeHuman(el, v); await pause(350, 900); }
    n++;
  }
  return n;
}

async function fillNumbers() {
  const fields = await waitFor(() => {
    const fs = NUMS.map(n => findField(n.key));
    return fs.every(f => f && !isDisabled(f)) ? fs : null;
  }, CFG.stepTimeoutMs);
  checkStop();
  if (!fields) {
    const miss = NUMS.filter(n => !findField(n.key)).map(n => n.name).join(", ");
    throw new Error("Rəqəm xanası tapılmadı: " + (miss || "aktiv deyil"));
  }

  const mode = new Map();
  for (let i = 0; i < fields.length; i++) {           // yuxarıdan aşağı, bir-bir
    checkStop();
    const f = fields[i], v = String(NUMS[i].val()), el = numInput(f);
    if (el) {
      mode.set(el, -1);
      if (!valueOk(el.value, v)) await typeHuman(el, v);
    } else {
      const st = { byDigits: () => v };
      if (f.kind === "select") { await pause(300, 700); chooseNative(f.el, st); } else await chooseDropdown(f, st);
    }
    await pause(350, 900);
  }

  for (let round = 0; round < 8; round++) {
    if (round) await sleep(120);
    let ok = true;
    fields.forEach((f, i) => {
      const el = numInput(f), v = String(NUMS[i].val());
      if (!el || valueOk(el.value, v)) return;
      ok = false;
      const m = Math.min((mode.get(el) || 0) + 1, 2);
      mode.set(el, m);
      typeInto(el, v, m);
    });
    if (ok && round >= 1) return;
  }
  const bad = fields.map((f, i) => numInput(f) && !valueOk(numInput(f).value, String(NUMS[i].val())) ? NUMS[i].name : null).filter(Boolean);
  if (bad.length) throw new Error("Bu xanalar qəbul etmədi: " + bad.join(", "));
}

// Xanalarda hazırda nə yazılıb (ekranda görünsün deyə)
function curVals() {
  return NUMS.map(x => { const f = findField(x.key); const el = f && numInput(f); return x.name + "=" + (el ? (el.value || "boş") : "?"); }).join("  ");
}

// ---------- Əsas axın ----------
let running = null;
function fillAll(keepBase) {
  if (running) { cancelled = true; return running; }       // ikinci basış = dayandır
  cancelled = false;
  armed = false;
  chosenKey = null;
  if (keepBase !== true) baseVis = null;
  setButton(true);
  running = (async () => {
    const t0 = performance.now();
    const ms = () => Math.round(performance.now() - t0) + "ms";
    const log = [];
    const status = (line = "") => toast(log.join("\n") + (line ? "\n" + line : ""), true);
    try {
      // 1. Növ
      status("⏳ Kreditin növü gözlənilir...");
      const t = await waitType();
      let ty = null;
      for (let k = 0; k < 5 && !typeIsSet(t); k++) {
        checkStop();
        snapshot();                                   // bank siyahısının "yeni" görünməsini tutmaq üçün
        try { ty = await selectType(t, k > 0); } catch (e) { if (e.message === STOP) throw e; }
        await waitFor(() => typeIsSet(t), 400);
      }
      if (!typeIsSet(t)) throw new Error("'" + CFG.creditType + "' seçilə bilmədi (Alt+D ilə yoxla)");
      if (!baseVis) snapshot();
      log.push("✓ Növ: " + ((ty && ty.text) || CFG.creditType) + "   " + clock());

      await pause(600, 1400);                         // növü seçib bir az "baxır"
      status("⏳ Rəqəmlər yazılır...");
      const qn = await earlyNumbers();
      if (qn) log.push("✓ Rəqəmlər yazıldı (" + qn + "/3)   " + clock());

      // 2-3. Bank (siyahıdan təsadüfi) + Filial
      status("⏳ Banklar gözlənilir...");
      let r = await waitBanks(status);
      const tb = performance.now();
      let b = findTarget(r.list) || r.list.find(x => !x.disabled) || null;
      if (!b) throw new Error("Bank siyahıda tapılmadı / aktiv deyil. Siyahı:\n   " + r.list.slice(0, 30).map(x => x.text).join("\n   "));
      let br = null;
      for (let attempt = 1; attempt <= 4 && !br; attempt++) {
        checkStop();
        const nf = findField("branch");
        const before = nf && nf.kind === "select" ? sig(nf.el) : null;
        if (!(await selectBank(r, b))) { log.push("✗ Bank seçilmədi, yenidən..."); r = readBanks() || r; b = findTarget(r.list) || b; continue; }
        log.push((attempt === 1 ? "✓ Bank: " : "↻ Bank yenidən: ") + b.text + "   " + clock() + (attempt === 1 ? "  (+" + Math.round(performance.now() - tb) + "ms)" : ""));
        status("⏳ Filial gözlənilir...");
        br = await selectBranch(before);
        if (!br) { log.push("✗ Filial " + Math.round(CFG.branchWaitMs / 1000) + " s-də gəlmədi"); r = readBanks() || r; b = findTarget(r.list) || b; }
      }
      if (!br) throw new Error("Filiallar gəlmədi");
      log.push("✓ Filial: " + br.text + "   " + clock());
      await pause(500, 1200);

      // 4. Rəqəmlər birdəfəyə
      status("⏳ Rəqəmlər yoxlanır...");
      await fillNumbers();
      log.push("✓ Rəqəmlər yoxlandı: " + NUMS.map(x => x.val()).join(" / ") + "   " + clock());

      if (CFG.clickCalculate) {
        const btn = qsa("button, a, input[type=button], input[type=submit], [role=button]").find(b => visible(b) && !isMine(b) && norm(b.textContent || b.value) === "hesabla");
        if (btn) { mouse(btn); log.push("✓ Hesabla"); }
      }
      toast(log.join("\n") + "\n✅ Hazırdır (" + ms() + ")");
    } catch (e) {
      toast(log.join("\n") + "\n" + (e.message === STOP ? "■ Dayandırıldı" : "⚠️ " + e.message));
    }
    console.log("[Avto-doldur]\n" + log.join("\n"));
  })().finally(() => { running = null; cancelled = false; setButton(false); });
  return running;
}

// ---------- Ekran ----------
function toast(msg, sticky) {
  if (CFG.quiet && !/⚠️|🔎/.test(msg)) {              // səssiz rejim: yalnız xəta və Alt+D
    const old = document.getElementById("__autofill_toast"); if (old) old.remove();
    return;
  }
  let d = document.getElementById("__autofill_toast");
  if (!d) {
    d = document.createElement("div"); d.id = "__autofill_toast";
    Object.assign(d.style, { position: "fixed", right: "16px", top: "16px", zIndex: 2147483647, background: "rgba(20,20,20,.92)", color: "#fff",
      padding: "8px 12px", borderRadius: "8px", font: "12px monospace", whiteSpace: "pre", maxWidth: "520px", overflow: "hidden", pointerEvents: "none" });
    document.body.appendChild(d);
  }
  d.textContent = msg; clearTimeout(d._t);
  if (!sticky) d._t = setTimeout(() => d.remove(), 30000);
}

function setButton(on) {
  const b = document.getElementById("__autofill_btn");
  if (!b) return;
  b.textContent = on ? "■ Dayandır (Alt+F)" : "⚡ Doldur (Alt+F)";
  b.style.background = on ? "#c0392b" : "#2a9d8f";
}

function addButton() {
  if (CFG.quiet || document.getElementById("__autofill_btn")) return;
  const b = document.createElement("button");
  b.id = "__autofill_btn";
  b.type = "button";
  Object.assign(b.style, {
    position: "fixed", zIndex: 2147483647, padding: "5px 12px", color: "#fff", border: "none", whiteSpace: "nowrap",
    borderRadius: "6px", font: "600 13px sans-serif", cursor: "pointer", boxShadow: "0 2px 6px rgba(0,0,0,.3)"
  });
  b.addEventListener("mousedown", e => e.stopPropagation(), true);
  b.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); fillAll(); });
  document.body.appendChild(b);
  setButton(!!running);
  placeButton();
}

// Düymə "Kreditin növü" yazısının düz sağında durur (səhifə sürüşəndə də arxasınca gedir)
let anchorLabel = null;
function placeButton() {
  const b = document.getElementById("__autofill_btn");
  if (!b) return;
  if (!anchorLabel || !anchorLabel.isConnected || !visible(anchorLabel)) anchorLabel = findLabels(LABELS.type)[0] || null;
  let r = null;
  if (anchorLabel) { try { const rg = document.createRange(); rg.selectNodeContents(anchorLabel); r = rg.getBoundingClientRect(); } catch (e) { r = anchorLabel.getBoundingClientRect(); } }
  if (r && r.width && r.top > 40 && r.bottom < innerHeight - 10) {
    b.style.top = Math.round(r.top + r.height / 2 - b.offsetHeight / 2) + "px";
    b.style.left = Math.round(r.right + 14) + "px";
    b.style.bottom = "auto";
  } else {                                     // yazı ekranda deyilsə: aşağıda, ortada
    b.style.top = "auto";
    b.style.bottom = "20px";
    b.style.left = Math.round((innerWidth - b.offsetWidth) / 2) + "px";
  }
}
setInterval(placeButton, 150);
addEventListener("scroll", placeButton, true);
addEventListener("resize", placeButton);

// Alt+D: xanaları necə tapdığını göstər (inspect lazım olmadan)
const KEY_NAMES = { type: "Növ", bank: "Bank", branch: "Filial", amount: "Məbləğ", term: "Müddət", down: "İlkin" };
function diagnose() {
  const lines = [];
  for (const k of Object.keys(LABELS)) {
    for (const x in fieldCache) delete fieldCache[x];
    const labs = findLabels(LABELS[k]);
    const f = findField(k);
    if (!f) { lines.push(KEY_NAMES[k].padEnd(7) + "✗ tapılmadı" + (labs.length ? " (yazı var, xana yox)" : " (yazı yox)")); continue; }
    const el = f.el;
    const desc = el.tagName.toLowerCase() + (el.getAttribute("role") ? "[" + el.getAttribute("role") + "]" : "") +
      (cls(el) ? "." + cls(el).trim().split(/\s+/).slice(0, 2).join(".") : "");
    let extra = "";
    if (f.kind === "select") extra = "  " + realOpts(el).length + " seçim" +
      (k === "bank" && realOpts(el).length ? (realOpts(el).some(o => isTargetBank(o.text)) ? "  siyahıdakı bank: var ✓" : "  siyahıdakı bank: YOXDUR") : "");
    else if (f.kind === "input") extra = "  dəyər: " + (el.value || "boş");
    else extra = "  görünən: " + (displayText(f).slice(0, 25) || "boş");
    lines.push(KEY_NAMES[k].padEnd(7) + f.kind.padEnd(9) + desc.slice(0, 45) + extra + (isDisabled(f) ? "  (aktiv deyil)" : ""));
    const old = el.style.outline; el.style.outline = "3px solid #ff9800";
    setTimeout(() => { el.style.outline = old; }, 6000);
  }
  toast("🔎 Yoxlama (Alt+D)\n" + lines.join("\n"));
}

document.addEventListener("keydown", e => {
  if (e.altKey && e.code === "KeyF") { e.preventDefault(); fillAll(); }
  if (e.altKey && e.code === "KeyD") { e.preventDefault(); diagnose(); }
}, true);

// ---------- Adi seçiləndə avtomatik başla ----------
let armed = true, formSeen = false;
function currentType() {
  const f = findField("type");
  if (f && f.kind !== "radio") return { f };
  const choice = findChoice("type", CFG.creditType);
  return choice ? { f, choice } : (f ? { f } : null);
}
function watchType() {
  if (running || !formSeen || !CFG.autoOnAdi) return;
  const t = currentType();
  if (!t) return;
  let set = false;
  try { set = typeIsSet(t); } catch (e) {}
  if (!set) { armed = true; return; }                    // Adi deyil: növbəti dəfə Adi olanda işə düşəcək
  if (!armed) return;
  armed = false;
  toast("⚡ Adi seçildi → doldurulur...", true);
  fillAll(true);
}
setInterval(watchType, 100);
["change", "click", "keyup"].forEach(ev => document.addEventListener(ev, e => { if (!isMine(e.target)) setTimeout(watchType, 0); }, true));

// İstifadəçi Növ xanasına toxunanda ekranın "əvvəlki halını" yadda saxla (bank siyahısının yeni açılmasını tutmaq üçün)
document.addEventListener("pointerdown", e => {
  if (running || isMine(e.target)) return;
  const f = findField("type");
  if (f && (f.el.contains(e.target) || e.target === f.el)) snapshot();
}, true);
setInterval(() => { if (!running && armed && formSeen) snapshot(); }, 2000);

function hasForm() { return findLabels(LABELS.type).length > 0 && (findLabels(LABELS.amount).length > 0 || findLabels(LABELS.bank).length > 0); }

(async function init() {
  let seen = false, auto = false;
  const t0 = performance.now();
  for (;;) {
    if (!running) {
      const ok = document.body && hasForm();
      if (ok && !seen) { seen = formSeen = true; snapshot(); addButton(); if (CFG.autoRunOnLoad && !auto) { auto = true; fillAll(); } }
      if (!ok && seen) { seen = formSeen = false; const b = document.getElementById("__autofill_btn"); b && b.remove(); }
    }
    await sleep(performance.now() - t0 < 30000 ? 250 : 1500);
  }
})();
