// Copies the figures in js/limits.js, and the 86 checks, into the pages.
// Use:   node tools/update-pages.js           change the pages
//        node tools/update-pages.js --check   change nothing, only say whether they match
//
// In a page, <span data-f="limit wine"></span> is filled in from the data. The words a figure
// can start with are listed under "figures" below. Figures from the past or from another set of
// rules go inside <span data-fixed>, so that this script leaves them alone.
// It stops without changing anything if a check fails, a figure is unknown, an example no longer
// fits, or a current limit has been typed by hand.
// It stops too if the film on the home page says a limit that is no longer true.
// It also checks that every link to another site is written the same way.
// It also draws the bars beside the mixes: <svg data-bar="cigarettes 120 tobacco 100"></svg>.
const fs = require('fs'), path = require('path');
const site = require('./folder.js');
const load = name => require(path.join(site, 'js', name));
const Limits = load('limits.js'), Check = load('check.js'), Words = load('words.js'), Checks = load('checks.js');
const data = JSON.parse(fs.readFileSync(path.join(site, 'data', 'test-cases.json'), 'utf8'));
const results = Checks.runAll(data), count = Checks.count(results);

const problems = [];
const limitOf = (kind, more = {}) => Object.assign({}, ...Object.values(Limits.limits), more)[kind];
function usedBy(words) {
  const items = [];
  for (let i = 0; i < words.length; i += 2) items.push({ kind: words[i], count: 1, size: Number(words[i + 1]) });
  const result = Check.traveller({ items }), name = Check.categoryOf(items[0].kind);
  return result.categories[name];
}
const figures = {
  limit: kind => Words.amount(kind, limitOf(kind)),
  half: kind => Words.amount(kind, limitOf(kind) / 2),
  most: (kind, size) => String(Check.most(kind, Number(size))),
  mix: (...words) => { const part = usedBy(words); return Words.percent(part.percent, part.over); },
  private: () => Words.money(Limits.privateCraft.otherGoods.goods),
  checked: () => Words.date(Limits.lastChecked),
  age: () => String(Limits.fullAge),
  strength: () => Limits.strengthLine + '%',
  cider: () => Limits.ciderBelow + '%',
  none: () => Limits.noAlcoholUpTo + '%',
  days: () => Limits.declareDaysBefore + ' days',
  hours: () => Limits.declareDaysBefore * 24 + ' hours',
  cash: () => Words.money(Limits.cashToDeclare),
  ni: kind => Words.amount(kind, Limits.northernIreland[kind]),
  ask: kind => Words.amount(kind, Limits.questionsAbove[kind]),
  question: id => results.find(r => r.id === id).title,
  answer: id => Checks.plain(results.find(r => r.id === id).expected),
  checks: which => String(which === 'all' ? results.length : count[which] ?? results.filter(r => r.group === which).length)
};
function figure(key, page) {
  const [name, ...rest] = key.split(' ');
  let text;
  try { text = figures[name](...rest); } catch { /* reported below */ }
  if (!text || /NaN|undefined/.test(text)) { problems.push(`${page}: there is no figure called "${key}"`); return '?'; }
  return text;
}

// One stretch for each thing in a mix. When it's over, a mark shows where the limit is
const BAR = { over22: 'spirits', upTo22: 'port' };
function bar(key) {
  const words = key.split(' '), total = Math.max(100, usedBy(words).percent), size = n => +(n * 100 / total).toFixed(2);
  let at = 0, out = '';
  for (let i = 0; i < words.length; i += 2) {
    const width = size(usedBy([words[i], words[i + 1]]).percent);
    out += `<rect class="k-${BAR[words[i]] || words[i]}" x="${+at.toFixed(2)}" width="${width}" height="8"/>`;
    at += width;
  }
  return out + (total > 100 ? `<rect class="limit-mark" x="${+(size(100) - .4).toFixed(2)}" width=".8" height="8"/>` : '');
}

// Descriptions sit in the page's head, where a <span> can't go
const DESCRIPTIONS = {
  'index.html': 'Coming into Great Britain? Add your wine, spirits, cigarettes, vapes and gifts in bottles and packs, and see if each traveller is within the UK duty-free allowance.',
  'cigarettes-and-tobacco.html': 'Up to {limit cigarettes} cigarettes each if you\'re {age} or over. See the limit in packs, cartons and pouches, mixes that fit, and what happens if you bring 400.',
  'wine-and-alcohol.html': '{limit wine} each, or {most wine 750} bottles, with still and sparkling together. See what changed in October 2026, bottle sizes, mixing with spirits, and going over.',
  'how-it-works.html': 'How Duty Free Limit Check works: {checks all} questions that test it, where every limit comes from, what we worked out, and what official sources don\'t settle.'
};

// The tables of checks on the How it works page
const safe = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const outside = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}<span class="vh"> (opens in a new tab)</span></a>`;
const SOURCE = { guide: 'GOV.UK guide', leaflet: 'GOV.UK leaflet', service: 'HMRC\'s published code' };
const row = r => `        <tr role="row"><th role="rowheader" scope="row">${safe(r.title)}` + (r.source === 'ours' ? '' :
  ` <span class="small">${r.from.split(', ').map(name => outside(data.about.sources[name], SOURCE[name])).join(', ')}</span>`) +
  `</th><td role="cell" data-label="Right answer">${safe(r.expected)}</td><td role="cell" data-label="The checker says" id="got-${r.id}">${safe(r.got)}</td></tr>`;
const TABLES = {
  official: r => r.source === 'official', service: r => r.source === 'official-service',
  'our-baskets': r => r.source === 'ours' && r.group === 'baskets', 'our-sorting': r => r.source === 'ours' && r.group === 'sorting',
  'our-routes': r => r.source === 'ours' && r.group === 'routes'
};

results.filter(r => !r.pass).forEach(r => problems.push(`check ${r.id} fails: expected ${r.expected}, got ${r.got}`));

// Current limits that must never be typed by hand
const CURRENT = ['beer', 'wine', 'over22', 'upTo22', 'tobacco', 'vape', 'goods'].map(kind => figures.limit(kind))
  .concat(figures.private(), figures.checked(), ['cigarettes', 'cigars', 'cigarillos'].map(kind => figures.limit(kind) + ' ' + kind), figures.limit('heated') + ' heated');

// The film says these out loud, and a film can't be updated by a script. If one changes, it has to come down
const IN_THE_FILM = { 'limit goods': '£390', 'limit wine': '18 litres', 'most wine 750': '24', days: '5 days' };
if (/id="film"/.test(fs.readFileSync(path.join(site, 'index.html'), 'utf8'))) for (const [key, says] of Object.entries(IN_THE_FILM)) {
  const now = figure(key, 'the film').replace(/\u00a0/g, ' ');
  if (now !== says) problems.push(`the film says "${says}" and the data now says "${now}". Take the film down until it's made again: see README.md`);
}

const changed = {};
for (const page of Object.keys(DESCRIPTIONS)) {
  const file = path.join(site, page), before = fs.readFileSync(file, 'utf8');
  let html = before.replace(/(<(\w+)[^>]*\sdata-f="([^"]+)"[^>]*>)[^<]*(<\/\2>)/g, (all, open, tag, key, close) => open + figure(key, page) + close);

  html = html.replace(/(<svg[^>]*\sdata-bar="([^"]+)"[^>]*>)[^]*?(<\/svg>)/g, (all, open, key, close) => open + bar(key) + close);

  const about = DESCRIPTIONS[page].replace(/\{([^}]+)\}/g, (all, key) => figure(key, page)).replace(/\u00a0/g, ' ');
  if (about.length > 165) problems.push(`${page}: the description is ${about.length} characters long, and Google shows about 160`);
  let places = 0;
  html = html.replace(/(<meta (?:name|property)="(?:og:)?description" content=")[^"]*(">)/g, (all, open, close) => { places++; return open + safe(about) + close; });
  if (places !== 2) problems.push(`${page}: expected two description tags and found ${places}`);

  for (const [name, wanted] of Object.entries(TABLES)) {
    if (page !== 'how-it-works.html') break;
    const place = new RegExp(`<!-- ${name}:start -->[^]*?<!-- ${name}:end -->`);
    if (!place.test(html)) problems.push(`${page}: the place for the "${name}" checks is missing`);
    html = html.replace(place, () => `<!-- ${name}:start -->\n${results.filter(wanted).map(row).join('\n')}\n<!-- ${name}:end -->`);
  }

  // Every link that leaves the site opens in a new tab, says so, and gets its arrow from the
  // stylesheet because its address starts with http. Links inside the site must not
  for (const [link, attributes, inside] of html.matchAll(/<a ([^>]*)>([^]*?)<\/a>/g)) {
    const leaves = /href="(https?:)?\/\//.test(attributes), says = /\(opens in a new tab\)/.test(attributes + inside), what = link.replace(/<[^>]+>/g, '').slice(0, 50);
    if (leaves && !(/href="https?:/.test(attributes) && /target="_blank"/.test(attributes) && /rel="noopener"/.test(attributes) && says)) problems.push(`${page}: "${what}" leaves the site, so it needs https, target="_blank", rel="noopener" and "(opens in a new tab)"`);
    if (!leaves && (/target=/.test(attributes) || says)) problems.push(`${page}: "${what}" stays on the site, so it must not open a new tab`);
  }

  // Examples marked as fitting must fit, and the others must not
  for (const [, says, key] of html.matchAll(/data-(fits|over)[^>]*>(?:(?!<\/tr>|<\/li>)[^])*?data-f="mix ([^"]+)"/g)) {
    if (usedBy(key.split(' ')).over !== (says === 'over')) problems.push(`${page}: the example "${key}" is marked "${says}", and that is no longer true`);
  }
  const words = html.replace(/<!--[^]*?-->/g, '').replace(/<script[^]*?<\/script>/g, '').replace(/<table[^>]*class="checks[^]*?<\/table>/g, '')
    .replace(/<(\w+)[^>]*\sdata-f(?:ixed)?(?:="[^"]*")?[^>]*>[^<]*<\/\1>/g, '#').replace(/<[^>]+>/g, '').replace(/&nbsp;|\u00a0|\s+/g, ' ');
  for (const text of CURRENT.map(t => t.replace(/\u00a0/g, ' '))) {
    const at = words.search(new RegExp('(^|[^\\d.,])' + text.replace(/[£.]/g, '\\$&') + '(?![\\d]|\\.\\d)'));
    if (at !== -1) problems.push(`${page}: "${text}" is typed by hand near "...${words.slice(Math.max(0, at - 40), at + 40).trim()}..."`);
  }
  if (html !== before) changed[page] = [file, html];
}

const names = Object.keys(changed);
if (problems.length) {
  console.error(`Nothing was changed. ${problems.length} to fix:\n- ` + [...new Set(problems)].join('\n- '));
  process.exitCode = 1;
} else if (process.argv.includes('--check')) {
  console.log(names.length ? `Out of date: ${names.join(', ')}. Run: node tools/update-pages.js` : 'Every page matches the data.');
  process.exitCode = names.length ? 1 : 0;
} else {
  for (const [file, html] of Object.values(changed)) fs.writeFileSync(file, html);
  console.log(names.length ? `Updated ${names.join(', ')}.` : 'Every page already matched the data.');
}
