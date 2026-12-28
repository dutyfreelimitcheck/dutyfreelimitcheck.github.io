// A second, separate calculation, compared with the site's own on thousands of random baskets.
// It is written straight from the rules and shares no code or figures with js/check.js or
// js/limits.js. That is why the limits are typed again here: change them by hand after a rule change.
// It adds up exact fractions of each limit, where the site counts whole points.
// Use: node tools/second-opinion.js [how many baskets] [seed]
const path = require('path');
const site = require('./folder.js');
const Check = require(path.join(site, 'js', 'check.js'));

const LIMITS = { // kind: [category, limit]
  beer: ['beerCider', 42000], cider: ['beerCider', 42000], still: ['wine', 18000], sparkling: ['wine', 18000],
  over22: ['spiritsOther', 4000], upTo22: ['spiritsOther', 9000],
  cigarettes: ['tobacco', 200], cigarillos: ['tobacco', 100], cigars: ['tobacco', 50], tobacco: ['tobacco', 250], heated: ['tobacco', 200],
  vape: ['vaping', 50], goods: ['otherGoods', 39000]
};

function secondOpinion(person) {
  if (person.forSale) return { answer: 'commercial', over: [] };
  const total = {}; // category: [top, bottom] of an exact fraction
  let other = false;
  for (const { kind, count, size } of person.items) {
    if (kind === 'unclear') { other = true; continue; }
    let [category, limit] = LIMITS[kind];
    if (kind === 'goods' && person.privateCraft) limit = 27000;
    const top = BigInt(count) * BigInt(Math.round(size * 10)), bottom = BigInt(limit) * 10n;
    const [a, b] = total[category] || [0n, 1n];
    total[category] = [a * bottom + top * b, b * bottom];
  }
  const over = Object.keys(total).filter(c => (person.under17 && c !== 'otherGoods') || total[c][0] > total[c][1]);
  return { answer: over.length ? 'declare' : other ? 'cant-answer' : 'nothing-to-declare', over, total };
}

// Repeatable random numbers, so a difference can be found again from its seed
let seed = Number(process.argv[3]) || 20261227;
const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
const upTo = n => 1 + Math.floor(random() * n), pick = list => list[Math.floor(random() * list.length)];
const SIZES = {
  beer: [250, 330, 440, 500, 568, 1000, 5000], cider: [330, 440, 500, 568, 2000], still: [187, 200, 375, 750, 1500, 3000], sparkling: [200, 750, 1500],
  over22: [50, 200, 350, 500, 700, 1000, 1500], upTo22: [50, 200, 500, 700, 750, 1000],
  cigarettes: [1, 20, 25, 200], cigarillos: [1, 5, 10, 20], cigars: [1, 5, 10, 25], tobacco: [12.5, 25, 30, 50, 100, 250], heated: [1, 20, 200],
  vape: [1.6, 2, 2.5, 10, 20, 50], goods: [1, 99, 500, 1999, 8000, 13000, 27000, 39000, 39001]
};
function randomPerson() {
  const items = [];
  for (let lines = Math.floor(random() * 7); lines > 0; lines--) {
    const kind = pick(Object.keys(LIMITS)), size = random() < .15 ? upTo(3000) : pick(SIZES[kind]);
    // Mostly amounts near the limit, where a mistake would show
    const most = Math.max(1, Math.round(LIMITS[kind][1] / size));
    items.push({ kind, size, count: random() < .5 ? Math.max(1, Math.round(most * pick([1, 1, 1 / 2, 1 / 3, 2 / 3, 1 / 4])) + pick([-1, 0, 0, 1])) : upTo(Math.ceil(most * 1.3)) });
  }
  if (random() < .04) items.push({ kind: 'unclear', count: 1, size: 1 });
  return { under17: random() < .1, forSale: random() < .03, privateCraft: random() < .2, items };
}

const wanted = Number(process.argv[2]) || 20000;
const seen = { 'nothing-to-declare': 0, declare: 0, commercial: 0, 'cant-answer': 0 };
let different = 0, exactlyFull = 0;
for (let i = 0; i < wanted; i++) {
  const person = randomPerson(), a = Check.traveller(person), b = secondOpinion(person);
  seen[b.answer]++;
  let same = a.answer === b.answer && a.over.slice().sort().join() === b.over.slice().sort().join();
  for (const c in b.total || {}) {
    const [top, bottom] = b.total[c], part = a.categories[c];
    if (top === bottom) exactlyFull++;
    if (part.percent !== null && Math.abs(part.percent - Number(top * 100000000n / bottom) / 1e6) > 1e-5) same = false;
    // Whatever room the site says is left must fit, and one more must not
    for (const kind of Object.keys(part.points)) {
      if (part.over) continue;
      const limit = BigInt(kind === 'goods' && person.privateCraft ? 27000 : LIMITS[kind === 'wine' ? 'still' : kind][1]), left = BigInt(Check.room(part, kind));
      const fits = more => top * limit + more * bottom <= bottom * limit;
      if (!fits(left) || fits(left + 1n)) same = false;
    }
  }
  if (!same && different++ < 5) console.log('DIFFERENT', JSON.stringify({ person, site: a, second: b }, (k, v) => typeof v === 'bigint' ? String(v) : v));
}
console.log(`${wanted} random baskets: ${different} different.`);
console.log(`Within ${seen['nothing-to-declare']}, over ${seen.declare}, for sale ${seen.commercial}, no answer ${seen['cant-answer']}. Exactly at a limit ${exactlyFull} times.`);
process.exitCode = different ? 1 : 0;
