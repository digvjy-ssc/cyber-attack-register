#!/usr/bin/env python3
"""Daily scan. Reads public news feeds and files headlines.

It never publishes an organisation as attacked. To list possible new incidents for review, run:
    python scripts/update.py --flags

Standard library only. Reviewed incidents (data/incidents.json) are never changed here.
"""
import datetime as dt, email.utils, hashlib, html, json, pathlib, re, sys, urllib.parse, urllib.request
import xml.etree.ElementTree as ET

DATA = pathlib.Path(__file__).resolve().parent.parent / "data"
UA = {"User-Agent": "Mozilla/5.0 (compatible; attack-register/1.0)"}
KEEP_NEWS_DAYS, MAX_NEWS, MAX_BYTES = 45, 400, 5_000_000
MIN_PUBLISHERS = 2      # outlets that must name the same organisation before it is flagged
SAME_INCIDENT_DAYS = 30 # later stories on one organisation count as the same incident
REVIEWED_DAYS = 120     # follow-up stories on a reviewed incident can run for months

def gnews(q, country):
    lang = "en-" + country
    return "https://news.google.com/rss/search?" + urllib.parse.urlencode(
        {"q": q + " when:2d", "hl": lang, "gl": country, "ceid": f"{country}:en"})

FEEDS = [
    gnews('bank (cyberattack OR "cyber attack" OR hacked OR "data breach" OR "cyber incident")', "IN"),
    gnews('India government (cyberattack OR hacked OR ransomware OR "data breach")', "IN"),
    gnews('India (railway OR power OR airport OR telecom OR hospital) (cyberattack OR ransomware OR hacked)', "IN"),
    gnews('CERT-In OR "RBI" cyberattack', "IN"),
    gnews('bank (cyberattack OR ransomware OR "data breach" OR hacked)', "US"),
    gnews('government agency (cyberattack OR ransomware OR "data breach")', "US"),
    gnews('(water OR power OR airport OR telecom OR hospital) (cyberattack OR ransomware)', "GB"),
    "https://www.bleepingcomputer.com/feed/",
    "https://therecord.media/feed",
    "https://feeds.feedburner.com/TheHackersNews",
]

ATTACK = re.compile(r"cyber[\s-]?(attack|incident|breach|heist|fraud|theft|security incident)|hack(ed|ers?|ing)\b|ransomware|"
                    r"data (breach|leak|theft)|breached|\bddos\b|malware|siphon", re.I)
# Commentary, products, markets and policy stories are filed as news but never flagged as incidents.
NOT_INCIDENT = re.compile(r"\b(how to|tips|explained|opinion|webinar|summit|conference|survey|market size|forecast|"
                          r"warns?|warning|advisory|urges?|prepares?|drill|exercise|launch(es|ed)?|appoints?|partners?|"
                          r"could|may|might|rumou?r|fake|denies|denied|no evidence|not hacked|year[- ]ender|list of|"
                          r"what we know|arrest(s|ed)?|years? ago|shares|stocks?)\b|\?", re.I)
# One report that the organisation was not attacked is enough to hold back a flag.
DENIAL = re.compile(r"no (cyber|breach|hack|data (breach|leak))|not (a |an )?(cyber|hack|breach)|den(y|ies|ied)|glitch|rules out|false", re.I)
SECTOR = {
    "finance": re.compile(r"\bbank(s|ing)?\b|financ|insur|\bNBFCs?\b|payments?\b|securities|stock exchange|crypto|credit union|\bUPI\b", re.I),
    "government": re.compile(r"government|govt|ministry|department|\bcouncil\b|municipal|parliament|\bpolice\b|\bcourt\b|embassy|federal|\bagency\b", re.I),
    "infrastructure": re.compile(r"\bpower\b|\bgrid\b|\bwater\b|nuclear|railways?|\bmetro\b|airport|telecom|hospital|health service|\bport\b|pipeline|\benergy\b", re.I),
}
INDIA = re.compile(r"\bindian?\b|\bRBI\b|CERT-In|₹|\bRs\.?\s?\d|\bcrore\b|\blakh\b|mumbai|delhi|bengaluru|pune|hyderabad|chennai|kolkata|ahmedabad|"
                   r"maharashtra|gujarat|karnataka|kerala|tamil nadu|uttar pradesh|punjab|rajasthan|\bSBI\b|\bICICI\b|\bHDFC\b|\bPNB\b|\bNPCI\b|\bLIC\b|"
                   r"axis bank|kotak|canara|indusind|yes bank|idfc|federal bank|bandhan|\bAIIMS\b|aadhaar", re.I)
APAC = re.compile(r"\b(japan(ese)?|(south )?korean?|australian?|new zealand|taiwan(ese)?|singapore(an)?|indonesian?|philippines?|filipino|malaysian?|thai(land)?|"
                  r"vietnam(ese)?|china|chinese|hong kong|bangladeshi?|pakistani?|sri lankan?|nepal(ese)?|cambodian?|myanmar|mongolian?)\b", re.I)
def region_of(titles):
    """Asia-Pacific is tested first, so 'Pakistan bank loses Rs 5 crore' is not filed under India."""
    if any(APAC.search(t) for t in titles) and not any(re.search(r"\bindian?\b|\bRBI\b|CERT-In", t, re.I) for t in titles): return "apac"
    return "india" if any(INDIA.search(t) for t in titles) else "world"
KNOWN = ["HDFC Bank", "CreditAccess Grameen", "ICICI Bank", "Canara Bank", "Union Bank of India", "Punjab National Bank", "IndusInd Bank", "Yes Bank",
         "IDFC First Bank", "Federal Bank", "UCO Bank", "Indian Overseas Bank", "IDBI Bank", "RBL Bank", "South Indian Bank",
         "Karnataka Bank", "Karur Vysya Bank", "City Union Bank", "Reserve Bank of India", "NPCI", "LIC", "AIIMS", "UIDAI", "IRCTC", "Indian Railways"]
CAP = r"(?:[A-Z][\w&'.-]*)"
ORG = re.compile(rf"\b(?:(?:Bank|Ministry|Department|City|University|State Bank|Port) of (?:the )?{CAP}(?: {CAP})?"
                 rf"|(?:{CAP} ){{1,3}}(?:Bank|Bancorp|Securities|Insurance|Finance|Ministry|Department|Council|Railways?|Metro|Airport|Hospital|Telecom|Airlines|Exchange|Authority|County)(?! of\b))\b")
# Words that Title Case headlines glue onto the front of a name.
LEAD = set("""a an the after amid as at by on in of for from hackers hacker hackers' attackers cyberattack cyberattacks cyber attack attacks attacked hit hits
hitting ransomware data breach breaches breached hacked hacks targets target targeting disrupts disrupted major massive latest new india indian india's indian's us uk
incident security leak leaks against forces cripples suspends suspend restores confirms that believes confirms big another suspected alleged crore rs why now and""".split())
GENERIC = {"central", "private", "public", "state", "local", "national", "several", "indian", "top", "major", "this", "your", "online", "internet",
           "mobile", "digital", "city", "government", "health", "largest", "international", "crypto", "investment", "cooperative", "co-operative"}

def load(name): return json.loads((DATA / name).read_text("utf-8"))
def save(name, obj): (DATA / name).write_text(json.dumps(obj, ensure_ascii=False, indent=1) + "\n", "utf-8")
def has(name, text): return re.search(r"(?<!\w)" + re.escape(name) + r"(?!\w)", text, 0 if name.isupper() else re.I)

def fetch(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        body = r.read(MAX_BYTES + 1)
    if len(body) > MAX_BYTES: raise ValueError("feed too large")
    return body

def parse(body):
    if b"<!ENTITY" in body: raise ValueError("feed declares entities")
    out = []
    for it in ET.fromstring(body).iter("item"):
        title = html.unescape((it.findtext("title") or "").strip())
        url = (it.findtext("link") or "").strip()
        src = it.find("source")
        pub = (src.text or "").strip() if src is not None else urllib.parse.urlparse(url).netloc.removeprefix("www.")
        if pub and title.endswith(" - " + pub): title = title[: -len(pub) - 3].strip()
        try: when = email.utils.parsedate_to_datetime(it.findtext("pubDate")).astimezone(dt.timezone.utc).date()
        except Exception: continue
        if title and url.startswith("https://"):
            out.append({"title": title[:240], "publisher": pub[:80], "url": url, "date": when.isoformat()})
    return out

TYPE = [("ransom", r"ransomware"), ("disrupt", r"\bddos\b|outage|offline|down\b|disrupt"), ("theft", r"siphon|heist|fraud|theft of (rs|₹|\$)|(₹|\$|\brs\.?\s?)\d|crore|million stolen"),
        ("data", r"data (breach|leak|theft)|records|breach"), ("spy", r"espionage|spy")]
def type_of(title): return next((k for k, rx in TYPE if re.search(rx, title, re.I)), "undisclosed")

def sector_of(title): return next((k for k, rx in SECTOR.items() if rx.search(title)), None)
def relevant(title): return bool(ATTACK.search(title) and sector_of(title))

def org_of(title, known):
    """The organisation a headline names, or None."""
    for name in sorted(known, key=len, reverse=True):
        if has(name, title): return name
    for m in ORG.finditer(title):
        words = m.group(0).split()
        if len(words) > 3 and words[1] == "of" and words[-1].lower() in LEAD: words.pop()
        cut = max((i + 1 for i, w in enumerate(words) if w.lower().strip("',") in LEAD - {"of", "the", "and"} or (i == 0 and w.lower() in LEAD)), default=0)
        words = words[cut:]
        if len(words) > 1 and words[0].lower() not in GENERIC: return " ".join(words)
    return None

def days(a, b):
    full = lambda d: dt.date.fromisoformat(d if len(d) > 7 else d + "-15")
    return abs((full(a) - full(b)).days)

def scan(items, incidents, auto, rejected, news, today):
    seen = {n["title"].lower() for n in news}
    fresh = []
    for n in items:
        if relevant(n["title"]) and n["title"].lower() not in seen and n["date"] <= today:
            seen.add(n["title"].lower()); fresh.append(n)
    alias = {al: inc for inc in reversed(incidents) for al in inc.get("aliases", [inc["org"]])}
    known = set(alias) | set(KNOWN) | {a["org"] for a in auto}
    cutoff = (dt.date.fromisoformat(today) - dt.timedelta(days=KEEP_NEWS_DAYS)).isoformat()
    news = sorted([n for n in fresh + news if n["date"] >= cutoff], key=lambda n: n["date"], reverse=True)[:MAX_NEWS]

    groups = {}
    for n in news:
        if NOT_INCIDENT.search(n["title"]): continue
        # Headlines that join two stories with ";" are read one part at a time.
        org = next((o for part in n["title"].split(";") if ATTACK.search(part) and (o := org_of(part, known))), None)
        if org and not any(DENIAL.search(m["title"]) and has(org, m["title"]) and days(m["date"], n["date"]) <= 7 for m in news): groups.setdefault(org.lower(), (org, []))[1].append(n)
    for org, stories in groups.values():
        stories.sort(key=lambda n: n["date"])
        names = {org.lower()}
        if org in alias: names |= {a.lower() for a in alias[org].get("aliases", [])}
        past = [i["date"] for i in incidents if names & {a.lower() for a in i.get("aliases", [i["org"]])}]
        stories = [s for s in stories if not any(days(s["date"], d) <= REVIEWED_DAYS for d in past)]
        if not stories: continue
        hit = next((a for a in auto if a["org"].lower() == org.lower() and days(a["date"], stories[-1]["date"]) <= SAME_INCIDENT_DAYS), None)
        if hit:
            have = {s["url"] for s in hit["sources"]}
            hit["sources"] += [{"name": s["publisher"], "url": s["url"]} for s in stories if s["url"] not in have]
            hit["sources"] = hit["sources"][:6]
            continue
        if len({s["publisher"].lower() for s in stories}) < MIN_PUBLISHERS: continue
        first = stories[0]
        iid = "auto-" + first["date"] + "-" + hashlib.sha1(org.lower().encode()).hexdigest()[:8]
        if iid in rejected or any(r.startswith("auto-") and r[16:] == iid[16:] and days(r[5:15], first["date"]) <= SAME_INCIDENT_DAYS for r in rejected): continue
        auto.append({"id": iid, "date": first["date"], "org": org, "sector": sector_of(first["title"]) or "finance",
                     "region": (region := region_of([s["title"] for s in stories])),
                     "country": {"india": "India", "apac": "Asia-Pacific, country not checked"}.get(region, "Country not checked"),
                     "status": "unreviewed", "type": type_of(first["title"]), "entry": "unknown", "summary": first["title"], "auto": True,
                     "sources": [{"name": s["publisher"], "url": s["url"]} for s in stories[:6]]})
    # Drop flags that were rejected, or that a reviewer has since filed properly.
    def filed(a):
        return any(a["org"].lower() in {x.lower() for x in i.get("aliases", [i["org"]])} and days(i["date"], a["date"]) <= REVIEWED_DAYS for i in incidents)
    auto = sorted([a for a in auto if a["id"] not in rejected and not filed(a)], key=lambda a: a["date"], reverse=True)
    return news, auto, len(fresh)

def publishable(news, known):
    """Leave out headlines that call something an attack after the organisation has denied it."""
    out = []
    for n in news:
        org = next((k for k in sorted(known, key=len, reverse=True) if has(k, n["title"])), None)
        denied = org and any(DENIAL.search(m["title"]) and has(org, m["title"]) and days(m["date"], n["date"]) <= 7 for m in news)
        if not denied or DENIAL.search(n["title"]): out.append(n)
    return out

LABS = {"openai": "OpenAI", "anthropic": "Anthropic", "google": "Google", "meta-llama": "Meta", "meta": "Meta", "deepseek": "DeepSeek",
        "mistralai": "Mistral", "x-ai": "xAI", "qwen": "Alibaba"}
def norm(s): return re.sub(r"[^a-z0-9]", "", s.lower())

def add_models(payload, models):
    """OpenRouter publishes the day each model was added, which is close to launch day."""
    if not models: return models
    newest = max(m["date"] for m in models)
    for m in payload.get("data", []):
        mid = m.get("id", ""); lab = LABS.get(mid.split("/")[0])
        if not lab or ":" in mid or not m.get("created"): continue
        date = dt.datetime.fromtimestamp(m["created"], dt.timezone.utc).date().isoformat()
        name = re.sub(r"^[^:]{2,20}: ", "", m.get("name", "")).strip()[:60]
        near = [norm(x["name"]) for x in models if x["lab"] == lab and days(x["date"], date) <= 30]
        if date > newest and name and not any(norm(name) in x or x in norm(name) for x in near):
            models.append({"date": date, "lab": lab, "name": name, "auto": True})
    return sorted(models, key=lambda m: m["date"])

def main():
    now = dt.datetime.now(dt.timezone.utc)
    items, ok = [], 0
    for url in FEEDS:
        try: items += parse(fetch(url)); ok += 1
        except Exception as e: print(f"feed failed: {url[:90]}: {e}", file=sys.stderr)
    if not ok: sys.exit("Every feed failed. Nothing was changed.")
    incidents = load("incidents.json")
    news, _, n = scan(items, incidents, [], set(), load("news.json"), now.date().isoformat())
    reported = {a for i in incidents for a in i.get("aliases", [i["org"]])}
    save("news.json", publishable(news, set(KNOWN) - reported))
    try: save("models.json", add_models(json.loads(fetch("https://openrouter.ai/api/v1/models")), load("models.json")))
    except Exception as e: print(f"model list failed: {e}", file=sys.stderr)
    save("meta.json", {"lastScan": now.isoformat(timespec="minutes"), "feedsOk": ok, "feedsTotal": len(FEEDS)})
    print(f"{ok}/{len(FEEDS)} feeds, {n} new headlines")

def flags():
    news = load("news.json")
    _, found, _ = scan([], load("incidents.json"), [], set(load("rejected.json")), news, max(n["date"] for n in news))
    for a in found: print(a["id"], a["org"], "|", a["summary"], "|", ", ".join(s["name"] for s in a["sources"]))
    print(len(found), "to review")

if __name__ == "__main__": flags() if "--flags" in sys.argv else main()
