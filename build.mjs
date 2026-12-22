/* ============================================================
   Static site generator for giribenna portfolio.
   Reads data/*.json, writes index.html + work/*.html
   Run: node build.mjs
   ============================================================ */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const read = (p) => JSON.parse(readFileSync(join(ROOT, 'data', p), 'utf8'));

const site = read('site.json');
const CS   = read('case-studies.json');
const XP   = read('experience.json');
const KW   = read('recommendations.json');
const PR   = read('projects.json');
const LABS = read('labs.json');

/* ---------- helpers ---------- */
const esc = (s = '') => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const slugify = (s) => String(s).toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* Case study routing: data key -> output file + display name */
const ROUTES = {
  apps: { file: 'volta-apps',               short: 'Volta driver & rider apps' },
  bus:  { file: 'voltastic-intercity-bus',  short: 'Intercity bus ticketing' },
  fmlm: { file: 'first-mile-last-mile',     short: 'First mile to last mile' },
  dsg:  { file: 'design-system-governance', short: 'Design system governance' },
  nho:  { file: 'new-hire-onboarding',      short: 'New hire onboarding' },
  vcd:  { file: 'volta-central-dashboard',  short: 'Volta Central Dashboard' },
};
const ORDER = ['apps', 'bus', 'vcd', 'fmlm', 'dsg', 'nho'];

/* ============================================================
   BLOCK RENDERERS
   ============================================================ */
function renderBlock(b, ctx) {
  if (!Array.isArray(b)) return '';
  const [t, ...a] = b;

  switch (t) {
    /* prose: ['p', para, para, ...] */
    case 'p':
      return a.map((x) => `<p class="cs-p">${esc(x)}</p>`).join('\n');

    /* two-up container: ['two', [blockA, blockB, ...], [cardPairs]?] */
    case 'two': {
      const inner = (a[0] || []).map((x) => renderBlock(x, ctx)).join('\n');
      const extra = a[1] ? renderBlock(['cards', a[1]], ctx) : '';
      return `<div class="cs-two">\n${inner}\n</div>${extra ? '\n' + extra : ''}`;
    }

    /* note callouts: ['move'|'dark'|'line', title, body] */
    case 'move':
    case 'dark':
    case 'line':
      return `<div class="note note--${t}">
  <p class="note__t">${esc(a[0])}</p>
  <p>${esc(a[1])}</p>
</div>`;

    /* cards: ['cards', [[title, body], ...]] */
    case 'cards': {
      const items = a[0] || [];
      const three = items.length % 3 === 0 && items.length > 2;
      return `<div class="cs-cards${three ? ' cs-cards--3' : ''}">
${items.map(([h, p]) => `  <div class="cs-card"><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`).join('\n')}
</div>`;
    }

    /* kpis: ['kpis', [[value, label, source?], ...]] */
    case 'kpis':
      return `<ul class="kpis">
${(a[0] || []).map(([v, l, src]) => `  <li class="kpi"><b>${esc(v)}</b><span>${esc(l)}</span>${src ? `<em>${esc(src)}</em>` : ''}</li>`).join('\n')}
</ul>`;

    /* numbered list: ['nums', [[title, body], ...]] */
    case 'nums':
      return `<ol class="cs-nums">
${(a[0] || []).map(([h, p]) => `  <li><h3>${esc(h)}</h3><p>${esc(p)}</p></li>`).join('\n')}
</ol>`;

    /* labelled lists: ['lists', [[heading, [item, ...]], ...]] */
    case 'lists':
      return `<div class="cs-lists">
${(a[0] || []).map(([h, items]) => `  <div><h3>${esc(h)}</h3><ul>${(items || []).map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('\n')}
</div>`;

    /* process phases: ['phases', [[name, note], ...]] */
    case 'phases':
      return `<ol class="phases">
${(a[0] || []).map(([n, d]) => `  <li class="phase"><b>${esc(n)}</b><span>${esc(d)}</span></li>`).join('\n')}
</ol>`;

    /* step chips: ['steps', [label, ...]] */
    case 'steps':
      return `<ol class="steps">${(a[0] || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ol>`;

    /* framing band: ['band', [title, quote], [whyTitle, whyBody]] */
    case 'band': {
      const [t1, q] = a[0] || [];
      const why = a[1] || null;
      return `<div class="band">
  <p class="band__t">${esc(t1)}</p>
  <p class="band__q">${esc(q)}</p>
  ${why ? `<p class="band__why"><b>${esc(why[0])}</b>${esc(why[1])}</p>` : ''}
</div>`;
    }

    /* judgement calls: ['judge', [[title, decision, cost, why], ...]] */
    case 'judge':
      return `<div class="judge">
${(a[0] || []).map(([h, dec, cost, why]) => `  <article class="judge__item">
    <h3 class="judge__hd">${esc(h)}</h3>
    <dl class="judge__grid">
      <div class="judge__cell"><dt>The decision</dt><dd>${esc(dec)}</dd></div>
      <div class="judge__cell judge__cell--cost"><dt>What it cost</dt><dd>${esc(cost)}</dd></div>
      <div class="judge__cell judge__cell--why"><dt>Why I'd defend it</dt><dd>${esc(why)}</dd></div>
    </dl>
  </article>`).join('\n')}
</div>`;

    /* iteration: ['iter', imgSlug, kicker, title, [[label, body], ...]] */
    case 'iter': {
      const [slug, kick, title, rows] = a;
      const img = ctx.img && slug ? `${ctx.img}${slug}.jpg` : null;
      return `<article class="iter">
  <div class="iter__hd"><p class="iter__k">${esc(kick)}</p><h3>${esc(title)}</h3></div>
  <dl class="iter__body">
${(rows || []).map(([l, v]) => `    <div class="iter__cell"><dt>${esc(l)}</dt><dd>${esc(v)}</dd></div>`).join('\n')}
  </dl>
${img && ctx.has(img) ? `  <figure><img src="${ctx.base}assets/img/${img}" alt="${esc(title)}" loading="lazy" decoding="async"></figure>` : ''}
</article>`;
    }

    /* table: ['table', [colA, colB], [[a, b], ...]] */
    case 'table': {
      const [head, rows] = a;
      return `<table class="cs-table">
  <thead><tr>${(head || []).map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>
  <tbody>
${(rows || []).map((r) => `    <tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('\n')}
  </tbody>
</table>`;
    }

    /* grouped tables: ['tables', [[caption, [[k, v], ...]], ...]] */
    case 'tables':
      return `<div class="cs-cards">
${(a[0] || []).map(([cap, rows]) => `  <table class="cs-table"><caption>${esc(cap)}</caption><tbody>
${(rows || []).map(([k, v]) => `    <tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('\n')}
  </tbody></table>`).join('\n')}
</div>`;

    /* persona: ['persona', name, quote, [[k, v], ...]] */
    case 'persona': {
      const [name, quote, rows] = a;
      return `<div class="persona">
  <h3>${esc(name)}</h3>
  <blockquote>${esc(quote)}</blockquote>
  <dl>${(rows || []).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
</div>`;
    }

    /* quote: ['quote', text, attribution] */
    case 'quote':
      return `<blockquote class="cs-quote"><p>${esc(a[0])}</p><cite>${esc(a[1])}</cite></blockquote>`;

    /* single image: ['img', slug, caption] */
    case 'img': {
      const src = ctx.img ? `${ctx.img}${a[0]}.jpg` : null;
      if (!src || !ctx.has(src)) return '';
      return `<figure class="cs-fig">
  <img src="${ctx.base}assets/img/${src}" alt="${esc(a[1] || '')}" loading="lazy" decoding="async">
  ${a[1] ? `<figcaption>${esc(a[1])}</figcaption>` : ''}
</figure>`;
    }

    /* image pair: ['imgs', [[slug, caption], ...]] */
    case 'imgs': {
      const figs = (a[0] || []).map(([slug, cap]) => {
        const src = ctx.img ? `${ctx.img}${slug}.jpg` : null;
        if (!src || !ctx.has(src)) return '';
        return `  <figure class="cs-fig">
    <img src="${ctx.base}assets/img/${src}" alt="${esc(cap || '')}" loading="lazy" decoding="async">
    ${cap ? `<figcaption>${esc(cap)}</figcaption>` : ''}
  </figure>`;
      }).filter(Boolean);
      return figs.length ? `<div class="cs-figs">\n${figs.join('\n')}\n</div>` : '';
    }

    /* module: ['module', name, heading, imgSlug, caption, [paras], [[feat, body], ...], [bigVal, bigLabel]|null, [[dir, text], ...]] */
    case 'module': {
      const [name, heading, slug, cap, paras, feats, big, results] = a;
      const src = ctx.img && slug ? `${ctx.img}${slug}.jpg` : null;
      const pic = src && ctx.has(src)
        ? `  <figure class="cs-fig mod__fig">
    <img src="${ctx.base}assets/img/${src}" alt="${esc(cap || name)}" loading="lazy" decoding="async">
    ${cap ? `<figcaption>${esc(cap)}</figcaption>` : ''}
  </figure>` : '';
      return `<article class="mod">
  <header class="mod__hd">
    <p class="mod__n">${esc(name)}</p>
    <h3>${esc(heading)}</h3>
  </header>
${(paras || []).map((x) => `  <p class="cs-p">${esc(x)}</p>`).join('\n')}
${pic}
  <div class="mod__grid">
    <ul class="mod__feats">
${(feats || []).map(([f, d]) => `      <li><b>${esc(f)}</b><span>${esc(d)}</span></li>`).join('\n')}
    </ul>
    <div class="mod__side">
${big ? `      <p class="mod__big"><b>${esc(big[0])}</b><span>${esc(big[1])}</span></p>` : ''}
      <ul class="mod__res">
${(results || []).map(([dir, text]) => `        <li data-dir="${esc(dir)}"><span class="mod__arrow" aria-hidden="true">${dir === 'up' ? '&uarr;' : '&darr;'}</span>${esc(text)}</li>`).join('\n')}
      </ul>
    </div>
  </div>
</article>`;
    }

    /* swatches: ['swatches', [[name, hex], ...]] */
    case 'swatches':
      return `<ul class="swatches">
${(a[0] || []).map(([n, hex]) => `  <li><span class="swatch" style="background:${esc(hex)}"></span><b>${esc(n)}</b><code>${esc(hex)}</code></li>`).join('\n')}
</ul>`;

    /* bars: ['bars', [[label, text, pct], ...]]
       A magnitude cue, not a precise chart: the figure is always stated in text. */
    case 'bars': {
      const rows = a[0] || [];
      const max = Math.max(...rows.map((r) => Number(r[2]) || 0), 1);
      return `<table class="bars">
  <tbody>
${rows.map(([label, text, pct]) => `    <tr>
      <th scope="row">${esc(label)}</th>
      <td>${esc(text)}</td>
      <td class="bars__cell"><span class="bars__track"><span class="bars__fill" style="inline-size:${Math.round((Number(pct) || 0) / max * 100)}%"></span></span></td>
    </tr>`).join('\n')}
  </tbody>
</table>`;
    }

    /* screens: ['screens', [[slug, label, body], ...]] */
    case 'screens': {
      const items = (a[0] || []).map(([slug, label, body]) => {
        const src = ctx.img ? `${ctx.img}${slug}.jpg` : null;
        const pic = src && ctx.has(src)
          ? `<img src="${ctx.base}assets/img/${src}" alt="${esc(label)}" loading="lazy" decoding="async">` : '';
        return `  <div class="screen">${pic}<b>${esc(label)}</b><p>${esc(body)}</p></div>`;
      });
      return `<div class="screens">\n${items.join('\n')}\n</div>`;
    }

    default:
      return '';
  }
}

/* ============================================================
   SHELL
   ============================================================ */
const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,300..500&family=Inter:wght@400;500&family=JetBrains+Mono:wght@500&display=swap">`;

function shell({ title, desc, base = '', css = [], body, canonical }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${canonical ? `<link rel="canonical" href="${esc(canonical)}">` : ''}
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#FAF8F3" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#131310" media="(prefers-color-scheme: dark)">
${FONTS}
${css.map((c) => `<link rel="stylesheet" href="${base}assets/css/${c}">`).join('\n')}
<script>try{var t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t;}catch(e){}</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${navHTML(base)}
<main id="main">
${body}
</main>
${footHTML(base)}
<script src="${base}assets/js/site.js" defer></script>
</body>
</html>`;
}

function navHTML(base) {
  return `<header class="nav" id="nav">
  <div class="wrap nav__in">
    <a class="nav__brand" href="${base}index.html">Girish <span>Benna</span></a>
    <nav class="nav__links" aria-label="Primary">
      <a href="${base}index.html#work">Work</a>
      <a href="${base}index.html#approach">Approach</a>
      <a href="${base}index.html#experience">Experience</a>
      <a href="${base}index.html#lab">Lab</a>
      <a href="${base}${site.resume}">Résumé</a>
    </nav>
    <button class="nav__burger" id="burger" type="button" aria-expanded="false" aria-controls="navpanel" aria-label="Open menu">
      <svg class="m" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
      <svg class="x" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
    </button>
    <button class="themer" id="themer" type="button" aria-label="Switch colour theme">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>
    </button>
    <a class="btn nav__cta" href="mailto:${site.email}">Let's talk</a>
  </div>
  <div class="nav__panel" id="navpanel" data-open="false">
    <div class="wrap">
      <ul>
        <li><a href="${base}index.html#work">Work</a></li>
        <li><a href="${base}index.html#approach">Approach</a></li>
        <li><a href="${base}index.html#experience">Experience</a></li>
        <li><a href="${base}index.html#lab">Lab</a></li>
        <li><a href="${base}${site.resume}">R&eacute;sum&eacute;</a></li>
        <li><a href="mailto:${site.email}">Let's talk</a></li>
      </ul>
    </div>
  </div>
</header>`;
}

function footHTML(base) {
  return `<footer class="foot" id="contact">
  <div class="wrap">
    <p class="hero__eyebrow">Open to senior product &amp; design-system roles</p>
    <p class="foot__big">Let's make something people love using.</p>
    <a class="foot__mail" href="mailto:${site.email}">${site.email}</a>
    <p style="margin-top:var(--sp-3)"><button class="copybtn" id="copymail" type="button" data-mail="${site.email}">Copy email</button></p>
    <div class="foot__row">
      <p>Based in ${esc(site.location)} · © ${new Date().getFullYear()} ${esc(site.name)}</p>
      <nav class="foot__links" aria-label="Elsewhere">
        <a href="${site.linkedin}" rel="noopener">LinkedIn</a>
        <a href="${site.behance}" rel="noopener">Behance</a>
        <a href="${site.github}" rel="noopener">GitHub</a>
        <a href="${base}${site.resume}">Résumé</a>
      </nav>
    </div>
  </div>
</footer>`;
}

/* ============================================================
   HOMEPAGE
   ============================================================ */
function buildHome() {
  const hero = `<section class="hero">
  <div class="wrap">
    <p class="hero__eyebrow">${esc(site.role)} · ${esc(site.location)}</p>
    <h1 class="hero__title">${esc(site.tagline)}</h1>
    <div class="hero__intro">
${site.intro.map((p) => `      <p>${esc(p)}</p>`).join('\n')}
    </div>
    <div class="hero__actions">
      <a class="btn" href="#work">Read the case studies</a>
      <a class="btn btn--ghost" href="${site.resume}">Download résumé</a>
    </div>
    <ul class="stats">
${site.stats.map(([b, s]) => `      <li><b>${esc(b)}</b><span>${esc(s)}</span></li>`).join('\n')}
    </ul>
  </div>
</section>`;

  /* --- work --- */
  const workRows = PR.map((p, i) => {
    const key = typeof p.rich === 'string' ? p.rich : null;
    const route = key ? ROUTES[key] : null;
    const n = String(i + 1).padStart(2, '0');
    const tags = [p.y, p.dur].filter(Boolean);
    const inner = `
      <p class="work__n">${n}</p>
      <div>
        <h3 class="work__t">${esc(p.t)}</h3>
        <p class="work__s">${esc(p.sum)}</p>
        <div class="work__tags">
          <span class="tag tag--soft">${esc(p.role)}</span>
${tags.map((t) => `          <span class="tag">${esc(t)}</span>`).join('\n')}
${p.soon ? `          <span class="badge-soon">In progress</span>` : ''}
        </div>
      </div>
      <div class="work__meta">
        <span>${esc(p.team)}</span>
        ${route ? `<span class="go">Read the case study &rarr;</span>` : `<span>Summary only</span>`}
      </div>`;
    return `  <article class="work__item${route ? '' : ' work__item--soon'}">
    ${route
      ? `<a class="work__link" href="work/${route.file}.html">${inner}
    </a>`
      : `<div class="work__link">${inner}
    </div>`}
  </article>`;
  }).join('\n');

  const work = `<section class="sect" id="work">
  <div class="wrap">
    <div class="shead">
      <p class="shead__k">Selected work</p>
      <h2>Six projects, written with the trade-offs left in</h2>
      <p>Ride-hailing, intercity travel, multimodal service design, enterprise operations and design system governance. Five have full case studies.</p>
    </div>
    <div class="work">
${workRows}
    </div>
  </div>
</section>`;

  /* --- approach --- */
  const caps = `<section class="sect" id="approach">
  <div class="wrap">
    <div class="shead">
      <p class="shead__k">What I do</p>
      <h2>Three things, and the overlap between them</h2>
    </div>
    <div class="caps">
${site.capabilities.map((c) => `      <article class="cap">
        <p class="cap__n">${esc(c.n)}</p>
        <h3>${esc(c.t)}</h3>
        <p>${esc(c.d)}</p>
        <ul>${c.tags.map((t) => `<li class="tag">${esc(t)}</li>`).join('')}</ul>
      </article>`).join('\n')}
    </div>
  </div>
</section>`;

  /* --- experience --- */
  const xp = `<section class="sect" id="experience">
  <div class="wrap">
    <div class="shead">
      <p class="shead__k">Experience</p>
      <h2>Fourteen years, seven companies, one direction of travel</h2>
      <p>Started in advertising as a graphic designer. Now designing enterprise health software and the system that holds it together.</p>
    </div>
    <div class="xp">
${XP.map((e, i) => {
      const next = XP[i - 1];
      const until = e.now ? 'Present' : (next ? next.yr : '');
      return `      <article class="xp__row">
        <p class="xp__when">${esc(e.yr)}${until ? ` — ${esc(until)}` : ''}</p>
        <div>
          <div class="xp__co">
            <h3>${esc(e.co)}</h3>
            <span class="sub">${esc(e.sub)}</span>
            ${e.now ? '<span class="now">Now</span>' : ''}
          </div>
          <p class="xp__role">${esc(e.role)}</p>
          <ul class="xp__pts">
${(e.pts || []).map((p) => `            <li>${esc(p)}</li>`).join('\n')}
          </ul>
        </div>
      </article>`;
    }).join('\n')}
    </div>
  </div>
</section>`;

  /* --- lab --- */
  const lab = `<section class="sect" id="lab">
  <div class="wrap">
    <div class="shead">
      <p class="shead__k">Lab</p>
      <h2>Built outside work, with AI as the coding partner</h2>
      <p>Small tools I wanted to exist. Each one is a real, running thing rather than a concept.</p>
    </div>
    <div class="labs">
${LABS.map((l) => {
      const href = l.live || `${site.github}/${l.repo}`;
      return `      <a class="lab" href="${esc(href)}" rel="noopener">
        <h3>${esc(l.n)}</h3>
        <p>${esc(l.d)}</p>
        <p class="lab__lang"><span class="dot" style="background:${esc(l.lc)}"></span>${esc(l.lang)}</p>
        <ul style="display:flex;flex-wrap:wrap;gap:.4rem">${(l.tags || []).map((t) => `<li class="tag">${esc(t)}</li>`).join('')}</ul>
      </a>`;
    }).join('\n')}
    </div>
  </div>
</section>`;

  /* --- recommendations --- */
  const recs = `<section class="sect" id="words">
  <div class="wrap">
    <div class="shead">
      <p class="shead__k">Kind words</p>
      <h2>From people I've worked with</h2>
      <p>Recommendations written on LinkedIn by managers, engineers and fellow designers.</p>
    </div>
    <div class="recs">
${KW.map((k) => `      <figure class="rec">
        <blockquote>${esc(k.q)}</blockquote>
        <figcaption class="rec__who">
          <img src="assets/img/${esc(k.ph)}" alt="" loading="lazy" decoding="async" width="42" height="42">
          <span>
            <b>${k.li ? `<a href="${esc(k.li)}" rel="noopener">${esc(k.n)}</a>` : esc(k.n)}</b>
            <span>${esc(k.r)}</span>
          </span>
        </figcaption>
      </figure>`).join('\n')}
    </div>
  </div>
</section>`;

  return shell({
    title: `${site.name} — ${site.role} in ${site.location.split(',')[0]}`,
    desc: site.metaDescription,
    css: ['site.css'],
    base: '',
    body: [hero, work, caps, xp, lab, recs].join('\n'),
  });
}

/* ============================================================
   CASE STUDY PAGES
   ============================================================ */
function buildCase(key, idx) {
  const d = CS[key];
  const route = ROUTES[key];
  const base = '../';
  const have = new Set(imageIndex);
  const ctx = { img: d.img || '', base, has: (p) => have.has(p) };

  /* sections: [id, navLabel, kicker, title, blocks] */
  const secs = d.secs.map((s) => {
    const blocks = s.filter(Array.isArray).pop();
    const [id, nav, kick, title] = s;
    const inner = (Array.isArray(blocks) ? blocks : [])
      .map((b) => renderBlock(b, ctx)).filter(Boolean).join('\n');
    return { id, nav, kick, title, html: `<section class="cs-sec" id="sec-${esc(id)}" aria-labelledby="h-${esc(id)}">
  <p class="cs-sec__k">${esc(kick)}</p>
  <h2 class="cs-sec__t" id="h-${esc(id)}">${esc(title)}</h2>
${inner}
</section>` };
  });

  const toc = `<nav class="toc" aria-label="Contents">
  <p class="toc__t">Contents</p>
  <ol>
${secs.map((s) => `    <li><a href="#sec-${esc(s.id)}">${esc(s.nav)}</a></li>`).join('\n')}
  </ol>
</nav>`;

  const heroSrc = d.hero && d.img ? `${d.img}${d.hero[0]}.jpg` : null;
  const heroFig = heroSrc && have.has(heroSrc)
    ? `    <figure class="cs-fig cs-hero">
      <img src="${base}assets/img/${heroSrc}" alt="${esc(d.hero[1] || '')}" fetchpriority="high" decoding="async">
      ${d.hero[1] ? `<figcaption>${esc(d.hero[1])}</figcaption>` : ''}
    </figure>` : '';

  const head = `<section class="cs-head">
  <div class="wrap">
    <p class="cs-kick">${esc(d.kick)}</p>
    <h1 class="cs-title">${esc(d.title)}</h1>
    <p class="cs-lede">${esc(d.lede)}</p>
    <div class="cs-tags">${(d.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
    <dl class="cs-meta">
${(d.meta || []).map(([k, v, sub]) => `      <div><dt>${esc(k)}</dt><dd><b>${esc(v)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</dd></div>`).join('\n')}
    </dl>
${heroFig}
  </div>
</section>`;

  /* prev / next */
  const prevKey = ORDER[idx - 1];
  const nextKey = ORDER[idx + 1];
  const navRow = `<div class="cs-next">
  <div>${prevKey ? `<span class="cs-next__f">Previous</span><a class="cs-next__t" href="${ROUTES[prevKey].file}.html">${esc(ROUTES[prevKey].short)}</a>` : `<span class="cs-next__f">Back</span><a class="cs-next__t" href="${base}index.html#work">All work</a>`}</div>
  <div style="text-align:right">${nextKey ? `<span class="cs-next__f">Next</span><a class="cs-next__t" href="${ROUTES[nextKey].file}.html">${esc(ROUTES[nextKey].short)}</a>` : `<span class="cs-next__f">Back</span><a class="cs-next__t" href="${base}index.html#work">All work</a>`}</div>
</div>`;

  const body = `${head}
<div class="wrap cs-body">
${toc}
  <div>
${secs.map((s) => s.html).join('\n')}
    <div class="cs-foot">
      <p class="cs-foot__note">${esc(d.foot || '')}</p>
${navRow}
    </div>
  </div>
</div>`;

  return shell({
    title: `${d.title} — ${site.name}`,
    desc: d.lede,
    css: ['site.css', 'case.css'],
    base,
    body,
  });
}

/* ============================================================
   RUN
   ============================================================ */
import { readdirSync, statSync } from 'node:fs';
function walk(dir, prefix = '') {
  let out = [];
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) out = out.concat(walk(p, prefix + f + '/'));
    else out.push(prefix + f);
  }
  return out;
}
const imageIndex = existsSync(join(ROOT, 'assets/img')) ? walk(join(ROOT, 'assets/img')) : [];

mkdirSync(join(ROOT, 'work'), { recursive: true });
writeFileSync(join(ROOT, 'index.html'), buildHome());
console.log('✓ index.html');

ORDER.forEach((k, i) => {
  const out = join(ROOT, 'work', ROUTES[k].file + '.html');
  writeFileSync(out, buildCase(k, i));
  console.log('✓ work/' + ROUTES[k].file + '.html');
});

writeFileSync(join(ROOT, '.nojekyll'), '');
console.log('✓ .nojekyll');
console.log(`\n${imageIndex.length} images indexed.`);
