"use strict";
(async () => {
  let inc, models, news, meta, trend, patterns, gaps, apac, chain, safety, acts;
  try { [inc, models, news, meta, trend, patterns, gaps, apac, chain, safety, acts] = await Promise.all(["incidents", "models", "news", "meta", "trend", "patterns", "gaps", "apac", "chain", "safety", "response"].map(get)); }
  catch { $("#head").textContent = "The incident data did not load"; $("#lede").textContent = "Reload the page. If you opened this file from your computer, view it through a web server instead."; return; }

  const all = [...inc].sort((a, b) => (b.date + "-00").slice(0, 10).localeCompare((a.date + "-00").slice(0, 10)));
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
  const V = (k, m) => trend[k].months["2026-" + String(m).padStart(2, "0")];
  const N = trend.india.months, n9 = T("india", 2026, 1, 9), q4 = V("india", 10) + V("india", 11) + V("india", 12);
  const early = Math.round(T("banks", 2026, 1, 9) / 9);
  const inIndia = inc.filter(india), crore = inIndia.filter((x) => x.crore).sort((a, b) => b.crore - a.crore);
  // Correlation of a monthly AI measure with attacks one month later (January to November, so ten pairs).
  const corr = (x, y) => { const n = x.length, mx = x.reduce((p, q) => p + q) / n, my = y.reduce((p, q) => p + q) / n; let a = 0, b = 0, c = 0; x.forEach((v, i) => { a += (v - mx) * (y[i] - my); b += (v - mx) ** 2; c += (y[i] - my) ** 2; }); return a / Math.sqrt(b * c); };
  const upto = (f, a, b) => Array.from({ length: b - a + 1 }, (_, i) => f(a + i));
  const apacMonth = (m) => apac.countries.reduce((s, c) => s + c.months[m - 1], 0);
  const target = { "Attacks in India": (m) => V("india", m), "Attacks in Asia-Pacific": apacMonth, "Attacks on banks worldwide": (m) => V("banks", m) };
  const pace = { launches: (m) => nm(m, m), cap: (m) => V("cap", m), time: (m) => m };
  const score = (p, t, lag = 1) => corr(upto(pace[p], 1, 11 - lag), upto(target[t], 1 + lag, 11));
  const asOf = nice(trend.asOf);
  $("#lede").textContent = `Publicly known attacks in India averaged ${Math.round(n9 / 9)} a month until September 2026, then ${q4} were recorded from October to ${nice(apac.asOf)}. The rise lines up with AI models becoming more capable, but almost as well with time simply passing. So AI may be part of the cause. This page cannot prove it.`;
  $("#scan").textContent = (meta.lastScan ? "Headlines scanned " + new Date(meta.lastScan).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) + " IST. " : "") + `Monthly figures as of ${asOf}.` +
    ((Date.now() - Date.parse(trend.asOf)) / 864e5 > 45 ? " They are overdue for an update." : "");
  const find = (h, p) => el("li", {}, el("strong", { text: h }), " " + p);
  const sign = (n) => (n < 0 ? "down " : "up ") + Math.abs(n) + "%";
  $("#findings").append(
    find("The number of launches is a poor guide.", `Against attacks in India it scores ${Math.abs(score("launches", "Attacks in India", 0)).toFixed(1)} in the same month and ${score("launches", "Attacks in India").toFixed(2)} a month later, where 1 is a perfect match. April had ${nm(4, 4)} launches and no rise followed.`),
    find("Capability is a much closer guide.", `The longest task AI can finish on its own went from about 6 hours in January to about 40 in September. Attacks in India a month later follow that at ${score("cap", "Attacks in India").toFixed(2)}.`),
    find("But time alone scores almost as well.", `Simply counting the months gives ${score("time", "Attacks in India").toFixed(2)}. Anything that grew through 2026 would look linked to attacks, including better reporting. With only ten pairs of months, this cannot settle the question.`),
    find("India's official count does not show a rise yet.", "CERT-In handled 10.75 lakh incidents in January to June 2026, against 29.44 lakh in all of 2025. It has not published figures for the months when the jump happened."));
  for (const t of Object.keys(target)) $("#corr").append(el("tr", {}, el("th", { scope: "row", text: t }), ...["launches", "cap", "time"].map((p) => el("td", { class: "num" + (p === "cap" ? " strong" : ""), text: score(p, t).toFixed(2) }))));
  // India beside everyone else
  const home = apac.countries.find((c) => c.name === "India"), restM = (m) => apacMonth(m) - home.months[m - 1];
  const mean = (f, p, q) => upto(f, p, q).reduce((s, v) => s + v, 0) / (q - p + 1), times = (f) => mean(f, 10, 12) / mean(f, 1, 9);
  const places = { "India, all industries": (m) => V("india", m), "Rest of Asia-Pacific, all industries": restM, "Banks worldwide": (m) => V("banks", m) };
  for (const [n, f] of Object.entries(places)) $("#rise").append(el("tr", {}, el("th", { scope: "row", text: n }), el("td", { class: "num", text: Math.round(mean(f, 1, 9)) }), el("td", { class: "num", text: Math.round(mean(f, 10, 12)) }), el("td", { class: "num strong", text: times(f).toFixed(1) + " times" })));
  const thefts = inc.filter((x) => x.type === "theft"), rest = inc.filter((x) => !india(x));
  $("#wfindings").append(
    find("India is part of a wider rise.", `Attacks rose about ${times(places["India, all industries"]).toFixed(0)} times in India, and about ${times(restM).toFixed(0)} times in the rest of Asia-Pacific and at banks worldwide. That suggests a shared cause, or better reporting everywhere, and not only weak spots in India.`),
    find("What stands out in India is money leaving through payment systems.", `${thefts.filter(india).length} of ${inIndia.length} Indian incidents listed here are thefts, against ${thefts.length - thefts.filter(india).length} of ${rest.length} elsewhere. The list is hand-collected, so treat this as a sign, not a measurement.`),
    find("Following other countries' numbers does not predict India's.", `India's monthly count matches the rest of Asia-Pacific at ${corr(upto(places["India, all industries"], 1, 11), upto(restM, 1, 11)).toFixed(2)}, no better than simply counting months (${corr(upto((m) => m, 1, 11), upto(places["India, all industries"], 1, 11)).toFixed(2)}).`),
    find("Ransomware tells two stories.", `Worldwide, victims claimed by attackers were ${sign(pct("claimed", 7, 11))} on 2025 in July to November. Attacks confirmed by victims were ${sign(pct("confirmed", 1, 11))} over January to November, though confirmation often comes months later.`));
  $("#acts").append(...acts.map((x) => el("li", {}, el("span", { class: "when", text: nice(x.date) }), el("p", { text: x.text }), el("div", { class: "src" }, ...x.sources.map((s) => link(s.name, s.url))))));

  // India: money taken, and the cases worth reading
  $("#money").append(...crore.map((x) => el("tr", {}, el("th", { scope: "row" }, x.case ? el("a", { href: "incident.html?id=" + encodeURIComponent(x.id), text: x.org }) : x.org, el("span", { class: "bar", style: `width:${(x.crore / crore[0].crore) * 100}%` })), el("td", { class: "num", text: "₹" + x.crore + " crore" }))));
  const cases = inc.filter((x) => x.case).sort((a, b) => (b.crore || 0) - (a.crore || 0));
  for (const [id, f] of [["#cases", india], ["#casesworld", (x) => !india(x)]]) $(id).append(...cases.filter(f).map((x) => el("li", {}, el("a", { class: "read", href: "incident.html?id=" + encodeURIComponent(x.id), text: x.org }), el("span", { class: "when", text: x.country + ", " + nice(x.date) }), el("p", { text: x.case.what }))));

  // The attack step by step, and what stops each step
  $("#chain").append(...chain.map((s) => el("li", {}, el("h3", { text: s.stage }), el("p", { text: s.does }), el("dl", {}, el("dt", { text: "Warning sign" }), el("dd", { text: s.sign }), el("dt", { text: "What stops it" }), el("dd", { class: "stop", text: s.stop })))));
  $("#safe").append(...safety.map((g) => el("div", { class: "who" }, el("h3", { text: g.who }), g.urgent && el("div", { class: "urgent" }, el("h4", { text: g.urgent.title }), el("ol", {}, ...g.urgent.items.map((t) => el("li", { text: t }))), el("p", { text: g.urgent.rule })), el("ul", {}, ...g.items.map((t) => el("li", { text: t }))), el("div", { class: "src" }, "Based on ", ...g.sources.map((s) => link(s.name, s.url))))));
  for (const g of gaps) $("#gaps").append(el("tr", {}, el("th", { scope: "row", text: g.model }), el("td", { text: nice(g.launched) }), el("td", { text: nice(g.reported) }), el("td", { class: "num", text: Math.round((Date.parse(g.reported) - Date.parse(g.launched)) / 864e5) + " days" })));
  $("#aiabroad").textContent = `See ${plural(aiInc.filter((x) => !india(x)).length, "case")} from other countries`;
  for (const x of [...aiInc].sort((p, q) => q.date.localeCompare(p.date))) $(india(x) ? "#ailist" : "#aiworld").append(el("li", {}, el("h3", {}, x.case ? el("a", { href: "incident.html?id=" + encodeURIComponent(x.id), text: x.org }) : x.org), el("div", { class: "meta" }, el("span", { text: nice(x.date) }), el("span", { text: x.country })), el("p", { text: `${/^Not named/.test(x.ai.tools) ? "AI tool not named" : x.ai.tools}. ${x.ai.role}.` }), el("div", { class: "src" }, `According to ${x.ai.by}. `, ...x.sources.slice(0, 3).map((o) => link(o.name, o.url)))));

  // Chart
  let range = 12, sel = null;
  const order = { finance: 0, government: 1, infrastructure: 2 };
  const charts = [
    { id: "#chart", place: "india", lanes: [["AI model launches", models, "AI model launches"], ["Longest task AI can finish alone, in hours", "cap"], ["Publicly known attacks in India, all industries", "india"], ["Named attacks on Indian banks and public services", all.filter(india), "incidents in India"]] },
    { id: "#wchart", place: "", lanes: [["Attacks reported by banks and financial firms, worldwide", "banks"], ["Ransomware victims claimed by attackers", "claimed"], ["Ransomware attacks confirmed by victims", "confirmed"], ["Named attacks: rest of Asia-Pacific", all.filter(asia), "incidents in the rest of Asia-Pacific"], ["Named attacks: rest of the world", all.filter((x) => !india(x) && !asia(x)), "incidents elsewhere"]] }];
  const tip = $("#tip");
  const place = (e) => { tip.style.left = Math.min(e.clientX + 12, innerWidth - tip.offsetWidth - 8) + "px"; tip.style.top = Math.max(e.clientY - tip.offsetHeight - 12, 8) + "px"; };
  const prev = (m) => +m.slice(0, 4) - 1 + m.slice(4);
  const pick = (m, p) => { sel = sel === m && $("#place").value === p ? null : m; $("#place").value = p; limit = 8; draw(); list(); if (sel) $("#incidents").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  // A line lane: this year against the same month a year earlier. Hollow point = month not complete.
  function lineLane(k, title, ms, pl) {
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
    for (const m of ms) { const t = d[m] == null ? "no figure yet" : `${fmt(d[m])}${trend[k].partial.includes(m) ? (k === "cap" ? ", no newer figure" : " by " + asOf) : ""}` + (d[prev(m)] != null ? `, ${fmt(d[prev(m)])} a year earlier` : ""); const b = el("button", { type: "button", tabindex: "-1", class: "col" + (sel === m ? " on" : ""), "aria-label": `${monthName(m)}: ${t}`, style: `height:${H}px` }); b.dataset.t = `${monthName(m)}: ${t}`; b.onclick = () => pick(m, pl); cols.append(b); }
    return el("div", { class: "lane" }, el("h3", { text: title }), el("div", { class: "plot" }, cols, s));
  }
  function draw() {
    const ms = range ? months.slice(-range) : months;
    for (const ch of charts) {
    const c = $(ch.id); c.replaceChildren(); c.style.setProperty("--n", ms.length);
    for (const [name, rows, noun] of ch.lanes) {
      if (typeof rows === "string") { c.append(lineLane(rows, name, ms, ch.place)); continue; }
      const cols = el("div", { class: "cols" });
      for (const m of ms) {
        const xs = rows.filter((x) => mo(x) === m).sort((a, b) => order[a.sector] - order[b.sector]);
        const b = el("button", { tabindex: rows === models ? "-1" : null, class: "col" + (sel === m ? " on" : ""), type: "button", "aria-pressed": String(sel === m), "aria-label": `${monthName(m)}: ${xs.length} ${xs.length === 1 ? noun.replace("incidents", "incident").replace("launches", "launch") : noun}` });
        if (xs.length) b.append(el("span", { class: "n", text: xs.length }));
        const st = el("span", { class: "stack" });
        for (const x of xs) { const q = el("span", { class: "b " + (x.sector ? x.sector : "model") + (x.ai ? " ai" : "") }); q.dataset.t = (x.org || x.name) + ", " + nice(x.date); st.append(q); }
        b.append(st); b.onclick = () => pick(m, ch.place);
        cols.append(b);
      }
      c.append(el("div", { class: "lane" }, el("h3", { text: name }), cols));
    }
    const ax = el("div", { class: "cols months", "aria-hidden": "true" });
    ms.forEach((m, i) => { const s = el("span", { text: MON[+m.slice(5) - 1] }); if (!i || m.endsWith("-01")) s.append(el("b", { text: m.slice(0, 4) })); ax.append(s); });
    c.append(ax);
    }
    const f = (k, m) => (trend[k].months[m] == null ? "" : fmt(trend[k].months[m])), n = (g, m) => all.filter((x) => g(x) && mo(x) === m).length;
    $("#table").replaceChildren(...ms.map((m) => el("tr", {}, el("th", { scope: "row", text: monthName(m) }), ...[models.filter((x) => mo(x) === m).length, f("cap", m), f("india", m), n(india, m), f("banks", m), f("claimed", m), f("confirmed", m), n(asia, m), n((x) => !india(x) && !asia(x), m)].map((v) => el("td", { class: "num", text: v })))));
  }
  for (const ch of charts) {
    $(ch.id).addEventListener("pointermove", (e) => { const t = e.pointerType === "mouse" && e.target.dataset.t; tip.hidden = !t; if (t) { tip.textContent = t; place(e); } });
    $(ch.id).addEventListener("pointerleave", () => (tip.hidden = true));
  }
  if (months.length > 12) { const r = $("#range"); r.hidden = false; r.onclick = () => { range = range ? 0 : 12; r.textContent = range ? "Show all months" : "Show last 12 months"; draw(); }; }

  let rw = innerWidth; addEventListener("resize", () => { if (innerWidth !== rw) { rw = innerWidth; draw(); } });

  // Asia-Pacific: total per month as columns, then country by month as a shaded table
  {
    const big = Math.max(...apac.countries.flatMap((c) => c.months)), ms = home.months.map((_, i) => apac.start.slice(0, 5) + String(i + 1).padStart(2, "0"));
    const head = el("tr", {}, el("th", { text: "Country" }), ...ms.map((m) => el("th", { scope: "col", "aria-label": monthName(m), text: MON[+m.slice(5) - 1][0] })));
    $("#heat").append(el("thead", {}, head), el("tbody", {}, el("tr", { class: "lr" }, el("th", { scope: "row", text: "AI launches" }), ...ms.map((m) => el("td", { text: models.filter((x) => mo(x) === m).length }))),
      ...[home, ...apac.countries.filter((c) => c !== home)].map((c) => el("tr", { class: c === home ? "home" : null }, el("th", { scope: "row", text: c.name }), ...c.months.map((v) => { const p = Math.round(Math.sqrt(v / big) * 100); return el("td", { class: p > 80 ? "hi" : null, style: `--p:${p}%`, text: v }); })))));
  }

  // Types and methods
  const bars = (id, key, names) => {
    const n = (k, f) => all.filter((x) => (x[key] || "unknown") === k && f(x)).length, ks = Object.keys(names).sort((p, q) => /disclosed/.test(names[p]) - /disclosed/.test(names[q]) || n(q, india) - n(p, india) || n(q, () => 1) - n(p, () => 1)), mx = Math.max(...ks.map((k) => n(k, india)));
    $(id).replaceChildren(...ks.map((k) => { const v = n(k, india), b = el("button", { type: "button", class: "link", text: names[k], "aria-label": `${names[k]}: show ${plural(v, "incident")} in India` });
      b.onclick = () => { reset(); $("#" + key).value = k; $("#place").value = "india"; draw(); list(); $("#incidents").scrollIntoView(); };
      return el("tr", { class: /disclosed/.test(names[k]) ? "none" : null }, el("th", { scope: "row" }, b, v > 0 && el("span", { class: "bar", style: `width:${(v / mx) * 100}%` })), el("td", { class: "num", text: v }), el("td", { class: "num", text: n(k, (x) => !india(x)) })); }));
  };
  const byOrg = Object.fromEntries(inc.map((x) => [x.org, x]));
  $("#patterns").append(...patterns.map((p) => el("details", {}, el("summary", { text: p.title }), el("ol", {}, ...p.steps.map((t) => el("li", { text: t }))), el("p", {}, el("strong", { text: "Why it worked: " }), p.weak), p.defence && el("p", {}, el("strong", { text: "What stops it: " }), p.defence),
    el("p", {}, el("strong", { text: "Seen in: " }), p.cases.map((c) => c + (byOrg[c] ? ` (${nice(byOrg[c].date)})` : "")).join(", ") + "."), p.sources && el("p", { class: "src" }, ...p.sources.map((s) => link(s.name, s.url))))));

  // List
  const single = inc.filter((x) => strength(x) === "One source").length;
  $("#sourcing").textContent = `Of ${inc.length} incidents, ${single} rest on a single source and are labelled. Reports found only on blogs or tracker sites are left out.`;
  let limit = 8;
  for (const [id, o] of [["sector", SECTORS], ["type", TYPES], ["entry", ENTRY]]) for (const [k, v] of Object.entries(o)) $("#" + id).append(el("option", { value: k, text: v }));
  const F = ["place", "sector", "type", "entry", "status", "q"];
  const reset = () => { sel = null; limit = 8; for (const id of F) $("#" + id).value = ""; };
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
      el("div", { class: "meta" }, el("span", {}, el("i", { class: "b " + x.sector }), SECTORS[x.sector]), el("span", { text: x.country }), STATUS[x.status] && el("span", { text: STATUS[x.status] }), x.ai && el("span", { text: "AI use reported" }), strength(x) && el("span", { class: "weak", text: strength(x) })),
      el("p", {}, x.summary, x.loss && el("span", { class: "loss", text: " Reported loss: " + x.loss + "." }), x.case && " ", x.case && el("a", { class: "read", href: "incident.html?id=" + encodeURIComponent(x.id), text: "How it happened" })),
      el("div", { class: "meta" }, el("span", { text: "Type: " + TYPES[x.type || "undisclosed"].toLowerCase() }), el("span", { text: "Way in: " + ENTRY[x.entry || "unknown"].toLowerCase() })),
      el("div", { class: "src" }, ...x.sources.map((o) => link(o.name, o.url))))));
    if (!xs.length) $("#list").append(el("li", { text: "No incidents match. Clear the filters to see all of them." }));
    $("#more").hidden = xs.length <= limit; $("#more").textContent = `Show ${Math.min(20, xs.length - limit)} more`;
  }
  for (const id of F) $("#" + id).addEventListener("input", () => { limit = 8; list(); });
  $("#more").onclick = () => { limit += 20; list(); };
  $("#clear").onclick = () => { reset(); draw(); list(); };

  // News
  let nl = 5, abroad = false;
  const NAMES = inIndia.flatMap((x) => x.aliases || [x.org]).filter((s) => s.length > 3).map((s) => s.toLowerCase());
  const local = (n) => /\bindia|\bRBI\b|CERT-In|\bSBI\b|\bBoI\b|₹|\bRs\b|\bcrore|\blakh|Lok Sabha|\bCBI\b|Delhi|Mumbai|Pune|Bengal|Rajasthan|Telangana|Hyderabad|Gurugram/i.test(n.title) || NAMES.some((s) => n.title.toLowerCase().includes(s));
  const wire = () => { const xs = news.filter((n) => abroad || local(n)); $("#n").textContent = abroad ? "Latest headlines, all countries" : "Latest headlines on India"; $("#worldnews").textContent = abroad ? "Show India only" : "Show other countries"; $("#news").replaceChildren(...xs.slice(0, nl).map((n) => el("li", {}, link(n.title, n.url), el("div", { class: "when", text: n.publisher + ", " + nice(n.date) })))); $("#morenews").hidden = xs.length <= nl; };
  $("#morenews").onclick = () => { nl += 20; wire(); };
  $("#worldnews").onclick = () => { abroad = !abroad; nl = 5; wire(); };
  $("#place").value = "india";
  draw(); bars("#types", "type", TYPES); bars("#entries", "entry", ENTRY); list(); wire();
})();
