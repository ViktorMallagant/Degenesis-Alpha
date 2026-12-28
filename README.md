# Parasite : Character Editor

🔗 **[Try it live](https://katsu6624.github.io/degenesis-parasite.github.io/)**

_Parasite_ is a character editor for **Katharsys & Artefacts**, the rule system used by the tabletop roleplaying game [Degenesis][degenesis]. Use it to create new characters, browse and edit those you previously made, preview their character sheet and inventory, export a printable/editable PDF, or share a character with your friends or GM via a link.

Available in **French, English and German**.

## Features

### Character Management
- Full character creation flow (Culture / Concept / Cult / Clan, attributes, skills, origins, Potentials, Legacies, ranks…)
- Three editor modes: Strict, Normal, and Expert (no limits, manual Dinars/Drafts entry)
- Character gallery page with portrait cards, quick share, and delete
- Regular character sheets are saved locally in your browser. Discord sign-in alone does not sync these sheets or grant GM access.

### Portrait
- Upload a portrait image (auto-compressed to save storage space)
- Built-in crop tool with Free, Full, 3:4 and 1:1 modes, rotation and reset
- Independent crops for the gallery card and the character sheet
- Download the portrait at full quality

### Inventory & Economy
- Inventory management with an in-game weapon, armor and equipment catalog
- Purchase items with Dinars (Drafts) or Resources, or add them for free
- Stacked display for duplicate items (×2, ×3…)

### Character Sheet & Export
- Character sheet preview
- Printable & editable PDF export (available only on the Sheet tab)
- Share a character with a read-only link (via Bytebin or encoded URL fallback)

### NPC Tools
- Detailed NPC generator (attributes, skills, rank)
- Simplified NPC generator (quick stats with culture/concept/cult presets)

### Other
- Hover tooltips explaining attribute and skill quality scales
- Warning tooltip when Drafts/Dinars balance is negative
- Dialog when leaving Expert mode after manually editing Drafts
- Optional ambient background music
- Light and dark theme

## Development

Working on this application requires the following:

- Node.js 22 or newer
- `npm`

In order to get to work, run:

```
npm install
```

You can run the tests with

```
npm run test:unit
```

and trigger a production build with

```
npm run build
```

## Running locally

The local development server may be started with

```
npm run dev
```

For local Discord sign-in testing, set `VITE_SUPABASE_URL` and
`VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local` and add the exact local app URL
(for example `http://localhost:5173/Degenesis-Alpha/`) to Supabase's Auth
redirect allowlist. For GitHub Pages, allow `https://viktormallagant.github.io/Degenesis-Alpha/`.
Use the Supabase callback URL in Discord's OAuth2 settings. Never place the
Discord client secret, database password, or a Supabase secret key in frontend
configuration. Without publishable configuration, the editor runs locally as before.

### Private GM sheets

Run [the GM sheets migration](supabase/migrations/20261228000000_gm_character_sheets.sql)
in the project's Supabase SQL Editor. Make sure the Data API is enabled. Under
**Authentication → Users**, copy the **Supabase User UID** of the Discord-linked
GM account (not the Discord user ID). In the SQL Editor, run the following with
that UUID in place of the placeholder:

```sql
insert into public.campaign_gms (user_id) values ('YOUR_SUPABASE_USER_UUID')
on conflict do nothing;
```

Reload the site while signed in as that account and open a character from the
local gallery. **Dossier** and **GM Notes** remain hidden unless the signed-in
account is allowlisted. Database row-level security also prevents players and
other GMs from accessing the owner's entries directly. Use **Save** on each tab.

The text is stored in Supabase outside the regular sheet and never included in
PDFs, JSON exports, or share links. The link to it belongs to the local character
record: renaming preserves the link, but a copy, export/import on another device,
or browser-data reset does not carry it over. Deleting a local character unlinks
it without deleting its cloud text; a database administrator can manage these
retained records. Cross-device character storage is a separate feature.

## Credits

- **Diskordanz** — developer who created the original codebase this project is built on ([Noret][diskordanz])
- **Miokido** — co-developer
- **Katsu** — developer, French translation

## Copyright notice

_Parasite_ is a community creation for the tabletop role playing game [Degenesis®][degenesis]. Degenesis® is a trademark of [SIXMOREVODKA® Studio GmbH][smv]. All rights reserved. This project is not affiliated with SIXMOREVODKA Studio GmbH.

_Parasite_ is a French fork of the _Noret_ project by [Diskordanz][diskordanz].

[degenesis]: https://degenesis.com
[smv]: https://www.sixmorevodka.com
[diskordanz]: https://github.com/diskordanz
