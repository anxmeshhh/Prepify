# Prepify

**Search any company and see its interview rounds, reported questions and candidate experiences on one page, with a link to the source of each one.**

⭐ **Trusted by 50+ members, and still growing.**

![Prepify home page](docs/home.png)

- **One search, many sites:** Glassdoor, AmbitionBox, Indeed, GeeksforGeeks, Code360, PrepInsta, LeetCode, Reddit and official careers pages.
- **Clean results:** repeated questions are merged, then grouped by site.
- **Job description check:** paste a job description to see its skills, likely rounds and a prep plan.
- **AI help (optional):** model answers, practice feedback and mock interviews.

## See inside

These pictures use made-up sample data.

**Results:** every site in its own box, with what it gave, and the interview rounds below.

![Results page with one box per site and the interview rounds](docs/results.png)

**Questions:** repeats are merged, with answers and filters.

![List of interview questions with answers and filters](docs/questions.png)

**Job description:** paste one to see the key facts, skills to focus on and likely rounds.

![Job description page with key facts, skills and likely rounds](docs/job-description.png)

## Why you can trust it

- 🔓 **Open source:** all the code is here for anyone to read.
- 💻 **Runs on your computer:** what you save stays in your own browser.
- 🔑 **No passwords:** Prepify has no password of its own, and never sees your Google, Glassdoor or AmbitionBox password.
- 🚫 **No middleman:** Prepify runs on your computer and talks straight to the sites, Google and Groq. No Prepify server in between reads your searches or results.
- ⏱️ **Sessions end:** your sign-in lasts only for that browser session. Signing out ends it and erases your saved prep from that browser.
- 🔗 **Real sources:** every question and experience links to the page it came from.
- ✅ **Tested:** more than 200 automatic checks cover the app, including its security. [See how it protects you](#security-and-privacy).

## Set it up

Do these 6 steps once, from top to bottom. You need a computer with Google Chrome.

### Step 1: Download Prepify

1. At the top of this page, click the green **Code** button, then **Download ZIP**.
2. Open your Downloads folder, right-click the ZIP and choose **Extract All**. On a Mac, double-click it.
3. Move the extracted folder somewhere you'll keep it, such as Documents. Chrome needs it to stay there.

### Step 2: Start Prepify

**On Windows**

1. Open the `desktop_app` folder.
2. Double-click **`Prepify.exe`**.
3. If you see "Windows protected your PC", click **More info**, then **Run anyway**. Windows shows this because the app isn't code-signed.

<a id="run-it"></a>
<details>
<summary><b>On Mac or Linux, or if Windows blocks the app</b> (click to open)</summary>

1. Install [Python](https://www.python.org/downloads/) 3.10 or newer. On Windows, tick **Add python.exe to PATH** while installing.
2. Open the main Prepify folder, the one that has `start.bat` and `start.sh` in it.
3. Start Prepify:
   - **Windows:** double-click **`start.bat`**.
   - **Mac or Linux:** open a terminal in that folder, type `bash start.sh` and press Enter.

The first start needs internet and can take a few minutes.

</details>

✅ **It worked if** Prepify opens in your browser at `http://localhost:5000`. If your browser isn't Chrome, open that address in Chrome.

Keep the black window open while you use Prepify. Closing it stops Prepify.

💡 Prepify checks what is still missing and shows it at the top of the page. Click **Guide** (top right) any time to see steps 3 and 4 with pictures inside Prepify.

### Step 3: Add your free Groq key

The key turns on the AI features. You can click **Skip for now** and still use everything else.

1. Prepify shows a box called **Add your Groq API key**.
2. Open [console.groq.com/keys](https://console.groq.com/keys) and sign in.
3. Click **Create API key**, give it any name and copy the key. It starts with `gsk_`.
4. Paste it into the box in Prepify and click **Save key**.

![Arrows pointing to the Groq link, the box for the key and the Save key button](static/guide/groq-key.png)

✅ **It worked if** you see "Groq key saved. AI features are ready."

Your key is like a password: don't share it. Prepify saves it only on your computer.

### Step 4: Add the Chrome extension

The extension is what brings questions from the sites into Prepify.

**1.** In Chrome, type `chrome://extensions` in the address bar and press Enter. Then turn on **Developer mode** (top right).

![Arrow pointing to the Developer mode switch at the top right](static/guide/extension-1.png)

**2.** Click **Load unpacked** (top left).

![Arrow pointing to the Load unpacked button at the top left](static/guide/extension-2.png)

A window opens. Go to your Prepify folder, choose the `extension` folder and click **Select Folder**:

```text
Your Prepify folder
├── desktop_app
│   └── extension   ⬅️ choose this one if you use Prepify.exe
└── extension       ⬅️ choose this one if you use start.bat or start.sh
```

**3.** **Prepify Capture** appears in your list. Go back to the Prepify tab and reload it.

![Arrow pointing to Prepify Capture in the list of extensions](static/guide/extension-3.png)

✅ **It worked if** Prepify Capture is there and its switch is on.

### Step 5: Sign in with Google

Click **Sign in** (top right) and choose your Google account. There is nothing to set up in Google Cloud.

Google may show the name **AgentRouteAI** instead of Prepify. That is expected: both apps are by the same developer.

### Step 6: Search

1. Type a company and role, for example `Accenture data analyst interview questions`.
2. Click **Pull all sources** and wait for the results to come in.
3. If a site shows **Sign in**, click it and sign in to that site, then try again.
4. For AI help, click **Turn on AI assist** in the side panel.

✅ **It worked if** the site boxes show how many results they found.

## Next time

Start Prepify the same way as in step 2. Your saved companies are on the home page.

**Don't sign out if you want to keep your saved prep.** Signing out erases it from that browser.

## If something goes wrong

| Problem | What to do |
| --- | --- |
| Windows blocks the app and there is no **Run anyway** | [Use `start.bat`](#run-it) instead |
| "Port 5000 is being used by another program" | Close that program, then start Prepify again |
| "Prepify extension not added" | Click **Show me how**. If you already added it, reload the Prepify tab |
| Sites don't pull | Check that you're signed in and the extension is on, then reload the Prepify tab |
| You skipped the Groq key | Click **Add your Groq key** in the side panel |
| Google sign-in fails | Use `http://localhost:5000` and turn off any VPN |

## Get a newer version

1. Close Prepify, but don't sign out: that would erase your saved prep.
2. Download and extract the new ZIP (step 1).
3. Copy your key file from the old folder to the same place in the new one. It is `desktop_app/prepify-settings.txt` for `Prepify.exe`, or `.env` for `start.bat` and `start.sh`. You can also just paste your key again.
4. In `chrome://extensions`, remove the old Prepify Capture, then do step 4 again with the new folder.

## Security and privacy

**How Prepify protects you**

- **Only your computer can open it.** Prepify runs at `localhost`, so other people and devices can't reach it.
- **Other websites can't control it.** Requests sent from any other website are refused.
- **Your passwords stay with the sites.** You sign in on Google, Glassdoor and AmbitionBox themselves. Prepify never sees those passwords.
- **Your Groq key stays yours.** It is saved only on your computer, used only to talk to Groq, and ignored by Git.
- **Your sign-in ends.** It ends when you sign out, and normally when you close Chrome. Until you sign out, your saved prep stays on your computer and opens only for your Google account in Prepify. On a shared computer, always sign out: that erases it.
- **The user list is locked.** Google confirms every email on it. The key inside the app is a public one that can't open, change or delete the list.
- **Files and links are checked.** Oversized files are refused, and links to private network addresses are blocked.
- **AI text is screened.** Text that tries to trick the AI is left out.

**Where your data goes**

- What you pull and write is saved in your own browser. Signing out erases it.
- When you sign in, your name, Gmail, profile photo and sign-in time are added to Prepify's user list. Only the developer, Animesh, can see it. Signing out doesn't remove you, but you can ask to be removed. Without signing in, nothing is recorded.
- With AI assist on, your searches, pulled questions and job descriptions go to Groq. Your resume goes only for the AI resume match, and a practice answer only when you ask for feedback on it.

No app can promise perfect security. If you find a problem, please tell the developer privately instead of posting the details in public.

## Coming next

**Planned for 31 January 2027:** new sources for previously asked online assessment (OA) questions, company by company, connected through the Prepify extension.

## For developers

Prepify is a Flask app with a plain JavaScript front end and a Chrome extension. The other settings are explained in `.env.example`.

```bash
python -m pip install -r requirements.txt pytest pyinstaller
python -m pytest tests        # run the tests
python build_exe.py           # rebuild desktop_app/ (deletes the old folder, with any key saved in it)
```

## Data sources

Glassdoor and AmbitionBox don't allow automated scraping. The extension opens only the pages you ask for, in your own Chrome, and Prepify is meant for personal interview prep. A public, hosted version would need licensed data or other permitted sources.

## License

[MIT](LICENSE)
