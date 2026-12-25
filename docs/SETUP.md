<p align="center">
  <a href="../README.md"><img alt="Home" height="36" src="https://img.shields.io/badge/Home-1f6feb?style=for-the-badge" /></a>
  <a href="SETUP.md"><img alt="Setup" height="36" src="https://img.shields.io/badge/Setup-fab283?style=for-the-badge" /></a>
  <a href="HOW-IT-WORKS.md"><img alt="How it works" height="36" src="https://img.shields.io/badge/How%20it%20works-1f6feb?style=for-the-badge" /></a>
  <a href="SECURITY.md"><img alt="Security" height="36" src="https://img.shields.io/badge/Security-1f6feb?style=for-the-badge" /></a>
  <a href="HELP.md"><img alt="Help" height="36" src="https://img.shields.io/badge/Help-1f6feb?style=for-the-badge" /></a>
</p>

# Set up Prepify

Do these 6 steps once, from top to bottom. You need a computer with Google Chrome.

## Step 1: Download Prepify

1. Download the ZIP for your computer:
   - **Windows:** [Prepify for Windows](https://github.com/anxmeshhh/Prepify/releases/latest/download/Prepify-windows.zip)
   - **Mac or Linux:** [the full project](https://github.com/anxmeshhh/Prepify/archive/refs/heads/main.zip)
2. Open your Downloads folder, right-click the ZIP and choose **Extract All**. On a Mac, double-click it.
3. Move the extracted folder somewhere you'll keep it, such as Documents. Chrome needs it to stay there.

## Step 2: Start Prepify

### On Windows

1. Open the `desktop_app` folder.
2. Double-click **`Prepify.exe`**.
3. If you see "Windows protected your PC", click **More info**, then **Run anyway**. Windows shows this because the app isn't code-signed.

### On a Mac

1. Install [Python](https://www.python.org/downloads/) 3.10 or newer.
2. Move the extracted **Prepify-main** folder to **Documents**.
3. Open **Terminal**: press **Cmd + Space**, type `Terminal` and press Enter.
4. Paste this line and press Enter. If your Mac asks to let Terminal open Documents, click **Allow**.

   ```bash
   cd ~/Documents/Prepify-main && bash start.sh
   ```

The first start needs internet and can take a few minutes. Next time, do only steps 3 and 4.

**If it says port 5000 is being used:** open **System Settings → General → AirDrop & Handoff**, turn off **AirPlay Receiver**, then do step 4 again.

<a id="run-it"></a>
<details>
<summary><b>On Linux, or if Windows blocks the app</b> (click to open)</summary>

1. On Windows, download [the full project](https://github.com/anxmeshhh/Prepify/archive/refs/heads/main.zip) and extract it: the Windows download has only the app.
2. Install [Python](https://www.python.org/downloads/) 3.10 or newer. On Windows, tick **Add python.exe to PATH** while installing.
3. Open the main Prepify folder, the one that has `start.bat` and `start.sh` in it.
4. Start Prepify:
   - **Windows:** double-click **`start.bat`**.
   - **Linux:** open a terminal in that folder, type `bash start.sh` and press Enter.

The first start needs internet and can take a few minutes.

</details>

✅ **It worked if** Prepify opens in your browser at `http://localhost:5000`. If your browser isn't Chrome, open that address in Chrome.

Keep the black window open while you use Prepify. Closing it stops Prepify.

💡 Prepify checks what is still missing and shows it at the top of the page. Click **Guide** (top right) any time to see steps 3 and 4 with pictures inside Prepify.

## Step 3: Add your free Groq key

The key turns on the AI features. You can click **Skip for now** and still use everything else.

1. Prepify shows a box called **Add your Groq API key**.
2. Open [console.groq.com/keys](https://console.groq.com/keys) and sign in.
3. Click **Create API key**, give it any name and copy the key. It starts with `gsk_`.
4. Paste it into the box in Prepify and click **Save key**.

![Arrows pointing to the Groq link, the box for the key and the Save key button](../src/static/guide/groq-key.png)

✅ **It worked if** you see "Groq key saved. AI features are ready."

Your key is like a password: don't share it. Prepify saves it only on your computer.

## Step 4: Add the Chrome extension

The extension is what brings questions from the sites into Prepify.

**1.** In Chrome, type `chrome://extensions` in the address bar and press Enter. Then turn on **Developer mode** (top right).

![Arrow pointing to the Developer mode switch at the top right](../src/static/guide/extension-1.png)

**2.** Click **Load unpacked** (top left).

![Arrow pointing to the Load unpacked button at the top left](../src/static/guide/extension-2.png)

A window opens. Go to your Prepify folder (on Windows, open `desktop_app` in it), choose the `extension` folder and click **Select Folder**:

```text
Your Prepify folder
├── desktop_app
│   └── extension   ⬅️ choose this one if you use Prepify.exe
└── extension       ⬅️ choose this one if you use start.bat or start.sh
```

**3.** **Prepify Capture** appears in your list. Go back to the Prepify tab and reload it.

![Arrow pointing to Prepify Capture in the list of extensions](../src/static/guide/extension-3.png)

✅ **It worked if** Prepify Capture is there and its switch is on.

## Step 5: Sign in with Google

Click **Sign in** (top right) and choose your Google account. There is nothing to set up in Google Cloud.

Google may show the name **AgentRouteAI** instead of Prepify. That is expected: both apps are by the same developer.

## Step 6: Search

1. Type a company and role, for example `Accenture data analyst interview questions`.
2. Click **Search** and wait while Prepify reads the sites. The results open by themselves.
3. If a site shows **Sign in**, click it and sign in to that site, then try again.
4. For AI help, click **Turn on AI assist** in the side panel.

✅ **It worked if** the site boxes show how many results they found.

## Next time

Start Prepify the same way as in step 2. Your saved companies are on the home page.

**Don't sign out if you want to keep your saved prep.** Signing out erases it from that browser.

## Get a newer version

1. Close Prepify, but don't sign out: that would erase your saved prep.
2. Download and extract the new ZIP (step 1).
3. Copy your key file from the old folder to the same place in the new one. It is `desktop_app/prepify-settings.txt` for `Prepify.exe`, or `.env` for `start.bat` and `start.sh`. You can also just paste your key again.
4. In `chrome://extensions`, remove the old Prepify Capture, then do step 4 again with the new folder.

---

<p align="center">
  <a href="../README.md"><img alt="Home" height="36" src="https://img.shields.io/badge/Home-1f6feb?style=for-the-badge" /></a>
  <a href="SETUP.md"><img alt="Setup" height="36" src="https://img.shields.io/badge/Setup-fab283?style=for-the-badge" /></a>
  <a href="HOW-IT-WORKS.md"><img alt="How it works" height="36" src="https://img.shields.io/badge/How%20it%20works-1f6feb?style=for-the-badge" /></a>
  <a href="SECURITY.md"><img alt="Security" height="36" src="https://img.shields.io/badge/Security-1f6feb?style=for-the-badge" /></a>
  <a href="HELP.md"><img alt="Help" height="36" src="https://img.shields.io/badge/Help-1f6feb?style=for-the-badge" /></a>
</p>
