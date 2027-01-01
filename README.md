# India Cyber Incident Casebook

A blog about cyber attacks on Indian banks and public services: how they were done, whether AI is behind them, and how to stop them. `data.html` holds the charts and the full list of Indian incidents, with a brief look abroad for comparison.

## Put it online

1. Create a **public** GitHub repository with a `main` branch and add everything in this folder, including `.github`.
2. Open **Settings > Pages** and set **Source** to **GitHub Actions**.
3. Open **Actions > Daily scan and publish** and press **Run workflow**.

The address will be `https://YOUR-NAME.github.io/REPOSITORY-NAME/`. After that it updates every day at about 6:47 am India time. GitHub sometimes starts scheduled runs late.

## What happens each day

`scripts/update.py` reads Google News searches and three security news feeds, then:

- adds matching headlines to `data/news.json`
- adds new models from the main AI labs to `data/models.json`, using the date OpenRouter listed them

It never publishes an organisation as attacked. A person decides that.

## Review possible incidents

    python3 scripts/update.py --flags

This lists organisations that two or more outlets named. If one is real, add it to `data/incidents.json` with proper sources. If not, add its id to `data/rejected.json`.

`status` is `confirmed`, `attempted` or `claimed`. `date` can be `2026-12` when the day is unknown. `region` is `india`, `apac` or `world`. `sector` is `finance`, `government` or `infrastructure`.

`type` and `entry` use the short names listed at the top of `common.js`. Add an `ai` block (`tools`, `role`, `by`) only when a named source says AI was used.

## Update once a month by hand

- `data/trend.json`: the claimed and confirmed ransomware counts, and the bank attack count, from the sites named in it
- `data/apac.json`: attacks by country and month, from FM CyberSecurity (CC BY 4.0, keep the credit on the page)
- `data/gaps.json`: models that investigators named in an attack, with launch and report dates
- `data/patterns.json`, `data/chain.json` and `data/safety.json`: methods and safety advice
- `response.json` holds what the RBI, CERT-In and the government have done
- `trend.json` also holds `india` (attacks in India) and `cap` (longest task AI can do, from METR)

The findings under the timeline compare 2026 with 2025. Rewrite that part of `app.js` when you want them to cover 2027.

## Add a detailed explanation

Add a `case` block to an incident. Bank of Maharashtra is a finished example. Fields: `asOf`, `what`, `how`, `impact`, `timeline`, `unknown`, `defence`. Add `crore` to an incident to show it in the India money table. The "How it happened" link then appears by itself.

## Try it on a computer

    python3 tests/test_update.py
    python3 -m http.server

## Write a new story

1. Copy a file in `stories/`, for example `stories/jio-payments-bank.md`, and give it a short name. The name becomes the web address.
2. Change the lines at the top (`title`, `dek`, `cover`, `caption`, `order`) and the text below. Lower `order` numbers come first on the front page.
3. For a case, set `incident:` to an id from `data/incidents.json`. Sources, "Still unknown" and "What could have stopped it" are filled in from there. Add the id to `STORIES` in `common.js` so the lists link to the story.
4. Save to `main`. The site rebuilds itself. To look first, run `python3 scripts/build.py` and open `index.html` through a local web server.

`cover: count 111 15 aqua` draws 111 squares, 15 to a row. The other colours are `band` and `navy`. Add a 1200 by 630 picture named after the story in `covers/` for link previews.
The checklist questions are in `data/checklist.json`.
