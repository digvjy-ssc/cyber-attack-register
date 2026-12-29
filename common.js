"use strict";
const SECTORS = { finance: "Banking and finance", government: "Government", infrastructure: "Power, water, transport, telecom, health" };
const STATUS = { confirmed: "", attempted: "Attempt reported", claimed: "Claim, not verified", unreviewed: "Found automatically, not reviewed" };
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
