# Nahas Grocery List

Shared, real-time grocery list for Peter and Jennifer. One `index.html`, no build step.

## Deploy
- Live at https://groceries.varroadvisory.com
- Cloudflare Worker `nahas-grocery-list` redeploys on every push to `main` (~30s). Subdomain is attached in the Worker's Domains tab.
- Pushing to `main` = shipping to production. Work on a branch; merge to `main` only when ready.
- Cloudflare's bot keeps opening an "Add Cloudflare Workers configuration" branch/PR. Ignore it.

## Sync
- Firebase project `nahas-grocery-list`; all state lives in one Firestore doc: `grocery/shared` (`checked`, `custom`, `collapsed`, `updatedAt`).
- That doc holds the family's real current list. Test with throwaway items and clean them up.
- Firestore rules are currently fully open on that doc.

## Data model
- Catalog (`DATA` array in `index.html`): 224 items as `[name, category, store]`, store `G`=Costco, `S`=Superstore, `B`=Both. Lives in code, not Firebase.
- Item IDs derive from the name, so renaming an item resets its checked state.
- Checked = "we need it": stays in the main list with a green highlight and also appears in To Buy. Unchecking removes it from To Buy only.
- Custom items the user adds go straight to To Buy.

## Rules when editing
- Always write with scoped updates, one field at a time (`writeDeep("checked.<id>", value)`). Never rebuild and write the whole `checked` map — that caused a race where quick taps overwrote each other.
- Keep the mobile layout working: fixed add-item row, compact To Buy headers, store sub-filter in To Buy.

## Backlog
- Lock down Firestore rules
- PWA: installable on phone, offline support
- Move the catalog into its own file
- Quantities and notes; a "bought" state for in-store use
- Sort To Buy by store aisle
