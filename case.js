"use strict";
(async () => {
  const id = window.CASE_ID || new URLSearchParams(location.search).get("id");
  let x; try { x = (await get("incidents")).find((i) => i.id === id); } catch {}
  if (!x) { $("#head").textContent = "This incident was not found"; $("#lede").textContent = "Go back to the casebook and pick one from the list."; return; }
  document.title = x.org + ", " + nice(x.date);
  $("#head").textContent = x.org; $("#lede").textContent = nice(x.date) + ", " + x.country + ". " + SECTORS[x.sector] + ".";
  const c = x.case, b = $("#body"), ul = (a) => el("ul", {}, ...a.map((t) => el("li", { text: t })));
  const add = (h, ...k) => b.append(el("h2", { text: h }), ...k);
  if (c) {
    add("What happened", el("p", { text: c.what }));
    add("Type and method", el("p", { text: `${TYPES[x.type]}. Way in: ${ENTRY[x.entry].toLowerCase()}.` }));
    if (c.how) add("How it was done, as reported", ul(c.how));
    if (c.impact) add("Impact", ul(c.impact));
    if (c.timeline) add("Timeline", el("dl", {}, ...c.timeline.flatMap(([d, t]) => [el("dt", { text: d }), el("dd", { text: t })])));
    if (c.unknown) add("Still unknown", ul(c.unknown));
    if (c.defence) add("What could have stopped it", ul(c.defence), el("p", { class: "note", text: "Our reading, based on CERT-In advice and published reports. It is not a finding by the police or the organisation." }));
    b.append(el("p", { class: "note", text: "Based on public reports up to " + nice(c.asOf) + ". The investigation may change these facts." }));
  } else { add("What is known", el("p", { text: x.summary })); b.append(el("p", { class: "note", text: "A detailed explanation has not been written yet." })); }
  if (strength(x)) b.append(el("p", { class: "note", text: strength(x) + ". Treat this entry with care." }));
  add("Sources", el("ul", {}, ...x.sources.map((s) => el("li", {}, link(s.name, s.url)))), el("p", {}, link("Report an error in this entry", ISSUE + encodeURIComponent("Correction: " + x.org))));
})();
