# Shelfmark

A catalog of the paper books on your shelves at home. Point your phone at a barcode and the book lands in a table you
can sort, filter and export. It's made for one household and a library that is mostly Romanian.

<p align="center">
  <img src="docs/images/hero.webp" width="100%" alt="The Library in the Covers view: plain coloured covers with title and author, among them Amintiri din copilărie by Ion Creangă, Poezii by Mihai Eminescu and Maitreyi by Mircea Eliade, under a header with Table and Covers, saved views and Filter and sort">
</p>

**Status:** Personal tool, live since October 2026. `main` runs ahead of the deployed copy, and the pictures show
`main`. The [status page](corpus/wiki/status.md) says which parts still wait for a deploy or a try on a real phone.

A shelfmark is what librarians call the mark that tells you where a book sits on the shelf.

## What it does

- Adds a book from its barcode, through the phone's camera, a USB scanner or a typed ISBN. It warns you when you already
  own the book, and nothing is saved until you confirm.
- Looks a number up in Open Library, then in three Romanian library catalogs, then in a local copy of the national
  library's lists of new books. Google Books comes last, and only if you give it a key.
- Finds `Pădurea spânzuraților` when you type `padurea`.
- Edits many books at once: move them to a shelf, set a status, add or remove tags.
- Answers "do I own this?" without a network. Scans made in a shop with no signal wait on the phone and are looked up
  later.
- Keeps a wishlist and suggests what to want next, ranked on your own server by a small local model.
- Exports to Excel or CSV, and backs up to one SQLite file with the covers inside.

Expect to type in many Romanian books yourself. Measured in October 2026, the free ISBN databases knew 92% of the
English books tried and 12 to 20% of the Romanian ones. That is why the Romanian catalogs are asked too, and why the app
can read the publisher's data block from a photo of the copyright page.

It stores no ebooks, tracks no prices and has no loans or reviews.

## Screenshots

| Three books ticked for a change in one go | A book's own page |
|---|---|
| ![The library as a table sorted by year: three rows are ticked, and the header offers Move to shelf, Set your status, Add tags, Remove tags and Delete](docs/images/library-table.webp) | ![The page of Enigma Otiliei by George Călinescu: the drawn cover, its shelf and status, a card about this copy with format, condition, tag and note, and a card about the book](docs/images/book-page.webp) |

| Search ignores diacritics | When no catalog knows the number |
|---|---|
| <img src="docs/images/phone-search.webp" width="300" alt="The library on a phone: padurea in the search box finds one book of 27, Pădurea spânzuraților by Liviu Rebreanu"> | <img src="docs/images/phone-add.webp" width="300" alt="Add a book on a phone after a lookup that found nothing: a note on the catalogs asked, and a form to fill in by hand"> |

The account is a `demo` one with 27 classics, and the covers are the ones the app draws when it has no picture. See
[docs/images/shots.md](docs/images/shots.md).

## How it works

```mermaid
flowchart LR
  web["web/<br/>React PWA"] -- "/shelfmark-api/*" --> api["server/<br/>Fastify"]
  api --> db[("SQLite<br/>books and covers")]
  api -- "ISBN lookup" --> ol["Open Library"]
  api -- "Z39.50" --> libs["Romanian library catalogs"]
  api -. "with a key" .-> gb["Google Books"]
  api -. "Sign in with Ward (optional)" .-> ward["Ward"]
```

The browser holds the whole library, so sorting and filtering never wait for the server. Lookups go through a queue and
a cache on the server, which also keeps the covers. The camera scanner uses the browser's own barcode reader where there
is one and a WebAssembly one where there isn't. More in [docs/architecture.md](docs/architecture.md).

## Run it locally

You need Node 26 or later and npm 11.21.3 or later.

```bash
npm install
cp .env.example .env                # optional, the defaults work
npm run seed -w @shelfmark/server   # makes your account, asks for a username and password
npm run dev
```

Open <http://localhost:5176/shelfmark/>. A phone's camera only works over HTTPS, so to scan from a phone on the same
network run `npm run dev:https` instead. [docs/getting-started.md](docs/getting-started.md) covers that, the settings
and the tests.

## Project layout

| Path | What lives there |
|---|---|
| `shared/` | The API contract, the book's fields, ISBN parsing |
| `server/` | The API, the lookups, covers, backup, recommendations |
| `web/` | The app |
| `infrastructure/` | The API's Dockerfile and compose file |
| `docs/` | Setup, architecture, user flows, and the images used here |
| `corpus/` | The project's wiki and the briefs that built it |

## Docs

- [docs/](docs/README.md): setup, architecture, the main flows as charts, the deploy steps
- [corpus/](corpus/index.md): decisions, the lookup measurements, where things stand
- [DESIGN.md](DESIGN.md) and [PRODUCT.md](PRODUCT.md): how it looks, and who it's for

## License

No license yet; all rights reserved.
