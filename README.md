# Prepify

**Search any company and see its interview rounds, reported questions and candidate experiences on one page, with a link to the source of each one.**

![Prepify home page](docs/home.png)

- **One search, many sites:** Glassdoor, AmbitionBox, Indeed, GeeksforGeeks, Code360, PrepInsta, LeetCode, Reddit and official careers pages.
- **Clean results:** repeated questions are merged, then grouped by site.
- **Job description check:** paste a job description to see its skills, likely rounds and a prep plan.
- **AI help (optional):** model answers, practice feedback and mock interviews.
- **Private:** there is no database. What you save stays in your own browser.

## Install

You need Google Chrome on a computer.

### 1. Start Prepify

**Windows (no Python needed)**

1. On this page, click **Code → Download ZIP**, then unzip it.
2. Open the `desktop_app` folder and double-click **`Prepify.exe`**.
3. If Windows warns you, click **More info → Run anyway**. The app isn't code-signed, so Windows doesn't recognise it.

<a id="run-it"></a>
**Mac, Linux, or if Windows blocks the app** (needs [Python](https://www.python.org/downloads/) and [Git](https://git-scm.com/downloads))

```bash
git clone https://github.com/anxmeshhh/Prepify.git
cd Prepify
python -m pip install -r requirements.txt
python app.py
```

On Mac and Linux, you may need to type `python3` instead of `python`.

Prepify opens at **http://localhost:5000**. Keep its black window (or terminal) open while you use it.

### 2. Add the Chrome extension

The extension brings results from the sites into Prepify. You add it once.

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the `extension` folder. With the Windows app, use the one inside `desktop_app`.
4. Reload the Prepify tab.

### 3. Search

1. Sign in with Google (top right).
2. Search, for example `Accenture data analyst interview questions`.
3. Click **Pull all sources**. If a site asks you to sign in, do that in the same Chrome.

Signing out of Prepify erases your saved prep from that browser.

## API setup

You can skip this section. Everything except the AI features works without a key.

### Groq key (free, for the AI features)

1. Sign in at [console.groq.com/keys](https://console.groq.com/keys).
2. Click **Create API key** and copy the key.
3. Paste it into the box Prepify shows when it starts. Prepify checks it and saves it on your computer.
4. Turn on **AI assist** in Prepify.

You can also add the key by hand, then restart Prepify:

| How you run it | Where the key goes |
| --- | --- |
| `Prepify.exe` | `prepify-settings.txt`, next to the app |
| `python app.py` | `.env` (copy `.env.example` to make it) |

In both files, the line is `GROQ_API_KEY=your_key`. Keep your key private: never share or upload a file that has it.

With AI assist on, your searches, pulled questions and job descriptions are sent to Groq. Your resume is sent only for the AI resume match, and a practice answer only when you ask for feedback on it.

### Google sign-in

Nothing to set up. It works as long as you open Prepify at `http://localhost:5000`.

## If something goes wrong

| Problem | What to do |
| --- | --- |
| Windows blocks the app and there is no **Run anyway** | [Run it with Python](#run-it) instead |
| "Port 5000 is being used by another program" | Close that program, then start Prepify again |
| Sites don't pull | Check that the extension is on, then reload the Prepify tab |
| Google sign-in fails | Use `http://localhost:5000` and turn off any VPN |

**Updating the Windows app:** download the ZIP again, copy your old `prepify-settings.txt` into the new `desktop_app`, then remove the old extension in Chrome and load the one from the new folder. Don't sign out first, or your saved prep is erased.

## For developers

Prepify is a Flask app with a plain JavaScript front end and a Chrome extension. The other settings are explained in `.env.example`.

```bash
python -m pip install pytest pyinstaller
python -m pytest tests        # run the tests
python build_exe.py           # rebuild desktop_app/ (deletes the old folder, with any key saved in it)
```

## Data sources

Glassdoor and AmbitionBox don't allow automated scraping. The extension opens only the pages you ask for, in your own Chrome, and Prepify is meant for personal interview prep. A public, hosted version would need licensed data or other permitted sources.

## License

[MIT](LICENSE)
