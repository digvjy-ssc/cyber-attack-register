"""Turns stories/*.md into pages. Run: python3 scripts/build.py"""
import glob, html, json, os, re
from urllib.parse import quote
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://digvjy-ssc.github.io/cyber-attack-register/"
MON = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
e = lambda s: html.escape(str(s), quote=True)
read = lambda p: open(os.path.join(ROOT, p), encoding="utf-8").read()
data = lambda n: json.loads(read(f"data/{n}.json"))
nice = lambda d: f"{int(d[8:])} {MON[int(d[5:7]) - 1]} {d[:4]}"
ul = lambda xs: "<ul>" + "".join(f"<li>{e(x)}</li>" for x in xs) + "</ul>"
def a(name, url):
    ok = url.startswith("https://")
    return f'<a href="{e(url)}" target="_blank" rel="noopener noreferrer">{e(name)}</a>' if ok else e(name)

# ---- covers: each one is drawn from the story's own numbers ----
NAVY, BAND = "#14204a", "#ffc629"
SKIN = {"band": (BAND, NAVY), "navy": (NAVY, BAND), "aqua": ("#0a5f52", "#8ff0da")}
def squares(n, cols, fill, x0=0, y0=0, w=1200, h=630, pad=54, hollow=False):
    rows = -(-n // cols); step = min((w - 2 * pad) / cols, (h - 2 * pad) / rows); s = step * .74
    ox, oy = x0 + (w - step * cols + step - s) / 2, y0 + (h - step * rows + step - s) / 2
    if hollow: return "".join(f'<rect x="{ox + i % cols * step:.1f}" y="{oy + i // cols * step:.1f}" width="{s:.1f}" height="{s:.1f}" rx="3" fill="none" stroke="{fill}" stroke-width="4"/>' for i in range(n))
    d = "".join(f"M{ox + i % cols * step:.1f} {oy + i // cols * step:.1f}h{s:.1f}v{s:.1f}h-{s:.1f}z" for i in range(n))
    return f'<path fill="{fill}" d="{d}"/>'
def cover(m):
    kind, *arg = m["cover"].split()
    if kind == "count": bg, fg = SKIN[arg[2]]; art = squares(int(arg[0]), int(arg[1]), fg)
    elif kind == "off": bg = "#dfe5f1"; art = squares(int(arg[0]), int(arg[1]), "#566083", hollow=True)
    elif kind == "months":
        bg, art, v = "#1c62b8", "", next(c for c in data("apac")["countries"] if c["name"] == "India")["months"]
        for i, n in enumerate(v):
            x = 66 + i * 90
            for k in range(n): art += f'<rect x="{x + k % 3 * 25}" y="{534 - k // 3 * 25 - 21}" width="21" height="21" rx="2" fill="{BAND if i > 8 else "#fff"}"/>'
            art += f'<text x="{x + 35}" y="582" fill="#fff" font-size="27" font-weight="600" text-anchor="middle">{MON[i]}</text>'
    elif kind == "checks":
        bg, art = BAND, ""
        for i in range(12):
            x, y = 150 + i % 4 * 240, 75 + i // 4 * 172
            art += f'<rect x="{x}" y="{y}" width="136" height="136" rx="12" fill="{NAVY if i not in (3, 6, 9) else "none"}" stroke="{NAVY}" stroke-width="9"/>'
            if i not in (3, 6, 9): art += f'<path d="M{x + 32} {y + 72}l26 27 48-56" fill="none" stroke="{BAND}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>'
    elif kind == "steps":
        bg, art = "#c94a12", ""
        for i in range(6):
            x, y, lost = 70 + i * 183, 470 - i * 72, i > 2
            art += f'<rect x="{x}" y="{y}" width="145" height="100" rx="8" fill="{"none" if lost else "#fff"}" stroke="#fff" stroke-width="6"{" stroke-dasharray=" + chr(34) + "14 12" + chr(34) if lost else ""}/>'
            art += f'<text x="{x + 72}" y="{y + 71}" font-size="60" font-weight="750" text-anchor="middle" fill="{"#fff" if lost else "#a8390a"}">{i + 1}</text>'
    elif kind == "number": bg, art = NAVY, f'<text x="600" y="442" font-size="440" font-weight="780" text-anchor="middle" letter-spacing="-12" fill="{BAND}">1930</text>'
    return f'<svg viewBox="0 0 1200 630" role="img" aria-label="{e(m["caption"])}" xmlns="http://www.w3.org/2000/svg"><rect width="1200" height="630" fill="{bg}"/>{art}</svg>'

# ---- stories ----
def load(path):
    m, body = {"fact": [], "sources": []}, []
    for line in open(path, encoding="utf-8").read().split("\n"):
        k = re.match(r"(title|dek|date|kind|cover|caption|order|incident|fact|sources): (.*)", line)
        if k and k[1] in ("fact", "sources"): m[k[1]].append([s.strip() for s in k[2].split(" | ")])
        elif k: m[k[1]] = k[2].strip()
        else: body.append(line)
    m["slug"] = os.path.basename(path)[:-3]; m["body"] = "\n".join(body).strip()
    return m
def include(tag, m, inc):
    name, _, arg = tag.partition(":")
    c = (inc or {}).get("case", {})
    if name == "note": return f'<p class="note">{e(arg)}</p>'
    if name == "link": t, u = arg.split("|"); return f'<p><a class="read" href="{e(u)}">{e(t)}</a></p>'
    if name == "case":
        if arg == "timeline": return "<h2>Timeline</h2><dl>" + "".join(f"<dt>{e(d)}</dt><dd>{e(t)}</dd>" for d, t in c["timeline"]) + "</dl>"
        if arg == "unknown": return "<h2>Still unknown</h2>" + ul(c["unknown"])
        return "<h2>What could have stopped it</h2>" + ul(c["defence"]) + '<p class="note">Our reading, based on CERT-In advice and published reports. It is not a finding by the police or the organisation.</p>'
    if name == "chain": return '<ol class="chain">' + "".join(f'<li><h3>{e(s["stage"])}</h3><p>{e(s["does"])}</p><dl><dt>Warning sign</dt><dd>{e(s["sign"])}</dd><dt>What stops it</dt><dd class="stop">{e(s["stop"])}</dd></dl></li>' for s in data("chain")) + "</ol>"
    if name == "patterns": return '<div id="patterns">' + "".join(f'<details><summary>{e(p["title"])}</summary><ol>' + "".join(f"<li>{e(t)}</li>" for t in p["steps"]) + f'</ol><p><strong>Why it worked:</strong> {e(p["weak"])}</p><p><strong>What stops it:</strong> {e(p["defence"])}</p><p><strong>Seen in:</strong> {e(", ".join(p["cases"]))}.</p></details>' for p in data("patterns")) + "</div>"
    you = data("safety")[0]
    if name == "urgent": m["sources"] += [[s["name"], s["url"]] for s in you["sources"]]; return '<div class="urgent"><ol>' + "".join(f"<li>{e(t)}</li>" for t in you["urgent"]["items"]) + f'</ol></div><h2>Will you get it back?</h2><p>{e(you["urgent"]["rule"])}</p>'
    if name == "family": return ul(you["items"])
    if name == "checklist":
        out, n = '<form id="check">', 0
        for g in data("checklist"):
            out += f"<h2>{e(g['group'])}</h2>"
            for q in g["items"]:
                n += 1
                out += f'<fieldset data-fix="{e(q["fix"])}"><legend><span>{n}</span>{e(q["q"])}</legend><p>{e(q["why"])}</p><div class="opts">' + "".join(f'<label><input type="radio" name="q{n}" value="{v}">{t}</label>' for v, t in (("yes", "Yes"), ("no", "No"), ("unsure", "Not sure"))) + f'</div><p class="fix"><strong>To fix it:</strong> {e(q["fix"])}</p></fieldset>'
        return out + '</form><div id="result" class="result" aria-live="polite"><h2>Your gaps</h2><p id="score">Answer the questions above and your list will appear here.</p><ol id="gaps"></ol><p><button class="t" type="button" id="copy" hidden>Copy the list</button> <button class="t" type="button" id="print">Print the checklist</button></p><p class="note">Your answers stay in this browser tab. They are not saved or sent anywhere.</p></div>'
    raise ValueError(tag)
def body(m, inc):
    out = []
    for b in re.split(r"\n\s*\n", m["body"]):
        b = b.strip()
        if b.startswith("{{"): out.append(include(b[2:-2], m, inc))
        elif b.startswith("## "): out.append(f"<h2>{e(b[3:])}</h2>")
        elif b.startswith("- "): out.append(ul([l[2:] for l in b.split("\n")]))
        elif b: out.append(f"<p>{e(b)}</p>")
    return "\n".join(out)
minutes = lambda h: max(1, round(len(re.sub(r"<[^>]+>", " ", h).split()) / 200))

HEAD = '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<meta name="description" content="{dek}">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath fill='%23ffc629' d='M0 0h16v16H0z'/%3E%3Cpath fill='%2314204a' d='M3 9h4v4H3zM9 9h4v4H9zM9 3h4v4H9z'/%3E%3C/svg%3E">
<meta property="og:type" content="{type}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{dek}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{image}">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="style.css">
</head>
'''
def bar(here=""):
    links = [("index.html", "Stories"), ("checklist.html", "Checklist"), ("data.html", "Data"), ("lost-money-online.html", "Lost money?"), ("about.html", "About")]
    return '<nav class="bar-top" aria-label="Site"><div class="wrap"><a class="name" href="index.html">India Cyber Incident Casebook</a><div class="site">' + "".join(f'<a href="{u}"{" aria-current=" + chr(34) + "page" + chr(34) if u == here else ""}>{t}</a>' for u, t in links) + "</div></div></nav>"
FOOT = '''<footer><div class="wrap">
<p><strong>Independent project by Digvijay Chouhan.</strong> Not an official site of the RBI, CERT-In, the police, any bank or any AI company.</p>
<p>Researched, written and built with Claude, an AI model made by Anthropic. Claude is also named in two of the attacks listed here. Entries can contain mistakes.</p>
<p><a href="about.html">How this works, sources and corrections</a> <a href="https://github.com/digvjy-ssc/cyber-attack-register/issues/new?title=Correction">Report an error</a> <a href="https://github.com/digvjy-ssc/cyber-attack-register">Data and code</a></p>
</div></footer>
'''
def teaser(m, cls=""):
    return f'<li class="{cls}"><a href="{m["slug"]}.html"><span class="art">{m["svg"]}</span><span class="t2">{e(m["title"])}</span></a><p>{e(m["dek"])}</p><p class="when">{e(m["kind"])}, {m["min"]} min read</p></li>'

def build(out=ROOT):
    incs = {i["id"]: i for i in data("incidents")}
    ms = sorted((load(p) for p in glob.glob(os.path.join(ROOT, "stories", "*.md"))), key=lambda m: int(m["order"]))
    for m in ms:
        inc = incs[m["incident"]] if "incident" in m else None
        m["html"] = body(m, inc); m["min"] = minutes(m["html"]); m["svg"] = cover(m)
        if inc: m["sources"] = [[s["name"], s["url"]] for s in inc["sources"]] + m["sources"]
    for i, m in enumerate(ms):
        more = [x for x in ms[i + 1:] + ms[:i]][:3]
        facts = '<dl class="facts">' + "".join(f"<div><dt>{e(k)}</dt><dd>{e(v)}</dd></div>" for k, v in m["fact"]) + "</dl>" if m["fact"] else ""
        page = HEAD.format(title=e(m["title"]), dek=e(m["dek"]), type="article", url=SITE + m["slug"] + ".html", image=SITE + f"covers/{m['slug']}.png") + "<body>\n" + bar(m["slug"] + ".html") + f'''
<main><article class="story"><div class="top"><h1>{e(m["title"])}</h1><p class="dek">{e(m["dek"])}</p>
<p class="by">By Digvijay Chouhan, researched and written with AI (Claude). {nice(m["date"])}, {m["min"]} min read.</p></div>
<figure>{m["svg"]}<figcaption>{e(m["caption"])}</figcaption></figure>
<div class="text case">{facts}{m["html"]}
{"<h2>Sources</h2><ul>" + "".join(f"<li>{a(n, u)}</li>" for n, u in m["sources"]) + "</ul>" if m["sources"] else ""}
<p class="note">Based on public reports up to {nice(m["date"])}. Facts may change as investigations continue. <a href="https://github.com/digvjy-ssc/cyber-attack-register/issues/new?title={quote("Correction: " + m["title"])}">Report an error</a></p></div></article>
<section class="wrap more"><h2>Read next</h2><ul class="stories">{"".join(teaser(x) for x in more)}</ul></section></main>
''' + FOOT + ('<script src="check.js"></script>\n' if "{{checklist}}" in m["body"] else "") + "</body></html>\n"
        open(os.path.join(out, m["slug"] + ".html"), "w", encoding="utf-8").write(page)
    home = HEAD.format(title="India Cyber Incident Casebook: how attacks on India happen", dek="Plain-language stories on cyber attacks on Indian banks and public services: how they were done, whether AI is behind them, and how to stop them.", type="website", url=SITE, image=SITE + "share.png") + "<body class=\"home\">\n" + bar("index.html") + f'''
<header><div class="wrap"><h1>How cyber attacks on India happen, and how to stop them</h1>
<p class="lede">Real cases from Indian banks, lenders and public services, explained in plain language. Every one links to its sources.</p></div></header>
<main class="wrap">
<section aria-label="Stories"><ul class="stories front">{"".join(teaser(m, "lead" if i == 0 else "second" if i == 1 else "") for i, m in enumerate(ms))}</ul></section>
<section class="two"><div><h2>Latest incidents in India</h2><ul class="lines" id="recent"></ul><p><a class="read" href="data.html#incidents">See every incident</a></p></div>
<div><h2>In the news</h2><p class="note">Collected by a daily scan. A headline is not a confirmed incident.</p><ul class="lines" id="news"></ul><p class="when" id="scan"></p></div></section>
</main>
''' + FOOT + '<script src="common.js"></script><script src="home.js"></script>\n</body></html>\n'
    open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(home)
    # the hand-written pages share the same top bar
    for f in ("data.html", "about.html", "incident.html"):
        t = read(f); t = re.sub(r"<!--bar-->.*?<!--/bar-->", lambda _: "<!--bar-->" + bar(f) + "<!--/bar-->", t, flags=re.S)
        open(os.path.join(out, f), "w", encoding="utf-8").write(t)
    return ms
if __name__ == "__main__": print(len(build()), "stories built")
