# Vintage Clan Website — Setup Guide

## What's in this folder

```
vintage-clan/
├── api/
│   ├── members.js   ← Fetches clan member list from TempleOSRS
│   ├── player.js    ← Fetches individual player stats
│   └── bosses.js    ← Aggregates boss KC across all members
├── public/
│   └── index.html   ← Your website frontend
├── package.json
├── vercel.json      ← Tells Vercel how to route requests
└── SETUP.md         ← This file
```

---

## Step 1 — Install Node.js (if you haven't already)

Download and install from: https://nodejs.org (choose "LTS" version)

---

## Step 2 — Install Vercel CLI

Open a terminal (Command Prompt or PowerShell on Windows) and run:

```bash
npm install -g vercel
```

---

## Step 3 — Deploy to Vercel

1. Go to https://vercel.com and create a free account (sign up with GitHub is easiest)

2. In your terminal, navigate to the vintage-clan folder:
   ```bash
   cd path/to/vintage-clan
   ```

3. Run:
   ```bash
   vercel
   ```

4. Follow the prompts:
   - "Set up and deploy?" → Y
   - "Which scope?" → your username
   - "Link to existing project?" → N
   - "Project name?" → vintage-clan (or whatever you like)
   - "In which directory is your code?" → ./ (just press Enter)

5. Vercel will give you a URL like: `https://vintage-clan.vercel.app`

That's it — your site is live and pulling real data from TempleOSRS!

---

## Step 4 — Test it

Visit your Vercel URL. The roster and boss tracker should load with live data.

You can also test the API endpoints directly:
- `https://your-url.vercel.app/api/members`
- `https://your-url.vercel.app/api/bosses`
- `https://your-url.vercel.app/api/player?player=Zybez`

---

## Updating the site

Any time you want to make changes, just run `vercel` again from the folder 
and it will redeploy automatically.

---

## Next steps (when you're ready)

- Add a custom domain (e.g. vintageclan.com) — Vercel supports this for free
- Add Discord OAuth login
- Add an announcements system

---

## Need help?

The TempleOSRS group ID is hardcoded as **778** in each api/*.js file.
If you ever need to change it, just update that number in all three files.
