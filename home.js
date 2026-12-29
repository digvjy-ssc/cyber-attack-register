"use strict";
(async () => {
  try {
    const [inc, news, meta] = await Promise.all(["incidents", "news", "meta"].map(get));
    const mine = inc.filter((x) => x.region === "india").sort((a, b) => (b.date + "-00").slice(0, 10).localeCompare((a.date + "-00").slice(0, 10)));
    $("#recent").append(...mine.slice(0, 6).map((x) => el("li", {}, el("a", { href: storyUrl(x), text: x.org }), el("span", { class: "when", text: nice(x.date) + (x.loss ? ", " + x.loss : "") + (STATUS[x.status] ? ". " + STATUS[x.status] : "") }))));
    const local = isLocal(mine);
    $("#news").append(...news.filter(local).slice(0, 6).map((n) => el("li", {}, link(n.title, n.url), el("span", { class: "when", text: n.publisher + ", " + nice(n.date) }))));
    if (meta.lastScan) $("#scan").textContent = "Last scanned " + new Date(meta.lastScan).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) + " IST";
  } catch { $("#recent").append(el("li", { text: "The latest incidents did not load. Reload the page to try again." })); }
})();
