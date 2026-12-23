# Prepify

**Search any company and get its interview process, reported questions with answers, and candidate experiences in one structured page, with a source on every item.**

Type a query the way you would on Google, for example `Target Corporation interview questions`. Prepify works out the company, role and what you want, then shows the results as one box per source site. Click a box to see everything from that site inside Prepify: questions, their answers, reviews, and the pages they came from.

## Privacy by design: no database

- The server is **stateless**. It only parses search queries and handles optional sign-in. It stores nothing.
- Everything you pull, write or tick goes straight into **your own browser, on your computer** (IndexedDB), and stays there until you delete it or sign out. That includes practice answers, briefs, checklist progress, the job description and, if you added one, your resume text and its analysis.
- The home page lists **your companies**, with a button to continue and a button to delete each one. **Delete all saved prep** in the side panel removes everything at once.
- **Signing out erases your saved prep** from that browser, in every open Prepify tab. Do this on a shared computer. If your sign-in only runs out (you closed the browser, or Prepify restarted), your prep stays saved but hidden until you sign in with the same Google account. Another Google account never sees it.
- It is saved in one browser only and is not backed up: clearing the browser's site data removes it too. Use **Download PDF** to keep a copy.
- Prepify never sees your Glassdoor or AmbitionBox password. The extension reads those sites through your own Chrome, where you are already signed in.

## Two modes

| | Guest (no account) | Signed in with Google |
| --- | --- | --- |
| Search and query understanding | yes | yes |
| Links to Glassdoor, AmbitionBox and Google for the company | yes | yes |
| Pull questions, answers and reviews into Prepify | no | yes |
| Source boxes, per-site view with answers, merged report | no | yes |
| What Prepify keeps about you | nothing after you close the tab | your name and email in a session cookie, until you sign out or close the browser; your prep in your own browser, until you delete it or sign out |

Signing in with Google only identifies you to Prepify. It can't log you in to Glassdoor or AmbitionBox, because Google sign-in tokens only work for the app they were issued to. That's why the extension uses your existing Chrome sessions for those sites.

## Run it

```bash
pip install -r requirements.txt
python app.py                      # opens http://localhost:5000 in your browser
```

Google sign-in works out of the box: Prepify's client ID is built in.

### Use your own Google sign-in client (optional)

1. In Google Cloud Console, go to **APIs & Services → Credentials → Create credentials → OAuth client ID** and choose **Web application**.
2. Add `http://localhost:5000` as an authorised JavaScript origin.
3. Copy `.env.example` to `.env` and set `GOOGLE_CLIENT_ID` (it overrides the built-in one), plus any long random `PREPIFY_SECRET` so sign-ins survive restarts. `.env` is git-ignored, and no client secret is needed. Then run `python app.py`.

### Load the extension (needed for pulling)

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `extension/` folder. After an update, click the reload icon on the card.
3. In the same Chrome, sign in to Glassdoor and AmbitionBox once.

When you click a source box, the extension opens that site in a background tab and finds the company's interview page. It opens at most three pages per site, with no pagination or crawling. It reads the questions, answers and reviews, hands them to your Prepify tab and closes the background tab. You can also click **Save to Prepify** on any page you're viewing, or right-click selected text.

## Sources

| Source | How Prepify reads it | What you get |
| --- | --- | --- |
| Official careers page | Prepify server fetches the company's public careers or campus page (robots.txt respected, nothing stored). Known for major Indian recruiters; for other companies you paste the link once | Eligibility, selection process, test pattern: the ground truth |
| Glassdoor | Extension, in your own signed-in Chrome | Interview experiences, questions, answers |
| AmbitionBox | Extension | Experiences with rounds, questions, answers, tips |
| Indeed | Extension (same login as Glassdoor); tries the company page directly if search has no link | Interview experiences and questions |
| GeeksforGeeks | Extension: searches "<company> interview experience" and reads up to 4 articles | Round-by-round write-ups, questions, tips |
| Naukri Code360 | Extension: the company's interview-experience list, then up to 4 experiences | Round-by-round experiences with problems asked |
| PrepInsta | Extension: site search, then up to 4 company pages (interview questions, recruitment process) | Questions with answers, recruitment process |
| LeetCode Discuss | Extension: interview-experience posts mentioning the company | Candidate write-ups, coding questions |
| Reddit | Extension reads old.reddit.com search and up to 4 threads (no setup). If `REDDIT_CLIENT_ID` is set, the official API on the Prepify server is used instead | Threads with the original post and top comments |
| LinkedIn | Links only | LinkedIn doesn't allow automated reading, so Prepify only links to posts |

### Optional: Reddit official API

1. Go to https://www.reddit.com/prefs/apps, click **create another app** and choose **installed app**. Use `http://localhost:5000` as the redirect URI; it isn't used.
2. Copy the client ID, the short string under the app name, into `.env` as `REDDIT_CLIENT_ID=...`, then restart Prepify. No secret and no Reddit login are needed. Results go straight to your browser and the server stores nothing.

## Search understanding

Prepify reads a query the way a person would and shows what it understood as chips under the search bar (**Edit** fixes any of them):

| Piece | Examples |
| --- | --- |
| Company | aliases (`jp morgan` → JPMorgan Chase, `cts` → Cognizant, `infy` → Infosys), typos (`accenure` → Accenture), legal suffixes dropped (`Pvt Ltd`) |
| Role | `SDE 2` → SDE-2, `ASE`, `TCS Ninja`, `GenC Next`, `senior data scientist`, `for the data analyst role` |
| Level and experience | `fresher`, `off campus`, `intern`, `3 years experience`, `2 yoe` |
| Location and year | `bangalore` → Bengaluru, `gurgaon` → Gurugram, `2025` |
| Rounds | online assessment / NQT, aptitude, coding, technical, system design, machine coding, managerial, HR, behavioural, GD, case study |
| Topics | SQL, Java, React, Kafka... (about 80 skills) |

What you search for decides the order of the results: questions for that role, round or topic come first. Nothing is hidden because of it.

You can also write it explicitly: `company:"Target" role:"Data Analyst" interview questions`.

## Job description analysis

Click **Add job description** on the home page, the results page or the side panel. Paste the JD or upload it (PDF, DOCX or TXT), and optionally add your resume. Prepify analyses it on the server, sends the result back and keeps nothing; the text and the result are saved in your browser like everything else. Works in guest mode too, where they are gone when you close the tab.

The JD page has these tabs:

- **Overview:** role, seniority, experience, work mode, location, salary, education, academic cut-offs, bond, shifts, plus the responsibilities, requirements and nice-to-haves.
- **Skills:** every skill the JD asks for, marked required, nice to have or expected (DSA and OOP for engineering roles, SQL for data roles), with the JD line it came from and what to revise.
- **Likely rounds:** predicted from the role family, seniority and skills, each with the reason and what to focus on, next to the rounds candidates actually reported.
- **Prep plan:** skills ordered by what the JD stresses and what was actually asked, with a checklist of topics (progress is saved), the company's reported questions and practice questions with LeetCode or GeeksforGeeks links.
- **Matching questions:** the pulled questions that touch the JD's skills, grouped by skill. Question cards everywhere get a *JD* tag and a *Matches your JD* filter.
- **Resume match:** the share of required and expected skills your resume shows, what's missing, and talking points.
- **Questions to ask:** questions for the interviewer built from the JD, plus resume keywords.

The JD analysis is also the first section of the PDF.

## AI assist (optional)

With a Groq API key in `.env` (`GROQ_API_KEY=...`, then restart), signed-in users can turn on **AI assist**. The work is done by `openai/gpt-oss-120b` (set `PREPIFY_AI_MODEL` to change it). It stays off until the user reads what it sends and turns it on, and it can be turned off any time in the side panel.

- **Tidy pulled questions** (on the faster `openai/gpt-oss-20b`, `PREPIFY_AI_FAST_MODEL`, about 100 questions in under 10 seconds): fixes messy scraped text, hides things that aren't questions, merges the same question asked in different words across sources, and tags each question by subject, round and difficulty. This runs automatically for new questions while AI assist is on, and **Original results** always keeps the text as it was pulled.
- **Read any job description:** a deeper reading of pasted or uploaded JDs. It fills the same tabs as the standard reading and adds a *Worth checking* list (bond, shifts, missing salary and so on). Anything the AI leaves empty, and the round predictions when the JD states no process, come from the standard reading. If the AI is unavailable, the standard reading is used. Scanned PDFs and photos still need pasting, because there is no vision model on this provider.
- **Understand any search:** when the standard parser can't find the company or has to guess, the AI reads the search (typos, descriptions, unusual wording).
- **Prep content (on a click, cost shown):** a company brief with a source on every point, model answers for questions that came without one, and a deeper resume match.
- **Practise answering:** every question card has **Practise answering**. Write your answer and get feedback the way the interviewer would give it: a verdict and score, what worked, what to fix, a stronger answer and the likely follow-up (about 1K tokens).
- **Mock interview:** five pulled questions, the most reported first and mixed across subjects, one at a time, then a summary with the answers to practise again.
- **Ask about your results:** ask anything ("what do they ask in the technical round?"). The answer comes only from the experiences and questions you pulled, with a clickable source on every point (about 3K tokens).

**Tokens are spent once:**
- every AI result is remembered in `.prepify-ai-cache.json` next to the app, so asking again, reloading or opening another tab costs nothing, even after a restart. Results built from your resume or your practice answers stay in memory only;
- questions and model answers are remembered one by one, so a new batch pays only for the questions not seen before;
- the same request arriving twice at once (a double click, two tabs) is sent once;
- duplicate checks send the AI only the known questions that share words with the new ones;
- the instructions are fixed text (the company and role travel with the data), and prompts carry compact data.

A request that needed no new AI call doesn't count against the daily limit.

**Prompt injection screening:** scraped questions, JDs and searches are first checked by Llama Prompt Guard 2 (`meta-llama/llama-prompt-guard-2-22m`). Text that tries to give the AI instructions is never sent to it: a flagged question is kept as pulled, a flagged JD gets the standard reading, and a flagged search uses the standard parser.

The questions, JD and searches are sent to Groq's API and the results come straight back. The resume is sent only for the deeper resume match, and a practice answer only when you ask for feedback on it. Nothing is stored on any server. As of December 2026, [Groq's free plan](https://console.groq.com/docs/rate-limits.md) allows 10 requests a minute, 100 requests a day and 8,000 tokens a minute for each of the two AI models. Prepify stays under those limits: it makes at most 9 requests a minute (`PREPIFY_AI_RPM`) and 95 a day (`PREPIFY_AI_RPD`) to each model, gives each person 60 AI requests a day (`PREPIFY_AI_DAILY_LIMIT`), sends questions in batches of 40, and waits and retries when Groq asks it to. When a limit is reached, or the safety check has used up its own allowance, AI actions are refused with a message that says so, and everything except AI keeps working. All AI code is in `ai.py`.

## Using results

- **Clean presentation:** site text is tidied before display and in the PDF. Leftover page clutter ("Helpful", "Read more", "Answer question") is removed, run-together steps become numbered lists, bullets become lists, very long text is split into paragraphs, and repeated paragraphs are dropped.
- **Practice links:** coding and SQL questions link to the matching LeetCode problem for common classics, otherwise to a LeetCode or GeeksforGeeks search.

- **Company pages:** one row under the company name opens each page. Every page has its own address, so back, forward and refresh work.
  - **Refined results** opens once something is pulled: the interview process, then every question and experience in one clean format, in a box per provider ("Glassdoor · 13 results").
  - **Providers** sit above every page: one box per site with what it gave, how a running pull is going, and one button to pull, retry, sign in or add a link. Open a box to read that site.
  - **Original results** is what each provider gave, before any tidying or merging, one provider at a time. With nothing pulled yet, the first results take you to Refined results unless you chose a page yourself.
  - **Company brief**, **Practise** and **Ask** are the AI tools.
- **Refined results:**
  - *Interview process:* the rounds candidates reported, in order, with how many experiences mention each one. It says so when there are few reports or when they disagree, and never fills in a round nobody reported.
  - *Questions:* each question once, listed under the site where it ranks best and marked "Also on" for the others (each linked to the original page), with every answer. What fits your search comes first, then what was reported most, then the most recent, then questions with an answer. Each card says why it is there. Pick a provider to see everything it has, or filter by subject, by round or by typing; the number on a filter is the number of results it lists.
  - *Experiences* work the same way. **Best first** drops the provider boxes and ranks everything together.
  - One line says how many questions were tidied, merged as repeats or left out. `/` moves to the search bar from anywhere.
- **Source page:** tabs for *Experiences*, *Questions & answers*, *Discussions*, *Reviews* and *Source pages*, with filters by outcome or subject, a switcher between sources and **All providers** to go back.
- **Download PDF:** everything refined (the process and questions in the same order as on Refined results, then each source's experiences and reviews), one source from its page, or the company brief on its own (**Download brief PDF**). Every PDF has the same design: a cover with the key numbers and clickable contents, each part on its own page, and page numbers. It is built in your browser.
- **No duplicates:** pulling again, retrying, or the same page reached by two links never adds an item twice. Questions, answers, reviews and experiences are matched ignoring numbering, case, spacing and punctuation, and a repeat only adds what is new, such as another answer or a longer text. A source already being pulled isn't started a second time.

## Sharing Prepify (Windows app)

Prepify's Google sign-in client ID is built into `app.py`, so the people you share it with don't need Google Cloud, a `.env` file or any setup.

**Build it (you, once per release):**

```
pip install -r requirements.txt pyinstaller
python build_exe.py
```

This rebuilds the **`desktop_app/`** folder (also zipped to `dist/Prepify-windows.zip`, about 32 MB):

| File | What it is |
| --- | --- |
| `Prepify.exe` | The app. Double-click to start; needs no Python or anything else installed |
| `extension/` | The Prepify Capture extension: `chrome://extensions` → Developer mode → Load unpacked → this folder |
| `prepify-settings.txt` | Where each user puts their own Groq API key (shipped empty) |
| `HOW-TO-USE.txt` | Step-by-step guide for the person you share it with |

Share the folder or the zip. Your `.env` is not included, so your Groq key stays with you; a test checks that the shipped settings file never carries a key.

**What the people you share it with do:** unzip it and double-click `Prepify.exe`. A console window opens (closing it stops Prepify) and their browser opens Prepify at `http://localhost:5000`. Guest mode works straight away. To pull sources they sign in with their own Google account and load the extension once (`chrome://extensions` → Developer mode → Load unpacked → `extension`). On first start Prepify shows a welcome from gang F-205 that asks their name and Gmail (sent once to the team's Supabase list), then asks for their own free Groq key, checks it and saves it in `prepify-settings.txt`. They can also paste it into that file themselves. `HOW-TO-USE.txt` walks them through all of this.

**Things to know:**

- **Google sign-in for other people:** the OAuth consent screen is published (*In production*, *External*), so anyone with a Google account can sign in. Prepify asks only for the basic sign-in scopes (name, email), which don't need Google's app review. Every copy runs at `http://localhost:5000`, the origin registered for the client.
- **User list (Supabase):** run `supabase/prepify_users.sql` once in the Supabase SQL editor, then put the project URL and the anon / publishable key in `setup_local.py` (`DEFAULT_SUPABASE_URL`, `DEFAULT_SUPABASE_KEY`) before building, or in `.env` as `SUPABASE_URL` / `SUPABASE_KEY` for a developer copy. The table only accepts new rows from that key; you read the list in the Supabase dashboard.
- **Port 5000 is fixed.** Google sign-in (`http://localhost:5000` is the authorised JavaScript origin) and the extension are both set up for it. If another program holds the port, Prepify says so. If Prepify is already running, starting it again just opens the browser.
- **Don't build your Groq key into the app.** Anything inside the `.exe` can be extracted and your allowance used by others. Each person adds their own key.
- **Windows SmartScreen** warns about unsigned apps ("More info" → "Run anyway"). Code-signing the `.exe` removes the warning.
- **Smart App Control** (some Windows 11 PCs) can block an unsigned app outright: there is no "Run anyway" and the message mentions Smart App Control. [Windows has no way to allow a single app](https://support.microsoft.com/en-us/windows/security/threat-malware-protection/smart-app-control-frequently-asked-questions), so that PC can't run `Prepify.exe` as it is. Ask Animesh, or run Prepify from source with Python ([Run it](#run-it)).
- The `.exe` runs on Windows only. Build on a Mac with the same command for a Mac version.
- Running from source: `python app.py` now uses the waitress server and opens the browser. Set `PREPIFY_DEBUG=1` in `.env` for Flask's auto-reloading development server.

## Project layout

| Path | What it is |
| --- | --- |
| `app.py` | Flask routes: `/api/parse`, `/api/jd`, `/api/ai/*`, Google sign-in (`/api/auth/*`), official pages and Reddit; no database |
| `ai.py` | AI assist (Groq: gpt-oss-120b and gpt-oss-20b, screened by Prompt Guard 2): tidying, JD and search reading, brief, model answers, resume match, answer feedback and questions about results; the token budget and the results cache |
| `query_parser.py` | Understanding search queries: company, role, level, location, rounds, topics |
| `jd.py`, `skills.py` | Job description and resume analysis, and the skills list with revision topics and practice questions |
| `tests/` | `python -m pytest tests` |
| `templates/search.html`, `static/search.*`, `static/jd.js`, `static/ai.js` | Search home page, results pages, JD page, AI assist |
| `static/store.js` | Saved prep: keeps it in the browser (IndexedDB), separately for each account, and in step between tabs |
| `static/curate.js` | Refined results: merges the same question across sources, ranks questions, groups them by provider, and sums up the reported rounds |
| `static/prep.js`, `static/practice.js`, `static/pdf.js` | Brief, model answers and resume match; practice, mock interviews and questions about results; PDF export |
| `extension/` | Prepify Capture Chrome extension (Manifest V3) |
| `build_exe.py`, `packaging/` | Builds the shareable Windows app into `desktop_app/` (and `dist/Prepify-windows.zip`), with its user guide and settings file |
| `desktop_app/` | The ready-to-share folder: `Prepify.exe`, `extension/`, `prepify-settings.txt`, `HOW-TO-USE.txt` |
| `setup_local.py`, `static/setup.js`, `supabase/` | First run: the welcome (name and Gmail to Supabase) and the user's own Groq key |

## Data sources and terms

Glassdoor and AmbitionBox don't allow automated scraping, and neither offers a public API. Prepify doesn't crawl them from a server. The extension reads only the pages you ask for, in your own browser, and the data never leaves your machine. A public, multi-user version would need licensed data or other permitted sources.
