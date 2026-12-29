"use strict";
(async () => {
  let inc, auto, models, news, meta, trend, patterns, gaps, apac;
  try { [inc, auto, models, news, meta, trend, patterns, gaps, apac] = await Promise.all(["incidents", "auto", "models", "news", "meta", "trend", "patterns", "gaps", "apac"].map(get)); }
  catch { $("#head").textContent = "The incident data did not load"; $("#lede").textContent = "Reload the page. If you opened this file from your computer, view it through a web server instead."; return; }

  const all = [...inc, ...auto].sort((a, b) => (b.date + "-00").slice(0, 10).localeCompare((a.date + "-00").slice(0, 10)));
  const mo = (x) => x.date.slice(0, 7), india = (x) => x.region === "india", asia = (x) => x.region === "apac";
  const next = (m) => { let [y, n] = m.split("-").map(Number); if (++n > 12) { n = 1; y++; } return y + "-" + String(n).padStart(2, "0"); };
  const months = []; const last = [...all, ...models].map(mo).sort().pop();
  for (let m = [...all].map(mo).sort()[0]; m <= last; m = next(m)) months.push(m);

  // Answer at the top, worked out from the data.
  const T = (k, y, a, b) => { let s = 0; for (let i = a; i <= b; i++) s += trend[k].months[y + "-" + String(i).padStart(2, "0")]; return s; };
  const pct = (k, a, b) => Math.round((T(k, 2026, a, b) / T(k, 2025, a, b) - 1) * 100);
  const nm = (a, b) => models.filter((m) => m.date.startsWith("2026") && +m.date.slice(5, 7) >= a && +m.date.slice(5, 7) <= b).length;
  const aiInc = inc.filter((x) => x.ai);
  const fmt = (n) => n.toLocaleString("en-IN");
  const B = trend.banks.months, early = Math.round(["01", "02", "03", "04", "05", "06", "07", "08", "09"].reduce((s, m) => s + B["2026-" + m], 0) / 9);
  $("#lede").textContent = `Reported attacks on banks and financial firms are rising fast: about ${early} a month until September 2026, then ${B["2026-10"]}, ${B["2026-11"]} and ${B["2026-12"]} so far in December. The rise followed the year's busiest month for AI launches, but timing alone does not prove the cause. AI use has been reported or suspected in ${aiInc.length} of the ${inc.length} incidents listed here.`;
  $("#scan").textContent = meta.lastScan ? "News last scanned " + new Date(meta.lastScan).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "The first daily news scan has not run yet";
  const find = (h, p) => el("li", {}, el("strong", { text: h }), " " + p);
  const sign = (n) => (n < 0 ? "down " : "up ") + Math.abs(n) + "%";
  $("#findings").append(
    find("Attacks on banks took off in October.", `Worldwide reports went from about ${early} a month to ${B["2026-12"]} so far in December. Part of this may be banks disclosing more.`),
    find("It came right after a rush of AI launches.", `September had ${nm(9, 9)}, the most of any month. But April had ${nm(4, 4)} and no rise followed, so launches alone do not explain it.`),
    find("Ransomware tells two stories.", `Victims claimed by attackers were ${sign(pct("claimed", 7, 11))} on 2025 in July to November. Attacks confirmed by victims were ${sign(pct("confirmed", 1, 11))} over January to November, though confirmation often comes months later.`));
  for (const g of gaps) $("#gaps").append(el("tr", {}, el("th", { scope: "row", text: g.model }), el("td", { text: nice(g.launched) }), el("td", { text: nice(g.reported) }), el("td", { class: "num", text: Math.round((Date.parse(g.reported) - Date.parse(g.launched)) / 864e5) + " days" })));
  for (const x of [...aiInc].sort((p, q) => q.date.localeCompare(p.date))) $("#ailist").append(el("li", {}, el("span", { class: "when", text: nice(x.date) }), el("h3", { text: x.org }), el("p", { text: `AI used: ${x.ai.tools}.` }), el("p", { text: `What it did: ${x.ai.role}.` }), el("div", { class: "src" }, `According to ${x.ai.by}. `, ...x.sources.slice(0, 3).map((o) => link(o.name, o.url)))));

  // Chart
  let range = 12, sel = null;
  const order = { finance: 0, government: 1, infrastructure: 2 };
  const lanes = [["AI model launches", models, "AI model launches"], ["Attacks in this register: India", all.filter(india), "incidents in India"], ["Attacks in this register: rest of Asia-Pacific", all.filter(asia), "incidents in the rest of Asia-Pacific"], ["Attacks in this register: rest of the world", all.filter((x) => !india(x) && !asia(x)), "incidents elsewhere"]];
  const tip = $("#tip");
  const place = (e) => { tip.style.left = Math.min(e.clientX + 12, innerWidth - tip.offsetWidth - 8) + "px"; tip.style.top = Math.max(e.clientY - tip.offsetHeight - 12, 8) + "px"; };
  const prev = (m) => +m.slice(0, 4) - 1 + m.slice(4);
  const pick = (m) => { sel = sel === m ? null : m; draw(); list(); if (sel) $("#incidents").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  // A line lane: this year against the same month a year earlier. Hollow point = month not complete.
  function lineLane(k, title, ms) {
    const d = trend[k].months, H = innerWidth < 700 ? 104 : 140, top = 20, W = $("#chart").clientWidth, cw = W / ms.length;
    const mx = Math.max(...ms.flatMap((m) => [d[m] || 0, d[prev(m)] || 0])), y = (v) => H - 4 - (v / mx) * (H - top - 4), x = (i) => (i + 0.5) * cw;
    const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"); s.setAttribute("aria-hidden", "true"); s.setAttribute("width", W); s.setAttribute("height", H);
    const add = (t, at, txt) => { const e = document.createElementNS(NS, t); for (const q in at) e.setAttribute(q, at[q]); if (txt) e.textContent = txt; s.append(e); };
    const line = (f, c) => { const p = ms.map((m, i) => (d[f(m)] == null ? null : x(i) + "," + y(d[f(m)]))).filter(Boolean); add("polyline", { points: p.join(" "), class: c }); };
    line(prev, "l0"); line((m) => m, "l1");
    const seen = ms.filter((m) => d[m] != null), hi = seen.reduce((p, q) => (d[q] > d[p] ? q : p), seen[0]);
    ms.forEach((m, i) => { if (d[m] == null) return; const part = trend[k].partial.includes(m); add("circle", { cx: x(i), cy: y(d[m]), r: 4, class: part ? "p part" : "p" });
      if (m === hi || m === seen[0]) add("text", { x: Math.min(Math.max(x(i), 18), W - 18), y: y(d[m]) - 9, "text-anchor": "middle" }, fmt(d[m])); });
    const cols = el("div", { class: "cols" });
    for (const m of ms) { const t = d[m] == null ? "no figure yet" : `${fmt(d[m])}${trend[k].partial.includes(m) ? " so far" : ""}` + (d[prev(m)] != null ? `, ${fmt(d[prev(m)])} a year earlier` : ""); const b = el("button", { type: "button", class: "col" + (sel === m ? " on" : ""), "aria-label": `${monthName(m)}: ${t}`, style: `height:${H}px` }); b.dataset.t = `${monthName(m)}: ${t}`; b.onclick = () => pick(m); cols.append(b); }
    return el("div", { class: "lane" }, el("h3", { text: title }), el("div", { class: "plot" }, cols, s));
  }
  function draw() {
    const ms = range ? months.slice(-range) : months, c = $("#chart"); c.replaceChildren(); c.style.setProperty("--n", ms.length);
    for (const [name, rows, noun] of lanes) {
      const cols = el("div", { class: "cols" });
      for (const m of ms) {
        const xs = rows.filter((x) => mo(x) === m).sort((a, b) => (!!a.auto && !!a.sector) - (!!b.auto && !!b.sector) || order[a.sector] - order[b.sector]);
        const b = el("button", { class: "col" + (sel === m ? " on" : ""), type: "button", "aria-pressed": String(sel === m), "aria-label": `${monthName(m)}: ${xs.length} ${noun}` });
        if (xs.length) b.append(el("span", { class: "n", text: xs.length }));
        const st = el("span", { class: "stack" });
        for (const x of xs) { const q = el("span", { class: "b " + (x.sector ? (x.auto ? "auto" : x.sector) : "model") + (x.ai ? " ai" : "") }); q.dataset.t = (x.org || x.name) + ", " + nice(x.date); st.append(q); }
        b.append(st); b.onclick = () => pick(m);
        cols.append(b);
      }
      c.append(el("div", { class: "lane" }, el("h3", { text: name }), cols));
      if (rows === models) c.append(lineLane("banks", "Attacks reported by banks and financial firms, worldwide", ms), lineLane("claimed", "Ransomware victims claimed by attackers", ms), lineLane("confirmed", "Ransomware attacks confirmed by victims", ms));
    }
    const ax = el("div", { class: "cols months", "aria-hidden": "true" });
    ms.forEach((m, i) => { const s = el("span", { text: MON[+m.slice(5) - 1] }); if (!i || m.endsWith("-01")) s.append(el("b", { text: m.slice(0, 4) })); ax.append(s); });
    c.append(ax);
    $("#table").replaceChildren(...ms.map((m) => el("tr", {}, el("th", { scope: "row", text: monthName(m) }), ...[models.filter((x) => mo(x) === m).length, ...["banks", "claimed", "confirmed"].map((k) => (trend[k].months[m] == null ? "" : fmt(trend[k].months[m]))), ...lanes.slice(1).map(([, r]) => r.filter((x) => mo(x) === m).length)].map((v) => el("td", { class: "num", text: v })))));
  }
  $("#chart").addEventListener("pointermove", (e) => { const t = e.pointerType === "mouse" && e.target.dataset.t; tip.hidden = !t; if (t) { tip.textContent = t; place(e); } });
  $("#chart").addEventListener("pointerleave", () => (tip.hidden = true));
  if (months.length > 12) { const r = $("#range"); r.hidden = false; r.onclick = () => { range = range ? 0 : 12; r.textContent = range ? "Show all months" : "Show last 12 months"; draw(); }; }
  $("#autokey").hidden = !auto.length;

  let rw = innerWidth; addEventListener("resize", () => { if (innerWidth !== rw) { rw = innerWidth; draw(); } });

  // Asia-Pacific: total per month as columns, then country by month as a shaded table
  {
    const n = 12, tot = Array.from({ length: n }, (_, i) => apac.countries.reduce((s, c) => s + c.months[i], 0)), mx = Math.max(...tot), big = Math.max(...apac.countries.flatMap((c) => c.months));
    const ms = tot.map((_, i) => apac.start.slice(0, 5) + String(i + 1).padStart(2, "0"));
    $("#apacbars").style.setProperty("--n", n);
    $("#apacbars").append(el("div", { class: "cols" }, ...tot.map((v, i) => el("div", { class: "vb" }, el("span", { class: "n", text: fmt(v) }), el("i", { class: ms[i] === apac.partial ? "part" : null, style: `height:${(v / mx) * 130}px` })))),
      el("div", { class: "cols months" }, ...ms.map((m) => el("span", { text: MON[+m.slice(5) - 1] }))));
    const head = el("tr", {}, el("th", { text: "Country" }), ...ms.map((m) => el("th", { scope: "col", "aria-label": monthName(m), text: MON[+m.slice(5) - 1][0] })));
    $("#heat").append(el("thead", {}, head), el("tbody", {}, el("tr", { class: "lr" }, el("th", { scope: "row", text: "AI launches" }), ...ms.map((m) => el("td", { text: models.filter((x) => mo(x) === m).length }))),
      ...apac.countries.map((c) => el("tr", {}, el("th", { scope: "row", text: c.name }), ...c.months.map((v) => { const p = Math.round(Math.sqrt(v / big) * 100); return el("td", { class: p > 80 ? "hi" : null, style: `--p:${p}%`, text: v }); })))));
    $("#apacsee").onclick = () => { reset(); $("#place").value = "apac"; draw(); list(); $("#incidents").scrollIntoView(); };
    const q3 = tot.slice(0, 9).reduce((s, v) => s + v) / 9;
    $("#apacsay").textContent = `The twelve countries averaged ${Math.round(q3)} publicly known attacks a month from January to September, then ${fmt(tot[9])}, ${fmt(tot[10])} and ${fmt(tot[11])} so far in December. Japan accounts for ${Math.round((apac.countries[0].months[11] / tot[11]) * 100)}% of December.`;
  }

  // Types and methods
  const bars = (id, key, names) => {
    const n = (k, f) => all.filter((x) => (x[key] || "unknown") === k && f(x)).length, ks = Object.keys(names).sort((p, q) => /disclosed/.test(names[p]) - /disclosed/.test(names[q]) || n(q, () => 1) - n(p, () => 1)), mx = Math.max(...ks.map((k) => n(k, () => 1)));
    $(id).replaceChildren(...ks.map((k) => { const v = n(k, () => 1), b = el("button", { type: "button", class: "link", text: names[k], "aria-label": `${names[k]}: show ${v} incidents` });
      b.onclick = () => { reset(); $("#" + key).value = k; draw(); list(); $("#incidents").scrollIntoView(); };
      return el("tr", { class: /disclosed/.test(names[k]) ? "none" : null }, el("th", { scope: "row" }, b, el("span", { class: "bar", style: `width:${(v / mx) * 100}%` })), el("td", { class: "num", text: v }), el("td", { class: "num", text: n(k, india) }), el("td", { class: "num", text: n(k, asia) })); }));
  };
  const byOrg = Object.fromEntries(inc.map((x) => [x.org, x]));
  $("#patterns").append(...patterns.map((p, i) => el("details", { open: i === 0 }, el("summary", { text: p.title }), el("ol", {}, ...p.steps.map((t) => el("li", { text: t }))), el("p", {}, el("strong", { text: "Why it worked: " }), p.weak),
    el("p", {}, el("strong", { text: "Seen in: " }), p.cases.map((c) => c + (byOrg[c] ? ` (${nice(byOrg[c].date)})` : "")).join(", ") + "."), p.sources && el("p", { class: "src" }, ...p.sources.map((s) => link(s.name, s.url))))));

  // List
  let limit = 12;
  for (const [id, o] of [["sector", SECTORS], ["type", TYPES], ["entry", ENTRY]]) for (const [k, v] of Object.entries(o)) $("#" + id).append(el("option", { value: k, text: v }));
  const F = ["place", "sector", "type", "entry", "status", "q"];
  const reset = () => { sel = null; limit = 12; for (const id of F) $("#" + id).value = ""; };
  const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  function list() {
    const p = $("#place").value, s = $("#sector").value, st = $("#status").value, ty = $("#type").value, en = $("#entry").value, q = plain($("#q").value.trim());
    const xs = all.filter((x) => (!sel || mo(x) === sel) && (!p || x.region === p) && (!s || x.sector === s) && (!st || (st === "ai" ? x.ai : x.status === st)) && (!ty || x.type === ty) && (!en || x.entry === en) &&
      (!q || plain([x.org, x.country, x.summary, ...(x.aliases || [])].join(" ")).includes(q)));
    $("#count").textContent = `${xs.length} ${xs.length === 1 ? "incident" : "incidents"}${sel ? " in " + monthName(sel) : ""}`;
    $("#clear").hidden = !(sel || p || s || st || ty || en || q);
    const ml = sel ? models.filter((m) => mo(m) === sel) : [];
    $("#launches").textContent = ml.length ? "AI models launched that month: " + ml.map((m) => `${m.name} (${+m.date.slice(8)} ${MON[+m.date.slice(5, 7) - 1]})`).join(", ") + "." : "";
    $("#list").replaceChildren(...xs.slice(0, limit).map((x) => el("li", {},
      el("span", { class: "when", text: nice(x.date) }), el("h3", { text: x.org }),
      el("div", { class: "meta" }, el("span", {}, el("i", { class: "b " + x.sector }), SECTORS[x.sector]), el("span", { text: x.country }), STATUS[x.status] && el("span", { text: STATUS[x.status] }), x.ai && el("span", { text: "AI use reported" })),
      el("p", {}, x.summary, x.loss && el("span", { class: "loss", text: " Reported loss: " + x.loss + "." }), x.case && " ", x.case && el("a", { class: "read", href: "incident.html?id=" + encodeURIComponent(x.id), text: "How it happened" })),
      el("div", { class: "meta" }, el("span", { text: "Type: " + TYPES[x.type || "undisclosed"].toLowerCase() }), el("span", { text: "Way in: " + ENTRY[x.entry || "unknown"].toLowerCase() })),
      el("div", { class: "src" }, ...x.sources.map((o) => link(o.name, o.url))))));
    if (!xs.length) $("#list").append(el("li", { text: "No incidents match. Clear the filters to see all of them." }));
    $("#more").hidden = xs.length <= limit; $("#more").textContent = `Show ${Math.min(20, xs.length - limit)} more`;
  }
  for (const id of F) $("#" + id).addEventListener("input", () => { limit = 12; list(); });
  $("#more").onclick = () => { limit += 20; list(); };
  $("#clear").onclick = () => { reset(); draw(); list(); };

  // News
  let nl = 10;
  const wire = () => { $("#news").replaceChildren(...news.slice(0, nl).map((n) => el("li", {}, link(n.title, n.url), el("div", { class: "when", text: n.publisher + ", " + nice(n.date) })))); $("#morenews").hidden = news.length <= nl; };
  $("#morenews").onclick = () => { nl += 20; wire(); };
  draw(); bars("#types", "type", TYPES); bars("#entries", "entry", ENTRY); list(); wire();
})();
