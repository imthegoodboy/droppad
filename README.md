# droppad ♡

A tiny, cute place to drop text and files and pick them up from any device.

No accounts, no names, no setup. Open the page, type a message or attach a file, and other open devices receive it as soon as it is saved.

**Live** https://droppad.space · **About and help** https://info.droppad.space

![droppad screenshot](docs/screenshot.png)

---

## Features

- **One message box.** Type text, attach files, or both, then press Enter or the send button.
- **Any file type.** DropPad has no per-file size or attachment count setting. Vercel Blob's file-size and plan quotas apply.
- **Previews in the chat.** Images show inline, videos and audio play right on the page, and other files appear as a card with their type (PDF, ZIP, DOCX...).
- **View and download.** Open any file in the browser or download it with its original name.
- **Copy text** with one click, or download a message as a `.txt` file.
- **Drag & drop or paste.** Drop files anywhere on the page, or paste a screenshot straight into the box.
- **Live updates.** Messages show immediately to the sender and are pushed to other open tabs as soon as they're saved. Text can be sent while files upload.
- **Nothing extra on screen.** Only the content is shown; the date and time appear when you hover (or tap on phones).
- **Saved permanently.** Messages and files stay until someone removes them.
- **Cute by design.** Pink flower background, die-cut stickers (heart, strawberry, bunny, cloud, daisy, star, sakura), soft pastel bubbles, and it works on phones too.

## How to use

| To do this | Do this |
| --- | --- |
| Send a message | Type in the box at the bottom and press **Enter** |
| New line in a message | **Shift + Enter** |
| Send a file | Click the 📎 button, drag files onto the page, or paste them |
| Remove an attached file before sending | Click the **×** on its chip |
| See when something was sent | Hover over it (tap on phones) |
| Open / save a file | Hover, then **view** or **download** |
| Copy a message | Hover, then **copy** |

> ⚠️ droppad is **public**: anyone with the link can see and add messages. Don't drop passwords or private documents.

---

## How it works

```mermaid
sequenceDiagram
    participant B as Browser
    participant API as Next.js API (Vercel)
    participant Blob as Vercel Blob
    participant DB as Neon Postgres
    participant R as Other open boards

    Note over B,DB: Sending a file
    B->>API: POST /api/upload (ask for an upload token)
    API-->>B: short-lived token (files/ only)
    B->>Blob: upload the file directly
    B->>API: POST /api/items { url }
    API->>Blob: head(url), confirm it's really in our store
    API->>DB: insert message row
    DB-->>API: NOTIFY when the insert commits
    API-->>R: send the saved item over the live stream

    Note over B,DB: Opening the board
    B->>API: GET /api/items?page=1 (recent messages)
    B->>API: GET /api/items/stream (resume from last seen message)
```

- **Files** go from the browser **straight to Vercel Blob**, bypassing the normal Vercel Functions request limit. Files over 100 MB use multipart uploads. Up to three attachments upload at once, and the rest wait for a slot.
- **Messages** (text, plus a pointer to each file) live in a **Neon Postgres** table.
- **Live updates** use PostgreSQL `LISTEN`/`NOTIFY` and server-sent events. Each stream resumes from its last delivered message after reconnecting. The board loads recent messages first and fetches older messages as you scroll.
- **Safety checks:** upload tokens only allow paths under `files/`, and the server verifies every file URL with `head()` before saving it, so nobody can slip in links to outside content.

## Tech stack

| Part | Used |
| --- | --- |
| Framework | [Next.js 16](https://nextjs.org) (App Router) + React 19 |
| File storage | [Vercel Blob](https://vercel.com/docs/vercel-blob) (public store) |
| Database | [Neon](https://neon.tech) serverless Postgres (via the Vercel Marketplace) |
| Live updates | PostgreSQL notifications + server-sent events |
| Analytics | Vercel Web Analytics |
| Hosting | [Vercel](https://vercel.com), auto-deployed from `main` |
| Fonts | Fredoka + Nunito (Google Fonts via `next/font`) |
| Styling | Plain CSS; stickers and flower pattern are hand-made inline SVG |

## Project structure

```
droppad/
├── app/
│   ├── page.js              # homepage metadata and chat entry point
│   ├── home.js              # message box, feed, and uploads
│   ├── [infoPage]/          # pages served on info.droppad.space
│   ├── stickers.js          # SVG stickers (heart, strawberry, bunny, cloud, daisy, star, sakura)
│   ├── globals.css          # pink theme, flower background, bubbles, message box
│   ├── layout.js            # fonts, page title, theme colour
│   ├── icon.svg             # favicon (pink heart)
│   └── api/
│       ├── items/route.js   # GET messages · POST a new text or file
│       ├── items/stream/    # live updates and reconnect catch-up
│       └── upload/route.js  # issues upload tokens for direct-to-Blob uploads
├── docs/screenshot.png
└── package.json
```

## API

### `GET /api/items`

Returns every message, newest first. Use `?page=1` to fetch the latest page as `{ items, before }`. When `before` is present, pass it as `?page=1&before=…` to get older messages.

```json
[
  { "id": "1795588833672-ewr5mr", "kind": "text", "text": "hii ♡", "name": null, "url": null, "downloadUrl": null, "time": "2026-11-25T06:40:33.676Z" },
  { "id": "1795588832264-2h2qsi", "kind": "file", "text": null, "name": "notes.pdf", "url": "https://….public.blob.vercel-storage.com/files/…/notes.pdf", "downloadUrl": "…?download=1", "time": "2026-11-25T06:40:32.291Z" }
]
```

### `POST /api/items`

Save a text message:

```json
{ "text": "hello!" }
```

Or register a file that was just uploaded to Blob:

```json
{ "url": "https://<store>.public.blob.vercel-storage.com/files/<id>/<name>" }
```

Returns `{ "ok": true, "item": { ... } }`. Clients can include a UUID in `id` to retry a save without duplicating the message. Text messages have a 4,000-character limit, measured in UTF-16 code units. Longer text posts return `413`.

### `GET /api/items/stream`

Opens a server-sent events stream. Set `after` to `start` for an empty board or to `<time>/<id>` for the newest loaded item. On reconnect, `Last-Event-ID` takes precedence. Each `items` event contains the saved rows after that cursor.

### `POST /api/upload`

Used by `upload()` from `@vercel/blob/client`. It hands the browser a short-lived token for `files/…`. [Vercel Blob's file-size limits and plan quotas apply.](https://vercel.com/docs/vercel-blob/usage-and-pricing)

## Database

One table:

```sql
create table if not exists items (
  id           text primary key,
  kind         text not null check (kind in ('text', 'file')),
  text         text,
  name         text,
  url          text,
  download_url text,
  time         timestamptz not null default now()
);

create index if not exists items_time_idx on items (time desc);
```

---

## Run it locally

You need Node.js 20.9+ and the [Vercel CLI](https://vercel.com/docs/cli) (`npm i -g vercel`).

```bash
git clone https://github.com/imthegoodboy/droppad.git
cd droppad
npm install

# connect to the Vercel project and pull its secrets into .env.local
vercel link
vercel env pull .env.local

npm run dev
```

Then open http://localhost:3000.

Environment variables used:

| Variable | What it is |
| --- | --- |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob store token (added when the Blob store is connected) |
| `DATABASE_URL` | Neon Postgres connection string (added by the Neon integration) |
| `DATABASE_URL_UNPOOLED` | Direct Neon connection string for the live Postgres subscription |

## Deploy your own copy

1. Fork this repo and import it into [Vercel](https://vercel.com/new).
2. Create a **public** Blob store and connect it to the project:
   ```bash
   vercel blob create-store droppad-files --access public --yes
   ```
3. Add a free Neon database from the Vercel Marketplace:
   ```bash
   vercel integration add neon
   ```
4. Create the table: run the SQL from [Database](#database) in the Neon SQL editor (or with `psql "$DATABASE_URL"`).
5. Redeploy. Every push to `main` deploys automatically after that.

## Hosting limits

The attached Vercel Blob store sets the maximum file size and total storage quota. Large attachments and downloads use more storage and transfer. Open live streams also use Vercel and Neon resources. Check each provider's usage dashboard for your plan allowances.

## Search and analytics

The homepage is canonical at `https://droppad.space/`. The About, How to use, FAQ, and Privacy pages are hosted at `https://info.droppad.space/`, with their own sitemap. Both hosts advertise their respective sitemap in `robots.txt`. Web Analytics is enabled at the Vercel project level.

## Removing things

There's no delete button on purpose: the page stays simple, and strangers with the link can't wipe it. To remove something:

- **A message:** delete its row in the Neon SQL editor, e.g. `delete from items where text = '…';`
- **A file:** delete the row as above, then the file itself in **Vercel → Storage → droppad-files**.

New rows are pushed live. Reload the board to remove a deleted row from a tab that already loaded it.

---

made with ♡ and a lot of pink
