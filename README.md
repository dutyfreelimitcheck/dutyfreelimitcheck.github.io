# Duty Free Limit Check

A free checker for people coming into England, Scotland or Wales. Tap the wine, tobacco, vapes and other things you're bringing, in bottles, cans and packs, and see whether each traveller is within the personal allowances: **[dutyfreelimitcheck.github.io](https://dutyfreelimitcheck.github.io/)**

It is an independent guide. It is not run or approved by the government, and it is not legal or tax advice.

## What is in here

- Four pages in plain HTML, CSS and JavaScript. No framework, cookies or tracking, and the basket never leaves the visitor's device.
- `js/limits.js` holds every limit, common size and the last-checked date. `js/check.js` does every sum, for the tool and for the checks.
- `js/tool.js` runs the checker, `js/scene.js` draws the board, the case and the doors from what is in the basket, `js/share.js` is the share button, and `js/arrive.js` lets parts fade in on scroll. The answer works without these last three.
- `video/` holds the film "Ten steps. Two doors." and its captions, and `js/film.js` plays it on the home page. Nothing of the film loads before someone presses play. `guide-1080.mp4` is only for full screen. The two `poster` pictures are smaller copies of `guide.jpg` for the page. Search engines get `guide.jpg` itself.
- 86 checks: 8 examples printed by GOV.UK, 4 from the wording in HMRC's published code, and 74 of our own.

## Tools

These need Node.js and nothing else.

| Command | What it does |
|---|---|
| `node tools/serve.js` | Shows the site at http://localhost:4175/ |
| `node tools/run-checks.js` | Runs the 86 checks |
| `node tools/second-opinion.js` | Compares the site's sums with a second, separate calculation on 20,000 random baskets |
| `node tools/update-pages.js` | Copies the figures, the bars beside the mixes and the checks into the pages, and checks that every link to another site is written the same way. Add `--check` to compare without changing anything |

## When a limit changes

1. **Look at the film first.** It says £390, 24 bottles, 18 litres, tax on all 25 bottles, "Fizz is wine now" and "from five days before". If any of these changes, take the film down until it has been made again (see below).
2. Change `js/limits.js`, including the last-checked date.
3. Change any examples in `data/test-cases.json` that the new rule affects, and the limits at the top of `tools/second-opinion.js`.
4. Run `node tools/update-pages.js`. It stops, and says why, if a check fails, an example no longer fits, a current limit was typed by hand, or the film gives an old figure. It knows the film's four figures, but not its other claims, so step 1 still needs a person.
5. Run `node tools/second-opinion.js`, then reread the examples on the pages.

### Taking the film down

1. In `index.html`, remove everything from `<!-- film:start` to `<!-- film:end -->`, the `VideoObject` line and the line that loads `js/film.js`.
2. In `index.html`, remove "Watch the film" from the footer. On the other three pages, remove it from the footer and from the top (`film-link`).
3. In `sitemap.xml`, remove the `<video:video>` part.
4. Remove the `video/` folder, so that old links and search results don't show it either.

When a new film goes up, put these back, with the new day in `uploadDate` and `video:publication_date`, and change the figures under `IN_THE_FILM` in `tools/update-pages.js`.

## Credits

- Made by [MSKWEB](https://mskweb.org), with help from Claude, an AI assistant by Anthropic.
- Onest typeface, under the SIL Open Font License (`font/LICENSE.txt`).
- Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
