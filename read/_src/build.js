// Builds the web editions of the guide: read/_src/<slug>.html fragments + the template below ->
// read/<slug>.html (Practitioner), read/explorer/<slug>.html, read/developer/<slug>.html, a contents page for each,
// and read/read.css. One fragment holds all three editions; see ed.js for the data-ed marker.
// No dependencies. Run from anywhere:  node read/_src/build.js
// (The _src folder starts with an underscore so GitHub Pages does not publish it.)
'use strict';
const fs = require('fs'), path = require('path'), pick = require('./ed.js');
const SRC = __dirname, OUT = path.join(SRC, '..'), FONTS = path.join(OUT, '..', 'fonts');

const REL = '2026.12.10', REL_DATE = '10 December 2026';
// dir '' = read/ itself: Practitioner is the edition "Read online" opens
const EDS = [
  { key: 'e', name: 'Explorer', dir: 'explorer', who: 'Never opened a terminal' },
  { key: 'p', name: 'Practitioner', dir: '', who: 'Installs software, follows guides' },
  { key: 'd', name: 'Developer', dir: 'developer', who: 'Writes code, runs servers' },
];

// [slug, number shown, title] in reading order
const PARTS = [
  ['Start here', [
    ['read-this-first', '', 'Read this first'],
    ['on-one-page', '', 'The guide on one page']]],
  ['Part I · Foundations', [
    ['01-the-big-picture', '01', 'The big picture'],
    ['02-how-a-language-model-works', '02', 'How a language model works'],
    ['03-four-numbers', '03', 'Four numbers that decide everything']]],
  ['Part II · Building it', [
    ['04-hardware', '04', 'Hardware: the box'],
    ['05-operating-system', '05', 'The operating system'],
    ['06-choosing-the-model', '06', 'Choosing the model'],
    ['07-where-models-live', '07', 'Where models live'],
    ['08-the-engine', '08', 'The engine'],
    ['09-installing-it', '09', 'Installing it: let an AI do the work']]],
  ['Part III · Using it', [
    ['10-the-api', '10', 'The API: how you talk to it'],
    ['11-the-apps', '11', 'The apps'],
    ['12-secure-remote-access', '12', 'Secure remote access'],
    ['13-tools-and-mcp', '13', 'Tools and MCP'],
    ['14-connectors', '14', 'Connectors: plugging in your business'],
    ['15-working-with-it-every-day', '15', 'Working with it every day'],
    ['16-agents', '16', 'Agents: letting it work for you'],
    ['17-the-hybrid-team', '17', 'The hybrid team: Claude plans, your model builds'],
    ['18-operations-law-and-loose-ends', '18', 'Operations, law and loose ends'],
    ['19-what-people-actually-do', '19', 'What people actually do with it']]],
  ['Reference', [
    ['ref-first-30-days', '+', 'Your first 30 days'],
    ['ref-templates', '+', 'Templates: copy and use'],
    ['ref-exact-names', '+', 'Exact names: look it up'],
    ['ref-glossary', '+', 'Glossary'],
    ['ref-sources', '+', 'Sources and where to go next']]],
];

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const text = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const cut = (t, n) => t.length > n ? t.slice(0, n - 3).replace(/\s+\S*$/, '') + '…' : t;
const isNum = p => /^\d+$/.test(p.no);

// a fragment may only use what reader.css knows how to draw
function check(p, ed) {
  const bad = [];
  if (!p.leadHtml) bad.push('does not start with <p class="lead">');
  if (/<(h1|script|style|html|body|head)\b/i.test(p.raw)) bad.push('forbidden element');
  (p.raw.match(/style="[^"]*"/g) || []).forEach(s => { if (!/^style="--v:\s*[\d.]+;?"$/.test(s)) bad.push('inline ' + s); });
  const known = ['lead', 'small', 'note', 'note-label', 'table-wrap', 'terms', 'flow', 'layers', 'bars', 'bar-row', 'bar-label', 'bar', 'bar-val', 'cards', 'card'];
  (p.raw.match(/class="[^"]*"/g) || []).forEach(c => c.slice(7, -1).split(/\s+/).forEach(k => { if (!known.includes(k)) bad.push('unknown class ' + k); }));
  if (bad.length) console.warn(ed.name + ' ' + p.slug + ': ' + [...new Set(bad)].join('; '));
}

// marks the section being read in the "on this page" list; without it the list is still plain links
const SPY = `<script>(function(){var l=document.querySelectorAll('.here a'),m={};if(!l.length||!window.IntersectionObserver)return;var o=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){l.forEach(function(a){a.removeAttribute('aria-current')});m[e.target.id].setAttribute('aria-current','true')}})},{rootMargin:'-80px 0px -65% 0px'});l.forEach(function(a){var h=document.getElementById(a.hash.slice(1));m[h.id]=a;o.observe(h)})})()</script>
`;

// reading time of every edition, for the edition cards on the contents pages
const words = ed => PARTS.reduce((n, [, list]) => n + list.reduce((m, [slug]) => m + Math.max(1, Math.round(text(pick(fs.readFileSync(path.join(SRC, slug + '.html'), 'utf8'), ed.key)).split(' ').length / 220)), 0), 0);
EDS.forEach(ed => { ed.min = words(ed); });

let total = 0;
for (const ed of EDS) {
  const OUTD = path.join(OUT, ed.dir), up = ed.dir ? '../' : '', root = up + '../';   // up = read/, root = the site
  const PDF = root + 'files/releases/' + REL + '/self-hosted-ai-field-guide-' + ed.name.toLowerCase() + '-' + REL + '.pdf';
  fs.mkdirSync(OUTD, { recursive: true });

  const pages = [];
  for (const [part, list] of PARTS) for (const [slug, no, title] of list) {
    const file = path.join(SRC, slug + '.html');
    if (!fs.existsSync(file)) { console.warn('missing fragment, skipped: ' + slug); continue; }
    const raw = pick(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''), ed.key).trim();
    const leadHtml = (raw.match(/^<p class="lead">([\s\S]*?)<\/p>/) || [])[1] || '';
    const heads = [], seen = {};
    const body = raw.replace(/^<p class="lead">[\s\S]*?<\/p>\s*/, '').replace(/<h2>([\s\S]*?)<\/h2>/g, (m, h) => {
      let id = text(h).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section';
      if (seen[id]) id += '-' + (++seen[id]); else seen[id] = 1;
      heads.push([id, text(h)]);
      return '<h2 id="' + id + '">' + h + '</h2>';
    });
    pages.push({ part, slug, no, title, raw, body, leadHtml, heads, lead: text(leadHtml), min: Math.max(1, Math.round(text(raw).split(' ').length / 220)) });
  }
  const byNo = {}; pages.forEach(p => { if (isNum(p)) byNo[+p.no] = p.slug; });
  const minutes = pages.reduce((n, p) => n + p.min, 0);

  // "chapter 6" in running text becomes a link to that chapter (not inside links, code or headings)
  const linkChapters = (html, self) => {
    let skip = 0;
    return html.split(/(<[^>]+>)/).map(t => {
      if (t[0] === '<') { if (/^<(a|code|pre|h2|h3)\b/i.test(t)) skip++; else if (/^<\/(a|code|pre|h2|h3)>/i.test(t)) skip--; return t; }
      return skip ? t : t.replace(/\b[Cc]hapter (\d{1,2})\b/g, (m, n) => byNo[+n] && byNo[+n] !== self ? '<a href="' + byNo[+n] + '.html">' + m + '</a>' : m);
    }).join('');
  };

  // the same page in the other editions ('' = that edition's contents page)
  const eds = file => '<nav class="seg eds" aria-label="Edition">' + EDS.map(o => o === ed
    ? '<span aria-current="true">' + o.name + '</span>'
    : '<a href="' + ((up + (o.dir ? o.dir + '/' : '') + file) || './') + '">' + o.name + '</a>').join('') + '</nav>';

  const head = (title, desc, cls) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#ffffff">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect width='16' height='16' rx='3' fill='%233a1512'/%3E%3C/svg%3E">
<link rel="stylesheet" href="${up}read.css">
</head>
<body class="ed-${ed.key}${cls ? ' ' + cls : ''}">
<header class="bar">
  <a class="brand" href="${root}" aria-label="Selfhosted AI, home"><span class="mark" aria-hidden="true"><i></i><i></i><i></i></span><span>Selfhosted AI</span></a>
  <nav aria-label="Guide"><a href="./">Contents</a><span class="seg" role="group" aria-label="Format"><span aria-current="true">Web</span><a href="${root}#editions" aria-label="PDF editions">PDF</a></span></nav>
</header>
`;
  const foot = `<footer class="foot">Self-Hosted AI: A Field Guide · ${ed.name} Edition · Release ${REL}. This is the web version; the same text is in the <a href="${PDF}">${ed.name} PDF</a>. All three editions can be read online or <a href="${root}#editions">downloaded as PDFs</a>. Versions and figures are a snapshot.</footer>
</body>
</html>
`;
  const suffix = (ed.dir ? ' · ' + ed.name + ' Edition' : '') + ' · Self-Hosted AI Field Guide';

  const toc = cur => '<nav class="toc" aria-label="Chapters">' + PARTS.map(([part]) => {
    const items = pages.filter(p => p.part === part); if (!items.length) return '';
    return '<p>' + esc(part) + '</p>' + items.map(p => `<a href="${p.slug}.html"${p === cur ? ' aria-current="page"' : ''}><span>${p.no}</span>${esc(p.title)}</a>`).join('');
  }).join('') + '</nav>';

  pages.forEach((p, i) => {
    check(p, ed);
    const prev = pages[i - 1], next = pages[i + 1];
    const here = p.heads.length > 1 ? '<nav class="here" aria-label="On this page"><p>On this page</p>' + p.heads.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('') + '</nav>' : '';
    const html = head(p.title + suffix, cut(p.lead, 158) || p.title, 'chapter') +
`<div class="shell has-toc">
${toc(p)}
<main>
<article>
<header class="open">
<p class="eyebrow">${esc(p.part)}</p>
${isNum(p) ? '<p class="num" aria-hidden="true">' + p.no + '</p>' : ''}
<h1>${esc(p.title)}</h1>
${p.leadHtml ? '<p class="lead">' + linkChapters(p.leadHtml, p.slug) + '</p>' : ''}
<div class="row"><p class="meta">${isNum(p) ? '<span>Chapter ' + +p.no + ' of 19</span>' : ''}<span>${p.min} min read</span></p>${eds(p.slug + '.html')}</div>
</header>
${linkChapters(p.body, p.slug)}
</article>
<nav class="pager" aria-label="Previous and next">
${prev ? `<a rel="prev" href="${prev.slug}.html"><span>Previous</span>${esc(prev.title)}</a>` : ''}${next ? `<a rel="next" href="${next.slug}.html"><span>Next</span>${esc(next.title)}</a>` : ''}
</nav>
</main>
${here}
</div>
` + foot.replace('</body>', (here ? SPY : '') + '</body>');
    fs.writeFileSync(path.join(OUTD, p.slug + '.html'), html);
  });

  // contents page
  const index = head('Read online' + suffix, 'Read the Self-Hosted AI Field Guide in your browser: 19 chapters, from the first graphics card to agents, in three editions. Or download the PDF.') +
`<div class="shell">
<main>
<div class="cover">
<div>
<p class="eyebrow">Web edition <span>Release ${REL}</span></p>
<h1>Read the guide online</h1>
<p class="lead">All 19 chapters in your browser, one page each. No download and no account.</p>
<div class="pick" role="group" aria-label="Edition">
<p class="pick-label">Pick your depth</p>
<div class="pick-grid">
${EDS.map(o => { const body = '<b>' + o.name + '</b><i>' + o.min + ' min</i><span>' + o.who + '</span>'; return o === ed
  ? '<div class="ed-card c' + o.key + '" aria-current="true">' + body + '</div>'
  : '<a class="ed-card c' + o.key + '" href="' + ((up + (o.dir ? o.dir + '/' : '')) || './') + '">' + body + '</a>'; }).join('\n')}
</div>
</div>
<p class="cta"><a class="go" href="${pages[0].slug}.html">Start reading <span aria-hidden="true">→</span></a><a class="alt" href="${PDF}">or download this edition as a PDF</a></p>
<dl class="stats"><div><dt>Chapters</dt><dd>19</dd></div><div><dt>Reading time</dt><dd>${minutes} min</dd></div><div><dt>Released</dt><dd>${REL_DATE.replace(/ \d{4}$/, '').replace(/(\w{3})\w+/, '$1')}</dd></div></dl>
</div>
<div class="cover-art" aria-hidden="true"><img src="${root}img/cover-${ed.name.toLowerCase()}.webp" alt="" loading="lazy" decoding="async"></div>
</div>
` + PARTS.map(([part]) => {
    const items = pages.filter(p => p.part === part); if (!items.length) return '';
    const [a, b] = part.split(' · '), n = items.filter(isNum).length;
    return `<section class="part">\n<div class="part-head"><p>${esc(b ? a : part === 'Reference' ? 'Appendix' : 'Before chapter 1')}</p><h2>${esc(b || part)}</h2><span>${n ? n + ' chapters' : items.length + ' pages'} · ${items.reduce((m, p) => m + p.min, 0)} min</span></div>\n<ol class="entries">\n` + items.map(p =>
      `<li><a href="${p.slug}.html"><span class="no">${p.no || '→'}</span><h3>${esc(p.title)}</h3><span class="min">${p.min} min</span><p>${esc(cut(p.lead, 190))}</p></a></li>`).join('\n') + '\n</ol>\n</section>';
  }).join('\n') + `
</main>
</div>
` + foot;
  fs.writeFileSync(path.join(OUTD, 'index.html'), index);
  console.log(ed.name.padEnd(13) + pages.length + ' pages, ' + minutes + ' min of reading');
  total += pages.length + 1;
}

// stylesheet: the four everyday fonts are embedded so text never swaps or reflows; only the italic is a separate file
const face = (fam, w, f) => `@font-face{font-family:"${fam}";font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(FONTS, f)).toString('base64')}) format("woff2")}`;
fs.writeFileSync(path.join(OUT, 'read.css'), [
  face('Newsreader', 300, 'newsreader-latin-300-normal.woff2'),
  face('Instrument Sans', 400, 'instrument-sans-latin-400-normal.woff2'),
  face('Instrument Sans', 500, 'instrument-sans-latin-500-normal.woff2'),
  face('JetBrains Mono', 500, 'jetbrains-mono-latin-500-normal.woff2'),
  '@font-face{font-family:"Newsreader";font-weight:300 400;font-style:italic;font-display:block;src:url(../fonts/newsreader-latin-400-italic.woff2) format("woff2")}',
  fs.readFileSync(path.join(SRC, 'reader.css'), 'utf8'),
].join('\n'));

console.log('built ' + total + ' files');
