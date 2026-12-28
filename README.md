# abhi Resume Builder (Abhisak Mandal)

**abhi Resume Builder (Abhisak Mandal)** is a clean, standalone, zero-backend web application for crafting crisp, recruiter-ready, ATS-friendly resumes right in the browser — built to deploy for free on **GitHub Pages** with no servers or databases required.

Designed for both speed and privacy, the app includes 12 thoughtfully crafted ATS-friendly templates, six accent color themes, Light/Dark/System appearance modes, and a real-time split-pane editor with instant preview. Built-in ATS keyword audits and section completeness checks help you refine every bullet point before applying, while flexible export and import tools let you save or share resumes as PDF, Word (`.docx`), plain text, HTML, or JSON.

Sharing and syncing stay completely serverless. Shareable links compress your resume snapshot directly into the URL hash (`#share=z1...`) using deflate compression, so links work forever on static hosting without hitting server limits. Guest Mode works offline right out of the box with zero configuration, and users who want cross-device cloud sync can optionally connect free Google Sign-In via Google Identity Services (OAuth 2.0) to store backups privately inside their own hidden Google Drive `appDataFolder`.

- **12 ATS-friendly templates** with live split-pane preview
- **Light / Dark / System** themes
- **ATS keyword audit** & section completeness checks
- **PDF, Word (`.docx`), TXT, HTML & JSON** export/import
- **Serverless shareable links** (`#share=z1...` compressed right in the URL hash — no backend needed)
- **Free Google Sign-In** powered directly by **Google Identity Services (OAuth 2.0)** — no Firebase required
- **Free private cloud sync** via each user's hidden **Google Drive `appDataFolder`** (optional, zero database bills)
- **Offline / Guest Mode** works immediately with zero setup

## 1. Deploy Free on GitHub Pages

1. Create a new GitHub repository (for example, `abhi-resume-builder-web`).
2. Inside this folder, initialize git and push to `main`:
   ```bash
   git init
   git add .
   git commit -m "feat: standalone abhi. web app with free Google OAuth"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<repo-name>.git
   git push -u origin main
   ```
3. On GitHub, open **Settings → Pages → Build and deployment → Source** and pick **GitHub Actions**.
4. The workflow at `.github/workflows/pages.yml` automatically publishes your site to:
   `https://<your-username>.github.io/<repo-name>/`

## 2. Enable Free Google Sign-In & Private Drive Sync (Zero Firebase)

Guest Mode works immediately without this step. To enable Google login (free forever, no credit card/billing needed):

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create (or select) a project.
2. *(Optional, for cross-device cloud sync)* Go to **APIs & Services → Library**, search for **Google Drive API**, and click **Enable**.
   - **abhi.** only uses the non-sensitive `drive.appdata` scope, which stores `abhi_resumes_v1.json` privately in a hidden app folder. It cannot see or touch any of your other Drive files.
3. Go to **APIs & Services → OAuth consent screen**:
   - Choose **External** (or Internal for Workspace).
   - Enter app name `abhi.`, your support email, and save.
   - While in *Testing* mode, add your Gmail address(es) under **Test users** (or publish to Production).
4. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**.
   - Under **Authorized JavaScript origins**, add:
     - `https://<your-username>.github.io`
     - `http://localhost:8080` *(optional, for local preview)*
   - Leave *Authorized redirect URIs* empty.
5. Paste the generated Client ID (`*.apps.googleusercontent.com`) into [`js/config.js`](js/config.js) (`DEFAULT_GOOGLE_CLIENT_ID`), commit, and push.
   - You can also test it right away in the browser via **Set up free Google Sign-In** inside the app.

## 3. Local Preview

Serve this folder with any static HTTP server (ES modules require HTTP, not `file://`):

```bash
python -m http.server 8080
```

Then open `http://localhost:8080`.
