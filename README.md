# Vintage OSRS

The website at [vintageosrs.com](https://vintageosrs.com), plus the clan chat bot.

- `vintage-clan/` is the website: pages in `public/`, server code in `api/`.
- `vintage-bot/` is the Discord bot that runs on Railway.
- `scripts/` holds the weekly Butterbot points sync.

## Testing your changes on your own computer

You can see changes to the pages as you make them, before opening a pull request.

1. Install [Node.js](https://nodejs.org) (the LTS version).
2. Clone this repo, then open a terminal in the `vintage-clan` folder.
3. Run `npm run dev`.
4. Open http://localhost:3000 in your browser.

Edit anything in `vintage-clan/public`, save, and refresh the page to see it. Press `Ctrl + C` in the terminal to stop.

The pages run from your computer, but drops, milestones, the roster and events come from the live site, so you see real data without needing any keys. You don't need to run `npm install` for this.

Two things this doesn't cover:

- **Changes to `vintage-clan/api`.** Those run on Vercel, so test them with the preview link on your pull request.
- **Signing in.** Discord sign-in only works on vintageosrs.com and the Vercel previews.

Don't use `vercel dev`. It needs access to the Vercel account and its secret keys.

## Icons

Icons are stored in the site so visitors don't load them from other websites.

- `vintage-clan/public/icons/items`: item icons from the [OSRS Wiki](https://oldschool.runescape.wiki), used under its licence.
- `vintage-clan/public/icons/metrics` and `icons/ranks`: boss, skill and rank icons from [Wise Old Man](https://github.com/wise-old-man/wise-old-man).

To add gear to the join section, add it to `GEAR` in `vintage-clan/public/items.js`. Its icon is saved automatically on Sunday, or straight away if you run **Save item icons** under the repo's **Actions** tab. Until then it loads through the site's cached fallback.

Links to other websites open in a new tab automatically (see `public/site.js`), so there's no need to add `target="_blank"`.

## Guides

The Guides page is built from the clan's Discord guide forums, in two steps.

1. **Import.** In the repo's **Actions** tab, run **Import guides**. It copies every post, image and emoji from the guide forums into `vintage-clan/public/guides/library` and opens a pull request listing what is new, edited or no longer in Discord. Nothing is deleted: posts removed from Discord stay in the library, marked `inDiscord: false`. Nothing on the site changes until that pull request is merged.
2. **Layout.** `vintage-clan/public/guides/layout.json` decides what the site shows: which raids and guides appear, the order of the rooms (`chapters`), side pages such as inventories (`extras`), links to other pages (`links`), the roles and their icons, renamed pages (`titles`), any replacement room images (`art`), and any Discord images to leave out (`hide`).

To add a guide forum, add its channel ID to `GUIDE_FORUMS` in `.github/workflows/import-guides.yml`, run the import, then add the guide to `layout.json`.

Guide writers: a heading containing a role name (for example `## Mage`) starts that role's section, which the role selector can hide or show. Everything else is shown to everyone.

## Making a change

1. Create a branch, make your change and push it.
2. Open a pull request. Vercel comments with a preview link after a minute or two.
3. Check the preview, then merge with **Squash and merge**.
