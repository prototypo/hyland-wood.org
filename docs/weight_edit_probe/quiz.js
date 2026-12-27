"use strict";
// Blind labelling quiz. Loads sheets/<token>.json, keeps labels in localStorage, exports a CSV.
(async function () {
  const $ = (id) => document.getElementById(id);
  const token = new URLSearchParams(location.search).get("s") || "";
  if (!/^[0-9a-f]{12}$/.test(token)) { $("status").textContent = "This link is not complete. Please use the full link from your invitation."; return; }
  let sheet;
  try {
    const r = await fetch("sheets/" + token + ".json", { cache: "no-store" });
    if (!r.ok) throw new Error(r.status);
    sheet = await r.json();
  } catch (e) { $("status").textContent = "This sheet could not be loaded. It may have been withdrawn; please contact the organiser."; return; }

  const items = sheet.items, KEY = "label:" + token;
  const saved = JSON.parse(localStorage.getItem(KEY) || "{}");      // row -> {type, acc, notes, at}
  let i = Math.max(0, items.findIndex((it) => !(saved[it.row] && saved[it.row].type)));
  if (i < 0 || i >= items.length) i = 0;

  const radios = (name) => [...document.querySelectorAll('input[name="' + name + '"]')];
  const pick = (name) => (radios(name).find((x) => x.checked) || {}).value || "";
  const done = () => items.filter((it) => saved[it.row] && saved[it.row].type && (saved[it.row].type !== "answers" || saved[it.row].acc)).length;

  function store() {
    const it = items[i], type = pick("type"), acc = type === "answers" ? pick("acc") : "";
    if (type || $("notes").value) saved[it.row] = { type, acc, notes: $("notes").value, at: new Date().toISOString() };
    localStorage.setItem(KEY, JSON.stringify(saved));
  }
  function show() {
    const it = items[i], s = saved[it.row] || {};
    $("q").textContent = it.question;
    const wikiOk = /^https:\/\/en\.wikipedia\.org\/wiki\//.test(it.wiki || "");   // only ever link to Wikipedia
    $("wiki").parentElement.hidden = !wikiOk;
    if (wikiOk) $("wiki").href = it.wiki;
    $("a").textContent = it.answer;                                   // plain text only: answers are never parsed as HTML
    radios("type").forEach((x) => (x.checked = x.value === s.type));
    radios("acc").forEach((x) => (x.checked = x.value === s.acc));
    $("acc").disabled = $("acc").hidden = s.type !== "answers";
    $("notes").value = s.notes || "";
    $("pos").textContent = "Answer " + (i + 1) + " of " + items.length;
    const n = done();
    $("prog").max = items.length; $("prog").value = n;
    $("left").textContent = n === items.length ? "All answers labelled. Please download and send the file." : (items.length - n) + " still to label";
    $("left").className = n === items.length ? "done" : "";
    $("prev").disabled = i === 0; $("next").disabled = i === items.length - 1;
    $("q").focus?.();
  }
  radios("type").forEach((x) => x.addEventListener("change", () => { $("acc").disabled = $("acc").hidden = pick("type") !== "answers"; store(); show(); }));
  radios("acc").forEach((x) => x.addEventListener("change", () => { store(); show(); }));
  $("notes").addEventListener("input", store);
  $("prev").onclick = () => { store(); i = Math.max(0, i - 1); show(); };
  $("next").onclick = () => { store(); i = Math.min(items.length - 1, i + 1); show(); };
  $("skip").onclick = () => {
    store();
    const j = items.findIndex((it, k) => k > i && !(saved[it.row] && saved[it.row].type));
    const k = j >= 0 ? j : items.findIndex((it) => !(saved[it.row] && saved[it.row].type));
    if (k >= 0) { i = k; show(); }
  };
  $("dl").onclick = () => {
    store();
    const q = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
    const lines = [["sheet", "row", "item_id", "response_type", "accuracy", "notes", "labelled_at"].join(",")];
    for (const it of items) {
      const s = saved[it.row] || {};
      lines.push([sheet.sheet, it.row, it.item_id, s.type, s.acc, s.notes, s.at].map(q).join(","));
    }
    const url = URL.createObjectURL(new Blob([lines.join("\r\n") + "\r\n"], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "labels_" + sheet.sheet + "_" + token + ".csv" });
    document.body.append(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  };
  $("status").textContent = "Sheet loaded: " + items.length + " answers.";
  $("help").open = done() === 0;
  $("quiz").hidden = false;
  show();
})();
