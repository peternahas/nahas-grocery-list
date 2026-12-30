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
- Family PASSPHRASE (also never committed): new phones type it on the lock screen (any case/spacing; normalised to lowercase-hyphenated, 2–8 words) or open `/#p=<passphrase>`. The app reads the pointer doc `grocery/<passphrase>` = `{key: <family key>}` and saves the key. The pointer is create-once/read-only in the rules. To change the passphrase: add the new one to the rules, create its pointer doc, remove the old rule line. The `#k=<key>` link still works.
- `firestore.rules` is the template: only the family document can be read or written; listing, deleting and all other documents are denied. The real key and passphrase go in the console only.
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
- `custom`: `[{ id, name, cat }]` — items added by the family (search-add or import). Older entries may lack a store; they count as Both.
- `stores`: `{ [itemId]: "G"|"S"|"B" }` — store for family items, or an override on a catalog item (only stored when it differs from `DATA`). Kept as a map, not inside `custom`, so it can be changed with a scoped write.
- `bundles`: `{ [mealId]: { name, items: [{id, qty}], created } }` — Meals. mealId `m_<base36 time>`. Edits write `bundles.<id>`, `bundles.<id>.name` or `bundles.<id>.items` (one meal at a time). Items whose id no longer exists are skipped when shown.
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
- Tapping anywhere on a row (not its buttons) toggles the checkbox.
- ✎ on any needed item opens an inline editor: qty stepper, store (Both/Costco/Superstore) and a note. The open editor and an unsaved note draft survive live re-renders from the other phone.
- To Buy tab: sub-filter (All stores / Costco only / Superstore only; Both items show in either), compact always-expanded category headers for use in-store, "x of y left" counts.
- Search box doubles as Add ("Search or add an item…"). With text and no exact match it shows an add card (category guessed from the nearest item, store defaults to the current tab). If the wording matches an existing item (`findExact`: ignores case, plurals, brackets) it offers to put that item on the list instead, so no duplicates. Enter does the same.
- Footer: ⋯ menu (Expand/collapse all in browse tabs, Theme Auto/Light/Dark, Clear the whole list, Remove all added items) plus a context button: "📋 Add from a list" normally, "✅ Done shopping (n)" in To Buy when the cart has items, "＋ New meal" in Meals.
- Meals tab: cards with item chips (green when already needed), "＋ Add to list" (needs every item, raising qty if the meal's qty is higher), ✎ Edit (rename, remove items, ＋ Add items via import, Delete meal).
- Import sheet (📋): paste text (or "Paste from clipboard"). `parseText` reads one item per line, or a single comma list; skips headings, "Here's…:" lines, long sentences, and stops at Instructions/Method. `parseLine` strips bullets/checkboxes, takes a qty from counts and packages (3 limes, 2 cans, x2) but not measures (2 tbsp, 1 lb). Each line is matched with `candidatesFor`/`pickDefault` (token overlap, plural-insensitive); the user can switch the match or make it a new item. "Add N to list" or name it and "Save as meal".
- Incoming text: `/?text=…` (also `title`, `url`) opens the import sheet after unlock, so Claude can make a tap-to-import link. The manifest `share_target` makes the installed Android app a share destination. iPhone has no share target for web apps: copy and use Paste from clipboard.
- Dark mode: CSS variables; follows the system unless the ⋯ menu sets `localStorage.ngl_theme` to light/dark (applied before first paint).
- New family items default to needed (land in To Buy immediately).
- Store tab labeled "Costco" internally uses code `G`.

## Gotchas
- ALWAYS write with scoped updates (`writeDeep("checked.<id>", value)`, `writeMany({"a.<id>":…, "b.<id>":…})` for several at once, `arrayUnion`/`arrayRemove` for `custom`). Use `deleteField()` to clear entries. Never rebuild the whole `checked` map from local state — quick taps or two devices at once will overwrite each other (this bug happened and was fixed).
- The Firestore doc holds the family's REAL current list. Do not wipe or bulk-reset it while testing. Use throwaway items and undo them.
- "Clear the whole list", "Remove all added items", "Done shopping", deleting a meal and removing a family item (✕) use `confirm()`, which blocks browser automation.
- Escape user text (`esc()`) before putting it into innerHTML; names and notes come from the family.
- Never put the family key in the repo, commit messages or code. Testing needs a throwaway key and a fake/stubbed Firestore, or the real key from Peter.

## Improvement ideas
- Move the catalog to its own `catalog.js` / JSON so editing items does not touch app logic.
- Aisle ordering per store; sort To Buy by store layout.
- Undo toast for destructive actions.
- Staples (one-tap weekly basics) and "who added it".

## Owner preferences
Peter wants concise, practical changes, mobile-first, warm-but-direct tone in any UI copy. Peter and Jennifer both use it live on phones. Canadian spelling.
