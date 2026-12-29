import os
import json, pathlib, re, sys, unittest
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "scripts"))
import update as u
INC = u.load("incidents.json")
def n(t, p, d="2027-02-10"): return {"title": t, "publisher": p, "url": "https://x.test/" + str(abs(hash(t + p))), "date": d}
def run(items, auto=None, rej=(), today="2027-02-11", inc=INC): return u.scan(items, inc, auto or [], set(rej), [], today)
class T(unittest.TestCase):
    def test_flags_when_two_outlets_agree(self):
        _, a, _ = run([n("HDFC Bank hit by cyberattack, services down", "A"), n("Hackers breach HDFC Bank systems, data breach confirmed", "B")])
        self.assertEqual([(x["org"], x["country"], x["sector"]) for x in a], [("HDFC Bank", "India", "finance")])
    def test_one_outlet_is_not_enough(self):
        self.assertEqual(run([n("HDFC Bank hit by cyberattack", "A")])[1], [])
    def test_known_incident_not_counted_twice(self):
        s = [n("Axis Bank cyber incident: forensic audit begins", p, "2027-01-05") for p in "AB"]; s[1]["title"] += " today"
        self.assertEqual(run(s, today="2027-01-06")[1], [])
    def test_new_attack_months_later_counts(self):
        s = [n("Axis Bank hacked again", "A", "2027-07-01"), n("Axis Bank confirms data breach", "B", "2027-07-01")]
        self.assertEqual(len(run(s, today="2027-07-02")[1]), 1)
    def test_commentary_is_filed_but_not_flagged(self):
        news, a, _ = run([n("RBI warns HDFC Bank on cyberattack risk", "A"), n("Can HDFC Bank be hacked?", "B")])
        self.assertEqual((len(news), a), (2, []))
    def test_unknown_org_from_title_case(self):
        self.assertEqual(u.org_of("Hackers Hit Zenith Coastal Bank In Data Breach", []), "Zenith Coastal Bank")
        self.assertIsNone(u.org_of("Several Private Bank Customers Hacked", []))
    def test_denial_holds_back_a_flag(self):
        s = [n("HDFC Bank reports merchant app glitch; Maybank restricts web banking after cyberattack", "A"), n("HDFC Bank Cyber Incident: What Happened", "B"),
             n("HDFC Bank hacked, say customers", "C"), n("HDFC Bank says no cyber attack after disruption", "D")]
        self.assertEqual(run(s)[1], [])
    def test_joined_headline_and_long_name(self):
        self.assertEqual(run([n("HDFC Bank opens branches; Yes Bank hacked", p) if p == "A" else n("HDFC Bank opens branches; Yes Bank data breach", p) for p in "AB"])[1][0]["org"], "Yes Bank")
        self.assertEqual(u.org_of("Orlando Health Believes Cyberattack That Disrupted Anniston Hospital Is Contained", []), "Anniston Hospital")
    def test_bank_of_names(self):
        for h in ("Bank of Cyprus suspends web banking after suspected cyberattack", "Bank of Cyprus Suspends Web Banking Over Suspected Cyberattack", "Cyberattack Hits Bank of Valletta"):
            self.assertIn(u.org_of(h, []), ("Bank of Cyprus", "Bank of Valletta"), h)
    def test_denied_headline_is_not_published(self):
        ns = [n("HDFC Bank Cyber Incident: What Happened", "A"), n("HDFC Bank says no cyber attack after disruption", "B"), n("Yes Bank hacked", "C")]
        self.assertEqual([x["publisher"] for x in u.publishable(ns, u.KNOWN)], ["B", "C"])
    def test_rejected_stays_out(self):
        s = [n("HDFC Bank hit by cyberattack", "A"), n("HDFC Bank hacked", "B")]
        iid = run(s)[1][0]["id"]; self.assertEqual(run(s, rej=[iid])[1], [])
    def test_second_day_merges(self):
        a = run([n("HDFC Bank hit by cyberattack", "A"), n("HDFC Bank hacked", "B")])[1]
        a = run([n("HDFC Bank ransomware: branches reopen", "C", "2027-02-12")], a, today="2027-02-12")[1]
        self.assertEqual((len(a), len(a[0]["sources"])), (1, 3))
    def test_parse(self):
        x = b'<rss><channel><item><title>Yes Bank hacked - The Hindu</title><link>https://a.b/c</link><pubDate>Tue, 29 Dec 2026 06:00:00 GMT</pubDate><source url="x">The Hindu</source></item><item><title>bad</title><link>javascript:1</link><pubDate>Tue, 29 Dec 2026 06:00:00 GMT</pubDate></item></channel></rss>'
        self.assertEqual(u.parse(x), [{"title": "Yes Bank hacked", "publisher": "The Hindu", "url": "https://a.b/c", "date": "2026-12-29"}])
        with self.assertRaises(ValueError): u.parse(b'<!DOCTYPE a [<!ENTITY x "y">]><rss/>')
    def test_region(self):
        self.assertEqual([u.region_of([x]) for x in ('Pakistan bank loses Rs 5 crore', 'RBI probes Japan hack at Yes Bank', 'Texas bank hacked')], ['apac', 'india', 'world'])
    def test_type(self):
        self.assertEqual([u.type_of(x) for x in ("Ransomware hits X Bank", "Rs 9 crore siphoned from X Bank", "X Bank data breach", "X Bank hacked")], ["ransom", "theft", "data", "undisclosed"])
    def test_models(self):
        ms = u.add_models({"data": [{"id": "openai/gpt-9", "name": "OpenAI: GPT-9", "created": 1801000000}, {"id": "openai/gpt-9:free", "name": "x", "created": 1801000000}, {"id": "openai/old", "name": "Old", "created": 1700000000}]}, u.load("models.json"))
        self.assertEqual([m["name"] for m in ms if m.get("auto")], ["GPT-9"])
    def test_data_is_valid(self):
        self.assertEqual(len({i["id"] for i in INC}), len(INC))
        for i in INC:
            self.assertRegex(i["date"], r"^\d{4}-\d\d(-\d\d)?$"); self.assertIn(i["sector"], u.SECTOR)
            self.assertIn(i["status"], ("confirmed", "attempted", "claimed")); self.assertTrue(i["sources"]); self.assertIn("type", i); self.assertIn("entry", i); self.assertIn(i["region"], ("india", "apac", "world"))
            for s in i["sources"]: self.assertTrue(s["url"].startswith("https://"))
class Stories(unittest.TestCase):
    def test_every_story_builds_and_its_links_exist(self):
        import re, sys, tempfile
        root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        sys.path.insert(0, os.path.join(root, "scripts"))
        import build
        with tempfile.TemporaryDirectory() as d:
            ms = build.build(d); made = set(os.listdir(d))
            for f in made:
                page = open(os.path.join(d, f), encoding="utf-8").read()
                self.assertNotIn("{{", page)
                for u in re.findall(r'href="([a-z0-9-]+\.html)', page): self.assertIn(u, made, f)
            for m in ms: self.assertTrue(os.path.exists(os.path.join(root, "covers", m["slug"] + ".png")), m["slug"])
            js = open(os.path.join(root, "common.js"), encoding="utf-8").read()
            for iid, slug in re.findall(r'"(20[\w-]+)": "([\w-]+)"', js): self.assertEqual({m["slug"]: m.get("incident") for m in ms}[slug], iid)

if __name__ == "__main__": unittest.main()
