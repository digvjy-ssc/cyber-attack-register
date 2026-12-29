"use strict";
const SECTORS = { finance: "Banking and finance", government: "Government", infrastructure: "Power, water, transport, telecom, health" };
const STATUS = { confirmed: "", attempted: "Attempt reported", claimed: "Claim, not verified" };
const TYPES = { theft: "Money theft", data: "Data theft or leak", disrupt: "Service disruption", ransom: "Ransomware", spy: "Espionage", control: "Equipment tampering", undisclosed: "Not disclosed" };
const ENTRY = { process: "Abusing payment systems", supplier: "Through a supplier", creds: "Stolen logins", social: "Tricking staff", flaw: "Software flaw or exposed system", flood: "Flooding with traffic", unknown: "Not disclosed" };
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const $ = (s) => document.querySelector(s);
// All text goes in as text, never as HTML, because headlines come from outside.
function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) k === "text" ? (e.textContent = v) : e.setAttribute(k, v === true ? "" : v);
  e.append(...kids.filter((k) => k != null && k !== false));
  return e;
}
const link = (name, url) => /^https:\/\//.test(url) ? el("a", { href: url, target: "_blank", rel: "noopener noreferrer", text: name }) : el("span", { text: name });
const nice = (d) => { const [y, m, day] = d.split("-"); return (day ? +day + " " : "") + MON[m - 1] + " " + y; };
const monthName = (m) => FULL[+m.slice(5) - 1] + " " + m.slice(0, 4);
const get = async (n) => {
  if (window.DATA) return window.DATA[n];
  const r = await fetch("data/" + n + ".json", { cache: "no-cache" });
  if (!r.ok) throw new Error(n);
  return r.json();
};
const plural = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;
// Sites that collect or repeat reports. Useful for finding incidents, weaker as proof.
const SECONDARY = new Set(["hellobanker.in", "secondtalent.com", "matt.security", "en.wikipedia.org", "scambaba.com", "therealanalytics.substack.com", "securityxp.com", "otecosystem.com", "cypherlab.in", "lapaasvoice.com", "thetechbag.com", "bharatsamachar.com", "accuknox.com", "meetcyber.net"]);
const sites = (x) => new Set(x.sources.map((s) => new URL(s.url).hostname.replace(/^www\./, "")));
function strength(x) {
  const d = [...sites(x)];
  if (d.every((h) => SECONDARY.has(h))) return "Weak sourcing: trackers or blogs only";
  return d.length === 1 ? "One source" : "";
}
const ISSUE = "https://github.com/digvjy-ssc/cyber-attack-register/issues/new?title=";
// Incidents with a full story go there; the rest go to their own entry.
const STORIES = { "2026-12-14-bank-of-maharashtra": "bank-of-maharashtra", "2026-12-19-jio-payments-bank": "jio-payments-bank", "2026-12-13-seven-indian-lenders-nbfcs": "seven-lenders", "2026-12-24-rajasthan-government-websites": "rajasthan-websites" };
const storyUrl = (x) => STORIES[x.id] ? STORIES[x.id] + ".html" : "incident.html?id=" + encodeURIComponent(x.id);
const isLocal = (mine) => { const names = mine.flatMap((x) => x.aliases || [x.org]).filter((s) => s.length > 3).map((s) => s.toLowerCase());
  return (n) => /\bindia|\bRBI\b|CERT-In|\bSBI\b|\bBoI\b|₹|\bRs\b|\bcrore|\blakh|Lok Sabha|\bCBI\b|Delhi|Mumbai|Pune|Bengal|Rajasthan|Telangana|Hyderabad|Gurugram/i.test(n.title) || names.some((s) => n.title.toLowerCase().includes(s)); };
