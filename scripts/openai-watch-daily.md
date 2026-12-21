# OpenAI Watch: the daily run

The tracker at `openai-watch/` (served at https://lovespark.love/openai-watch/) is kept by one run a day, at about
09:00 Europe/Helsinki. This file is the whole procedure. It is written so an agent with no other context can do the
run from a clean checkout of this repository.

What Joona asked for (2026-12-06): "I want openai updates and the negative sentiment from the community", and "we
should also note that Claude and anthropic have better models & usage".

## The rules that matter most

1. Nothing goes on the page that you did not read on the source page in this run. A search result is a lead, not a
   source. Never invent a detail, a number, a date, a quotation or a link.
2. Summaries are your own words, one to three sentences. No long passages copied from a source.
3. Edit only `openai-watch/src/updates.js`. The validator's `--stamp` option then writes the cache key into
   `openai-watch/index.html`; make no other change to that file. Any change to the page's HTML, CSS or script is a
   separate job with the full layout checks, not part of the daily run.
4. Never delete a historical entry unless the source itself published a correction.
5. If a source cannot be read, say so in the report and leave `verifiedAt` alone for that run. A check that did not
   happen is not recorded as a check.
6. The comparison is written by Claude, an Anthropic model. It must keep the rows OpenAI wins and say who compiled
   it. Say what the sources say, including when they change against Claude.

## Steps

1. `git checkout main && git pull --ff-only`. Read the top of `openai-watch/src/updates.js`: `verifiedAt` is the
   date of the last check, and the newest entries show where the ledger stops.
2. **Official updates.** Read these nine pages for everything dated after `verifiedAt` (a plain `curl -sL` with a
   browser User-Agent returns all of them):
   - https://help.openai.com/en/articles/6825453-chatgpt-release-notes
   - https://help.openai.com/en/articles/9624314-model-release-notes (model launches and retirement dates)
   - https://developers.openai.com/api/docs/changelog
   - https://developers.openai.com/api/docs/deprecations (the two tables of shutdown dates; an entry takes the
     row's notice date)
   - https://learn.chatgpt.com/docs/changelog (Codex and the ChatGPT apps: add model, plan, limit, data-handling
     and security changes; leave out routine CLI and app version notes)
   - https://help.openai.com/en/articles/10128477-chatgpt-enterprise-and-edu-release-notes and
     https://help.openai.com/en/articles/11391654-chatgpt-business-release-notes (add sign-in, identity, data
     residency and model-access changes that the ChatGPT release notes do not already carry)
   - https://openai.com/news/ (open each post you plan to cite, at `https://openai.com/index/<slug>/`)
   - https://openai.com/safety-alignment/misalignment-reports/ (dated safety and misalignment disclosures)
   - https://status.openai.com/ and https://status.openai.com/history

   If OpenAI opens another page of dated updates, add it to this list in the same run and say so in the report.
   The first version of this list had four pages and missed the model retirement notices for five weeks.

   Add meaningful releases, patches, retirements and security or safety disclosures to `updates`, newest first.
   Each entry: a new unique `id`, the source's own `date`, `type` (`release`, `patch`, `deprecation`, `security`),
   `channel` (`ChatGPT`, `API`, `Codex`, `Models`, `News`), `title`, `summary`, `tags`, and at least one link on an
   official OpenAI host. Leave out hiring news, customer stories and research essays with no product or safety
   change.
3. **Status.** Set `statusSnapshot` from the status page as it is now: `label` (for example "All systems
   operational" or "Two incidents being monitored") and one state per component. States, never uptime percentages.
4. **Community criticism.** Look for what users and the press are unhappy about since the last check:
   - Hacker News: `https://hn.algolia.com/api/v1/search_by_date?query=OpenAI&tags=story&numericFilters=points>150`,
     then `https://hn.algolia.com/api/v1/items/<id>` for the thread. Link it as
     `https://news.ycombinator.com/item?id=<id>`.
   - OpenAI forum: `https://community.openai.com/top.json?period=weekly`, then
     `https://community.openai.com/t/<id>.json` for a thread (posts, views, dates, staff replies).
   - Press that reports user backlash, when a thread leads to it.
   - Reddit and X usually refuse automated fetches. If you could not open a post, do not cite it.

   Add a card to `communityReports` only for a complaint with real weight (a large thread, several separate
   threads, or press coverage), newest first. Give it a `status` that says how solid it is ("Unconfirmed community
   signal", "Change acknowledged by OpenAI", "Community campaign", "Press reports and community reaction"). State
   point, comment and post counts as you read them. Say what is not proven, and include the other side when there
   is one. Update the counts on a card already there if the thread has grown a lot. A new host must be added to
   `communityHosts` in `scripts/validate_openai_watch.mjs`, after you have read the page.
5. **Comparison with Claude.** On Mondays, and on any day either company ships a flagship model or changes plan
   allowances or prices, re-read every source linked in `comparison.rows` and update the figures, the `lead`
   (`anthropic`, `openai`, `mixed`, `unknown`), the `summary` and `checkedAt`. If the flagship changes, change
   `comparison.models`. A row whose source has gone or no longer shows the figure is removed, not guessed.
6. Set `verifiedAt` to today's date in Europe/Helsinki.
7. **Stamp and check.** All of these must pass:
   ```bash
   node --check openai-watch/src/updates.js
   node scripts/validate_openai_watch.mjs --stamp
   ```
   `--stamp` sets the `?v=` key of `updates.js` in `openai-watch/index.html` to the file's content hash. The CDN
   keeps scripts for 4 hours per URL, so without a new key visitors keep the old data; the validator fails when
   key and file do not match. Then confirm every link you added returns HTTP 200.
8. **Publish.** If `updates.js` changed and the checks passed: stage only `openai-watch/src/updates.js` and
   `openai-watch/index.html` (and the validator, if you added a host), commit as
   `OpenAI Watch: <date>, <n> updates, <n> community reports` with the commit identity
   `215574532+Joona-t@users.noreply.github.com`, and `git push origin main`. Never force-push. If nothing changed
   except the date, still commit the new `verifiedAt` so the page shows the check happened. If a check fails, fix
   the data; if it cannot be fixed, push nothing and report why.
9. **Confirm what visitors get.** A few minutes after the push, fetch `https://lovespark.love/openai-watch/`, read
   the `?v=` key on its `updates.js` line, and fetch `https://lovespark.love/openai-watch/src/updates.js?v=<that
   key>`. It must carry today's `verifiedAt` and an entry you added. Fetching `updates.js` with any other query
   string proves nothing about the page.
10. **Report** in the thread: entries added (titles), community cards added or updated, whether the comparison was
    re-read, the validator's line, the commit hash, and anything you could not read. End with the report: nobody is
    reading the thread while it runs, so ask no question, and do not create or change any schedule.

## What the page does with the data

- The header chip shows `verifiedAt` and turns to "Updates late" when it is more than 3 days old. The page makes no
  promise about how often it is checked, and the validator fails on words that would ("daily", a clock time,
  "live").
- The six newest community cards show first; the rest are behind a button.
