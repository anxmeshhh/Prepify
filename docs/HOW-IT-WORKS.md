<p align="center">
  <a href="../README.md"><img alt="Home" height="36" src="https://img.shields.io/badge/Home-1f6feb?style=for-the-badge" /></a>
  <a href="SETUP.md"><img alt="Setup" height="36" src="https://img.shields.io/badge/Setup-1f6feb?style=for-the-badge" /></a>
  <a href="HOW-IT-WORKS.md"><img alt="How it works" height="36" src="https://img.shields.io/badge/How%20it%20works-fab283?style=for-the-badge" /></a>
  <a href="SECURITY.md"><img alt="Security" height="36" src="https://img.shields.io/badge/Security-1f6feb?style=for-the-badge" /></a>
  <a href="HELP.md"><img alt="Help" height="36" src="https://img.shields.io/badge/Help-1f6feb?style=for-the-badge" /></a>
</p>

# How Prepify works

1. **You search** a company and role, for example `Accenture data analyst interview questions`.
2. **You click Pull.** The Prepify extension opens that company's pages in your own Chrome, reads the questions and experiences, and closes them again.
3. **Prepify cleans them up.** Repeated questions are merged, then grouped by site, with a link to where each one came from.
4. **You prepare.** Read the answers, add your job description, practise, or download everything as a PDF.
5. **It stays with you.** Your prep is saved in your own browser until you delete it or sign out.

## What it looks like

These pictures use made-up sample data.

**Results:** every site in its own box, with what it gave, and the interview rounds below.

![Overview with one box per site, the key facts, skills and interview rounds](results.png)

**Questions:** repeats are merged, with answers and filters.

![List of interview questions with answers and filters](questions.png)

**Job description:** paste one to see the key facts, skills to focus on and likely rounds.

![Job description page with key facts, skills and likely rounds](job-description.png)

## Where results come from

| Read by Prepify | Link only |
| --- | --- |
| Glassdoor, AmbitionBox, Indeed, GeeksforGeeks, Code360, PrepInsta, LeetCode, Reddit, official careers pages | LinkedIn |

Glassdoor and AmbitionBox don't allow automated scraping. The extension opens only the pages you ask for, in your own Chrome, and Prepify is meant for personal interview prep. A public, hosted version would need licensed data or other permitted sources.

## AI features (optional)

They run on your own free Groq key: tidier questions, a company brief, model answers, feedback on your practice answers, mock interviews and a resume match.

## Coming next

**Planned for 31 January 2027:** new sources for previously asked online assessment (OA) questions, company by company, connected through the Prepify extension.

## For developers

Prepify is a Flask app with a plain JavaScript front end and a Chrome extension. The other settings are explained in `.env.example`.

| Folder | What is in it |
| --- | --- |
| `src/` | The app: Python code, web pages (`templates/`) and styles, scripts and pictures (`static/`) |
| `extension/` | The Chrome extension |
| `desktop_app/` | The ready-to-use Windows app |
| `packaging/` | Builds the Windows app |
| `tests/` | Automatic checks |
| `docs/` | These pages and their pictures |

```bash
python -m pip install -r requirements.txt pytest pyinstaller
python -m pytest tests        # run the tests
python packaging/build_exe.py  # rebuild desktop_app/ (deletes the old folder, with any key saved in it)
```

---

<p align="center">
  <a href="../README.md"><img alt="Home" height="36" src="https://img.shields.io/badge/Home-1f6feb?style=for-the-badge" /></a>
  <a href="SETUP.md"><img alt="Setup" height="36" src="https://img.shields.io/badge/Setup-1f6feb?style=for-the-badge" /></a>
  <a href="HOW-IT-WORKS.md"><img alt="How it works" height="36" src="https://img.shields.io/badge/How%20it%20works-fab283?style=for-the-badge" /></a>
  <a href="SECURITY.md"><img alt="Security" height="36" src="https://img.shields.io/badge/Security-1f6feb?style=for-the-badge" /></a>
  <a href="HELP.md"><img alt="Help" height="36" src="https://img.shields.io/badge/Help-1f6feb?style=for-the-badge" /></a>
</p>
