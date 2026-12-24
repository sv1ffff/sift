# Sift

Arabic and English text, cleaned up. Invisible characters, tatweel, diacritics, doubled spaces, wrong digits, punctuation spacing, pasted HTML, duplicate and unsorted lines: switch on the ones you need and the output updates as you type.

Live: https://sift.saiff.cyou

## What it does

- Fifteen transforms on a rail between the input and the output. Each one is a pure function on a string, applied in a fixed order.
- **Arabic-aware**: removes tatweel, removes harakat, unifies `أ إ آ ٱ` to `ا`, `ى` to `ي`, optionally `ة` to `ه`, and converts Arabic-Indic digits to Latin or the other way round.
- **Text-aware**: strips zero-width and bidi control characters, collapses runs of spaces, tidies punctuation spacing without breaking `3.5`, straightens smart quotes, strips HTML tags and the common entities, removes duplicate lines, sorts lines with an Arabic collator.
- Live counts for both sides: characters, words, lines, and `before → after` with how many characters were removed.
- **Save output** writes the result to Cloudflare D1 with the list of transforms that actually changed something, and returns a share code. `/s/<code>` opens it read-only.
- English and Arabic with full RTL. The input, the output and the titles are `dir="auto"` with `unicode-bidi: plaintext`, so a paragraph takes its direction from its own first letter; every figure pair is wrapped in `dir="ltr"` with `isolate`.

## Data

Two tables in Cloudflare D1, created on first request:

```
snippets(id, owner, share_code UNIQUE, title, text, chars_in, chars_out, created_at)
snippet_transforms(id, snippet_id -> snippets.id, position, transform)
```

A saved output is a row in `snippets`, and every transform that changed the text is its own row in `snippet_transforms`, in the order it ran. The share page reads the join and shows which tools were used.

`owner` is a device key in `localStorage`: saved outputs come back on the same browser without an account.

API (edge routes): `GET /api/snippets`, `POST /api/snippets`, `GET /api/snippets/:id`, `DELETE /api/snippets/:id`, `GET /api/share/:code`.

## Design plan

- **Type**: Space Grotesk for the wordmark, the labels and the figures; IBM Plex Sans for the text itself, because the content of a text tool should be set in the plainest face on the page; IBM Plex Sans Arabic for Arabic.
- **Palette**: cool paper `#E9EEF1`, surface `#F8FBFC`, ink `#0F2530`, muted `#5A7280`, signal `#E4572E` for what is on and what changed, teal `#0E7C86` for the applied count. Dark mode swaps the paper for deep teal-black and keeps the signal colour.
- **Order**: input on the left, the rail of switches in the middle, output on the right. On a phone the rail becomes a two-column grid between the two panels, so you still see what you turned on.
- **The moment**: the change strip over the output. `170 → 160` and `−10 removed` in the signal colour is the whole promise of the tool in one line, and it moves as you type.
- Panels are outlined, not filled with shadows; the switches are the only thing on the page that looks interactive.

## Stack

Next.js (App Router) + React + TypeScript, built for Cloudflare Pages with `@cloudflare/next-on-pages`, Cloudflare D1 for storage, Tailwind CSS v4. No paid services, no accounts, no trackers, and no text ever leaves the browser unless you press save.

## Run it locally

```bash
npm install
npm run dev
```

The D1 binding for local work:

```toml
[[d1_databases]]
binding = "DB"
database_name = "sift"
database_id = "<your-id>"
```

Build and deploy:

```bash
npm run pages:build
npx wrangler pages deploy .vercel/output/static --project-name=sift
```

## Contributing

Pull requests only; `main` is protected. See `CONTRIBUTING.md`.

## License

MIT, copyright Saif Fikry. See `LICENSE`.
