# Nahas Family Grocery List

Shared, real-time grocery list for Peter and Jennifer. Single-file web app, no build step.

- Live: https://groceries.varroadvisory.com (also nahas-grocery-list.peter-nahas.workers.dev)
- Repo: github.com/peternahas/nahas-grocery-list (branch `main`, file `index.html` at root)
- Hosting: Cloudflare Worker `nahas-grocery-list`, auto-deploys on every push to `main` (about 30 seconds). Custom domain attached via the Worker's Domains tab (zone varroadvisory.com).
- Backend: Firebase project `nahas-grocery-list`, Firestore, one family document `grocery/<family key>` (see Access). Firebase JS SDK 10.12.2 loaded from the gstatic CDN as ES modules.

## Workflow
1. `git clone https://github.com/peternahas/nahas-grocery-list.git` (or work in this folder and `git init` + add the remote).
2. Edit `index.html`.
3. `git push origin main`. Cloudflare builds and deploys. Verify on the live URL.

Cloudflare's bot keeps opening an "Add Cloudflare Workers configuration" branch (`cloudflare/workers-autoconfig`) and one open PR. It is not needed; safe to ignore or close.

## Access
- The list lives at `grocery/<family key>`. The key is a long random string, never committed. Each phone gets it once from the family link `https://groceries.varroadvisory.com/#k=<key>` (or pastes it on the lock screen) and keeps it in localStorage (`ngl_family_key`). The hash is stripped from the URL after reading.
- `firestore.rules` is the template: only the family document can be read or written; listing, deleting and all other documents are denied. The real key goes in the console only.
- First load with a new key copies `checked`/`custom`/`collapsed` from the legacy `grocery/shared` doc if it's still readable, so the switch keeps the current list.
- Permission denied on load clears the saved key and shows the lock screen.
- To rotate the key: new key in the rules, send a new link. Old phones will hit the lock screen. (Copy the old doc's data over first if needed.)

## Installable app / offline
- `manifest.webmanifest` + `icons/` make it installable (Add to Home Screen on iPhone, Install app on Android).
- `sw.js` service worker: page is network-first (updates show on next open), icons/manifest/Firebase SDK cache-first. It never touches Firestore traffic. Bump `VERSION` in `sw.js` when the list of shell files changes.
- Firestore uses `persistentLocalCache`, so the list opens and accepts taps with no signal; writes sync when back online. Sync status reads "Offline — showing saved list…" from cache.
- iPhone home-screen apps have their own storage, separate from Safari, so the installed app asks for the family link once (lock screen says so in standalone mode).
- Cloudflare serves the whole repo folder as static assets (`assets.directory: "."`). `.assetsignore` keeps CLAUDE.md, README, rules, .git etc. from being served. Add any new non-public file there.

## Data model (Firestore `grocery/<family key>`)
- `checked`: `{ [itemId]: true|false }` — true means "needed / on the To Buy list"
- `custom`: `[{ id, name, cat }]` — items added by the family via the Add box
- `collapsed`: `{ [categoryId]: bool }` — category collapse state, synced across devices
- `qty`: `{ [itemId]: number }` — only stored when > 1
- `notes`: `{ [itemId]: string }` — max 140 chars; kept when the item comes off the list (lasting preferences)
- `bought`: `{ [itemId]: true }` — "in the cart" while shopping; only meaningful when `checked` is true

Item id = `slug(name)` (lowercase, non-alphanumerics to `_`). Custom item ids are `slug(name)_<timestamp base36>`.

IMPORTANT: renaming a catalog item changes its id and orphans its checked state. Harmless, but the item will show unchecked.

## Catalog
`DATA` array in `index.html`: `[name, categoryId, store]`, store is `G` (Costco), `S` (Superstore), `B` (Both). Currently 224 items across the categories in `CATS`. The catalog is code, not stored in Firestore.

## Behavior (current, intentional)
- In All / Costco / Superstore, checkbox = "we need this". Checked items stay visible (light green highlight) AND appear in To Buy. Unchecking there takes it off the list and clears its `bought` and `qty` (notes stay).
- In To Buy, checkbox = "in the cart" (`bought`). Bought items are struck through and sink to the bottom of their category; nothing leaves To Buy until "Done shopping", which sets `checked` false and clears `bought`/`qty` for every bought item.
- ✎ on any needed item opens an inline editor: qty stepper and a note. The open editor and an unsaved note draft survive live re-renders from the other phone.
- To Buy tab: sub-filter (All stores / Costco only / Superstore only; Both items show in either), compact always-expanded category headers for use in-store, "x of y left" counts, and a cart bar with Done shopping.
- Newly added custom items default to checked (land in To Buy immediately).
- Store tab labeled "Costco" internally uses code `G`.
- Mobile: add-row wraps (name on its own line, category + Add below).

## Gotchas
- ALWAYS write with scoped updates (`writeDeep("checked.<id>", value)`, `writeMany({"a.<id>":…, "b.<id>":…})` for several at once, `arrayUnion`/`arrayRemove` for `custom`). Use `deleteField()` to clear entries. Never rebuild the whole `checked` map from local state — quick taps or two devices at once will overwrite each other (this bug happened and was fixed).
- The Firestore doc holds the family's REAL current list. Do not wipe or bulk-reset it while testing. Use throwaway items and undo them.
- "Clear list", "Remove added items" and "Done shopping" use `confirm()`, which blocks browser automation.
- Escape user text (`esc()`) before putting it into innerHTML; names and notes come from the family.
- Never put the family key in the repo, commit messages or code. Testing needs a throwaway key and a fake/stubbed Firestore, or the real key from Peter.

## Improvement ideas
- Move the catalog to its own `catalog.js` / JSON so editing items does not touch app logic.
- Aisle ordering per store; sort To Buy by store layout.
- Swipe or tap-row-to-check for bigger mobile tap targets.

## Owner preferences
Peter wants concise, practical changes, mobile-first, warm-but-direct tone in any UI copy. Peter and Jennifer both use it live on phones. Canadian spelling.
