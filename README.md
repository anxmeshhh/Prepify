# Prepify

<p align="center">
  <a href="README.md"><img alt="Home" height="36" src="https://img.shields.io/badge/Home-fab283?style=for-the-badge" /></a>
  <a href="docs/SETUP.md"><img alt="Setup" height="36" src="https://img.shields.io/badge/Setup-1f6feb?style=for-the-badge" /></a>
  <a href="docs/HOW-IT-WORKS.md"><img alt="How it works" height="36" src="https://img.shields.io/badge/How%20it%20works-1f6feb?style=for-the-badge" /></a>
  <a href="docs/SECURITY.md"><img alt="Security" height="36" src="https://img.shields.io/badge/Security-1f6feb?style=for-the-badge" /></a>
  <a href="docs/HELP.md"><img alt="Help" height="36" src="https://img.shields.io/badge/Help-1f6feb?style=for-the-badge" /></a>
</p>

**Search any company and see its interview rounds, reported questions and candidate experiences on one page, with a link to the source of each one.**

⭐ **Trusted by 50+ members, and still growing.**

<p align="center">
  <a href="https://github.com/anxmeshhh/Prepify/releases/latest/download/Prepify-windows.zip"><img alt="Download Prepify for Windows" height="48" src="https://img.shields.io/badge/%E2%AC%87%20Download%20for%20Windows-2ea043?style=for-the-badge" /></a>
  <a href="https://github.com/anxmeshhh/Prepify/archive/refs/heads/main.zip"><img alt="Download Prepify for Mac" height="48" src="https://img.shields.io/badge/%E2%AC%87%20Download%20for%20Mac-2ea043?style=for-the-badge" /></a>
</p>

![Prepify home page](docs/home.png)

- **One search, many sites:** Glassdoor, AmbitionBox, Indeed, GeeksforGeeks, Code360, PrepInsta, LeetCode, Reddit and official careers pages.
- **Clean results:** repeated questions are merged, then grouped by site.
- **Job description check:** paste a job description to see its skills, likely rounds and a prep plan.
- **AI help (optional):** model answers, practice feedback and mock interviews.

## Start in 4 steps

1. **Download:** click the button above for your computer, then extract the ZIP.
2. **Start:**
   - **Windows:** open `desktop_app` and double-click **`Prepify.exe`**.
   - **Mac:** follow [these steps](docs/SETUP.md#on-a-mac). You paste one line into Terminal.
3. **Add the extension and Groq key:** Prepify shows what is missing. Click **Show me how** and follow the pictures.
4. **Sign in with Google**, type a company and click **Search**.

### Prefer Git?

You need [Git](https://git-scm.com/downloads) and [Python](https://www.python.org/downloads/) 3.10 or newer.

**Windows**

```bat
git clone https://github.com/anxmeshhh/Prepify.git
cd Prepify
.\start.bat
```

**Mac or Linux**

```bash
git clone https://github.com/anxmeshhh/Prepify.git
cd Prepify
bash start.sh
```

Then do steps 3 and 4 above. To get a newer version later, run `git pull` in the same folder.

👉 **[See every step with pictures](docs/SETUP.md)**, also for Mac, Linux, or if Windows blocks the app.

## Why you can trust it

- 🔓 **Open source:** all the code is here for anyone to read.
- 💻 **Runs on your computer:** what you save stays in your own browser.
- 🔑 **No passwords:** Prepify has no password of its own, and never sees your Google, Glassdoor or AmbitionBox password.
- 🚫 **No middleman:** Prepify runs on your computer and talks straight to the sites, Google and Groq. No Prepify server in between reads your searches or results.
- ⏱️ **Sessions end:** your sign-in lasts only for that browser session. Signing out ends it and erases your saved prep from that browser.
- 🔗 **Real sources:** every question and experience links to the page it came from.
- ✅ **Tested:** more than 200 automatic checks cover the app, including its security. [See how it protects you](docs/SECURITY.md).

## License

[MIT](LICENSE)
