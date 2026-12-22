# giribenna.com — portfolio (v2)

A quiet, text-forward portfolio for **Girish Benna**, Senior UX/UI Designer.

The design goal was a site that reads like a document rather than a showcase:
one long homepage, six case studies one level deep, and nothing moving on the
page that isn't doing a job. Each case study follows the same spine —
**problem → decision → why → what it cost** — so the trade-offs stay visible
instead of being edited out.

Static HTML, CSS and ~120 lines of vanilla JS. No framework, no build
dependencies, no `node_modules`.

---

## Running it

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

To regenerate the HTML after editing content or templates:

```bash
node build.mjs
```

Node 18+ is the only requirement, and only for the build step. The generated
site itself is plain static files.

---

## How it's put together

```
.
├── build.mjs              # generator: data + templates -> HTML
├── data/
│   ├── site.json          # name, contact, intro copy, capabilities, stats
│   ├── projects.json      # the six work entries on the homepage
│   ├── case-studies.json  # full body content for the five case studies
│   ├── experience.json    # seven roles, 2010 to present
│   ├── recommendations.json
│   └── labs.json          # side projects
├── assets/
│   ├── css/site.css       # tokens, shell, homepage
│   ├── css/case.css       # case study document styles
│   ├── js/site.js         # theme, mobile menu, scroll-spy
│   └── img/               # case study images, headshots
├── index.html             # generated
└── work/*.html            # generated (six case studies)
```

**Content lives in `data/`, never in the HTML.** The generated `.html` files are
committed so the site can be served straight from GitHub Pages, but they are
build output — edit the JSON and re-run `node build.mjs`.

---

## Editing content

### Add or change a project card

`data/projects.json`. Each entry:

| key | meaning |
|---|---|
| `t` | project title |
| `y` | client or context |
| `role`, `team`, `dur` | shown as metadata |
| `sum` | one-sentence summary on the card |
| `rich` | case study key (`apps`, `bus`, `vcd`, `fmlm`, `dsg`, `nho`) or `1` for summary-only |
| `soon` | `1` marks it "In progress" |

### Write a case study

`data/case-studies.json`. A case study is:

```js
{
  kick:  "Mobile · ride-hailing",      // eyebrow
  title: "Cutting the wait…",
  lede:  "One sentence on what it is.",
  tags:  ["…"],
  meta:  [["Client","Name","Sub-label"], …],
  img:   "cs/volta-apps/",             // image folder under assets/img/
  hero:  ["hero", "Alt text."],
  foot:  "Credit line.",
  secs:  [ [id, tocLabel, kicker, title, [ …blocks ]], … ]
}
```

A section's blocks are typed arrays. The renderer in `build.mjs` supports:

| block | shape | renders as |
|---|---|---|
| `p` | `["p", para, para, …]` | body paragraphs |
| `two` | `["two", [blockA, blockB, …]]` | two-column note pairs |
| `move` / `dark` / `line` | `[type, title, body]` | callout, inverted callout, rule-side note |
| `cards` | `["cards", [[title, body], …]]` | card grid |
| `kpis` | `["kpis", [[value, label, source?], …]]` | outcome figures |
| `judge` | `["judge", [[title, decision, cost, why], …]]` | **the trade-off grid** |
| `iter` | `["iter", imgSlug, kicker, title, [[label, body], …]]` | iteration with image |
| `lists` | `["lists", [[heading, [item, …]], …]]` | labelled lists |
| `nums` | `["nums", [[title, body], …]]` | numbered steps |
| `phases` | `["phases", [[name, note], …]]` | process strip |
| `steps` | `["steps", [label, …]]` | flow chips |
| `band` | `["band", [title, quote], [whyTitle, whyBody]]` | framing statement |
| `persona` | `["persona", name, quote, [[k, v], …]]` | persona panel |
| `table` / `tables` | see `build.mjs` | data tables |
| `quote` | `["quote", text, attribution]` | pull quote |
| `img` / `imgs` / `screens` | slug-based | figures |
| `module` | `["module", name, heading, slug, caption, [paras], [[feat, body], …], [val, label]\|null, [[dir, text], …]]` | a product module with screenshot, features and directional results |
| `swatches` | `["swatches", [[name, hex], …]]` | colour tokens |
| `bars` | `["bars", [[label, text, pct], …]]` | magnitude cue beside a stated figure |

Images are looked up against what actually exists in `assets/img/`. A block
pointing at a missing file is skipped silently rather than rendering a broken
image, so you can write a section before the artwork exists.

### Add a new case study

1. Add the entry to `data/case-studies.json` under a new key.
2. Register it in `ROUTES` and `ORDER` near the top of `build.mjs`.
3. Point a `projects.json` entry's `rich` at the same key.
4. Drop images into `assets/img/cs/<folder>/`.
5. `node build.mjs`.

---

## Design notes

**Type** — Newsreader for display, Inter for text, JetBrains Mono for
metadata and kickers. The serif carries the editorial tone; the mono keeps
labels from competing with prose.

**Colour** — warm paper (`#FAF8F3`) and ink (`#14130E`) with a single moss
accent (`#2F5D3F`) and a clay tone (`#A8491F`) reserved for cost and trade-off
labels. Dark mode is a full token re-map, not a filter.

Everything is driven by custom properties at the top of `assets/css/site.css`,
so retheming is a matter of changing one block.

**Accessibility** — verified in both themes:

- all body and label text meets WCAG AA contrast (lowest measured ratio 5.07:1)
- one `h1` per page, no skipped heading levels
- visible focus rings, a skip link, `aria-current` on the active contents entry
- the mobile menu is a proper disclosure with `aria-expanded` and Escape to close
- images carry alt text; decorative portraits use empty `alt`
- a print stylesheet drops the chrome so case studies print cleanly

**Motion** — effectively none. Hover and focus transitions only.

---

## Deploying

GitHub Pages, serving from the repository root. `.nojekyll` is committed so
Pages serves the files as-is.

Settings → Pages → Source: *Deploy from a branch* → `main` / `/ (root)`.

---

© Girish Benna. Case study text, images and recommendations are his own work.
