# Parasite : Character Editor

🔗 **[Try it live](https://katsu6624.github.io/degenesis-parasite.github.io/)**

_Parasite_ is a character editor for **Katharsys & Artefacts**, the rule system used by the tabletop roleplaying game [Degenesis][degenesis]. Use it to create new characters, browse and edit those you previously made, preview their character sheet and inventory, export a printable/editable PDF, or share a character with your friends or GM via a link.

Available in **French, English and German**.

## Features

### Character Management
- Full character creation flow (Culture / Concept / Cult / Clan, attributes, skills, origins, Potentials, Legacies, ranks…)
- Three editor modes: Strict, Normal, and Expert (no limits, manual Dinars/Drafts entry)
- Character gallery page with portrait cards, quick share, and delete
- Characters start in your browser’s local gallery. Campaign members can explicitly save a cloud copy; Discord sign-in alone does not upload anything or grant campaign access.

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
local gallery. **Dossier** and **GM Notes** start GM-only; publishing a cloud NPC
makes its Dossier, but not its GM Notes, visible to signed-in Discord users.
Use **Save** on each tab.

GM Notes are stored in Supabase outside the regular sheet and never included in
PDFs, JSON exports, or public share links. The Dossier is included in manual JSON
downloads, but not PDFs or public share links. When a GM saves a local character to the
campaign roster, its existing private tabs use the same ID. Open that cloud
sheet on any device to get the private tabs for your GM account. A JSON export does
not carry the private link or grant access to the original cloud record. To hand off a
character, save its Dossier, export the JSON, and send the file to the player. Importing
it restores the Dossier locally, and the player's submission belongs to their account.

### Cloud Roster

Once the private GM sheets are working, run the [original roster migration](supabase/migrations/20261229000000_campaign_roster.sql)
if not already applied, then run the [player visibility upgrade](supabase/migrations/20261230000000_campaign_player_visibility.sql)
and [NPC conversion upgrade](supabase/migrations/20261231000000_cloud_roster_npc_conversion.sql), then the
[Dossiers and deletion upgrade](supabase/migrations/20270101000000_roster_dossiers_and_deletion.sql)
and [character status upgrade](supabase/migrations/20270101150000_roster_character_status.sql)
in order in the same project's **Supabase SQL Editor**. No Discord OAuth changes are required.

- Anyone who signs in through Discord can see published NPCs in **Cloud Roster**.
  This does not restrict access to members of a particular Discord server. No Player ID admission step is needed.
- A player fills out **Dossier** on their local sheet, then chooses **Submit for GM approval**. The owner sees every roster tab except GM Notes, but cannot edit the cloud copy. On approval the GM can keep the PC private or share its **Main Sheet** and **Dossier** with other signed-in Discord users. The GM can change that choice afterward. Other players never receive the PC’s Inventory, Cult Relationships, Other, or GM Notes.
- For NPCs, choose **Save as GM-only NPC** from the local character. On its roster card, open **Manage visibility** and turn on **Player Facing**. NPCs don’t go through PC approval. **Main Sheet** and **Dossier** always appear once published. **Inventory**, **Cult Relationships**, and **Other** each have their own switch and start GM-only. **GM Notes** and PC associations never appear to players. Keep any private material out of a published NPC's Dossier and other enabled tabs.
- If you submitted your own NPC as a PC, choose **Manage as NPC → Convert to GM-only NPC** on its card. This keeps the same sheet and private notes. If any NPC uses this record as its Associated Player Character, clear that link first. The conversion upgrade does not change the visibility of existing NPCs.
- The upgrade makes previously published NPCs GM-only once, so the GM can review their Dossiers before republishing. Turning off a switch blocks future access but cannot recall what someone already saw or copied.
- Saving or submitting a cloud copy leaves your local sheet unchanged. The display/PDF portraits are kept, but the uncropped original stays local. A cloud sheet can be up to 2 MB.
- Local sheet edits and player Dossier drafts save automatically in the browser. Use **Save to cloud** for GM edits to the roster sheet or PC Dossier. NPC Dossiers and GM Notes have their own **Save** buttons.
- The GM can switch **Inactive** and **Deceased** independently on a cloud sheet. Each switch saves immediately. Either status takes the character out of the default **Active** roster view. Use **Character status** to find inactive or deceased sheets with the usual access permissions.
- Use **Copy character link** on a cloud sheet to share a direct link, for example in a pinned Discord post. The link takes visitors to the sheet after Discord sign-in and uses the existing roster permissions.
- **Delete cloud character** on a GM’s roster card permanently removes that cloud record, its Dossier, GM Notes, and associations after confirmation. Existing browser-local copies are not deleted.
- Cloud sheets use explicit saves and check for a newer revision before writing.
  If another device edits the same sheet, reopen it from the roster before
  saving again. Public share-link buttons are omitted from cloud sheets.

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
