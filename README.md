# Cyber Attack Register

A public page that counts cyber incidents at banks and public services in India and worldwide, beside AI model launches.

## Put it online

1. Create a **public** GitHub repository with a `main` branch and add everything in this folder, including `.github`.
2. Open **Settings > Pages** and set **Source** to **GitHub Actions**.
3. Open **Actions > Daily scan and publish** and press **Run workflow**.

The address will be `https://YOUR-NAME.github.io/REPOSITORY-NAME/`. After that it updates every day at about 6:47 am India time. GitHub sometimes starts scheduled runs late.

## What happens each day

`scripts/update.py` reads Google News searches and three security news feeds, then:

- adds matching headlines to `data/news.json`
- flags a possible incident in `data/auto.json` when two or more outlets name the same organisation. These show as hollow squares marked "not reviewed"
- adds new models from the main AI labs to `data/models.json`, using the date OpenRouter listed them

Stories about one organisation within 30 days count as one incident. The scanner matches words, so it will make mistakes. Review its flags.

## Review a flagged incident

- **Real:** add an entry to `data/incidents.json` in the same shape as the others. The flag disappears on the next run.
- **Wrong:** add its `id` to the list in `data/rejected.json`.

`status` is `confirmed`, `attempted` or `claimed`. `date` can be `2026-12` when the day is unknown. `region` is `india`, `apac` or `world`. `sector` is `finance`, `government` or `infrastructure`.

`type` and `entry` use the short names listed at the top of `common.js`. Add an `ai` block (`tools`, `role`, `by`) only when a named source says AI was used.

## Update once a month by hand

- `data/trend.json`: the claimed and confirmed ransomware counts, and the bank attack count, from the sites named in it
- `data/apac.json`: attacks by country and month, from FM CyberSecurity (CC BY 4.0, keep the credit on the page)
- `data/gaps.json`: models that investigators named in an attack, with launch and report dates
- `data/patterns.json`, `data/chain.json` and `data/safety.json`: methods and safety advice
- `trend.json` also holds `india` (attacks in India) and `cap` (longest task AI can do, from METR)

The findings under the timeline compare 2026 with 2025. Rewrite that part of `app.js` when you want them to cover 2027.

## Add a detailed explanation

Add a `case` block to an incident. Bank of Maharashtra is a finished example. Fields: `asOf`, `what`, `how`, `impact`, `timeline`, `unknown`, `defence`. Add `crore` to an incident to show it in the India money table. The "How it happened" link then appears by itself.

## Try it on a computer

    python3 tests/test_update.py
    python3 -m http.server
