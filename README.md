![The editor of PixelProof: one screen on a blue and a magenta field, split down the middle, with five numbered changes and a list that shows each of them before and after](.github/screenshot.jpg)

# PixelProof

Find every difference between two screenshots. PixelProof lays them on each other, compares every pixel and gathers what changed into numbered areas. It runs in the browser, and nothing is uploaded.

**[Open PixelProof](https://pixelproof.deadlymind.com/?look=new)**, or play against it first: on the home page, seven things have changed on the screen of a lighthouse keeper. The engine needs some milliseconds to find them.

## What it can do

- **Areas.** Changed pixels that lie close together become one numbered area, shown in a list with a picture before and after. `N` and `P` go from one to the next, and the view follows.
- **Five views.** Split, blend, overlay, difference and mask, up to 3,200 % large, with the colour values of any pixel.
- **What counts.** A tolerance that weighs colours the way people see them, smoothed edges that are recognised and left out, and zones for a clock, an avatar or an advert. Whatever differs without counting is named, with a click to count it. “Identical” is only said when every pixel of both files is the same.
- **What only moved.** When a page has slipped by a few pixels, PixelProof notices and offers to put it back. When rows were added or removed, such as a banner, it lines up the rest.
- **Whole folders.** Drop two folders or a heap of files. Pairs are found by name (`before/home.png` with `after/home.png`, `home-expected.png` with `home-actual.png`, `home-1.4.png` with `home-1.5.png`) and sorted by how much changed.
- **Results.** The view as a PNG, before, after and difference side by side, one HTML report with everything inside it, JSON for scripts, a Markdown table for a ticket.

There is undo and redo, keys for the usual steps (press `?`), a search for every action (`Ctrl K`), 20 languages, a light and a dark theme, and it works offline. The last work is there again on the next visit.

## Two designs

Two designs of this app live at the same address: the classic one, which visitors see first, and this new one. The button in the header changes between them, and a cookie remembers the choice. The branch `new-design` holds the finished state of the new design, [`main`](https://github.com/Deadlymind/pixelproof/tree/main) the classic one. `.github/workflows/publish.yml` on `main` builds both and publishes them together, and `src/design/` explains how the change works.

## Privacy

Pictures are opened, compared and exported on your device. There is no account, no upload, no analytics and no tracking cookie. The last pair or set, the language and the theme stay in the storage of your browser, and [the privacy page](https://pixelproof.deadlymind.com/privacy/?look=new) has a button that clears the saved work. The one cookie there is remembers the design if you change it.

## How it is built

A static site: Next.js, React and TypeScript, exported to plain files. There is no library for pictures. The engine is a few files without any dependency in `src/engine`. It runs in a web worker (or on the page, where a worker cannot start) and has unit tests for every step:

| File | What it does |
| --- | --- |
| `diff.ts` | Distance between two colours in YIQ, weighted for the eye (Kotsarenko and Ramos, 2010), and recognition of smoothed edges (after Vyšniauskas, 2009) |
| `areas.ts` | Joins changed pixels that are up to a given distance apart, in one pass over the rows |
| `shift.ts` | Finds a move of the whole picture: profiles of all edges give a few likely moves, then points on strong edges vote on them, so that real changes do not get in the way |
| `rows.ts` | Lines up two pictures like two versions of a text, with rows of pixels as its lines |
| `frame.ts`, `ruler.ts` | Lay two pictures of any size on each other, and turn places on smaller copies into those of the files |
| `match.ts` | Finds the partner of a picture by its name |
| `compare.ts`, `bench.ts` | Put the steps together and keep the last pair, so that a new tolerance does not read the pictures again |

- `src/studio` is the workspace, `src/game` the game on the home page, `src/guide` the drawings of the guide: the same engine compares them while the site is built.
- `src/scenes` draws the invented app for the game and the examples, on a canvas and as SVG from one description.
- `src/kit` is shared by all apps of [Loadout](https://deadlymind.com/en/loadout): launcher, command palette, drafts, messages.

Pictures of more than 16 million pixels are made smaller before they are compared, both by the same factor, because the canvas of many phones ends there. The editor says so when it happens.

## Development

Node.js 26 and npm 12.

```sh
npm ci
npm run dev        # http://localhost:3000
npm run check      # lint, types, unit tests and the static build in out/
npm run e2e        # browser tests against out/, in the Chrome that is installed
```

To host it yourself, build it with your own address, `NEXT_PUBLIC_SITE_URL=https://example.com npm run build`, and serve `out/` with any web server.

A push to `main` builds both designs and publishes them as the `live` release, which the web server fetches.
