/*
  Duty Free Limit Check: every sum the site does.

  The tool on the home page, the "Run all checks" button and the files in tools/ all use
  this one file. The figures themselves are in limits.js.

  Nothing here is decided from a percentage. Kinds that share a limit are turned into whole
  "points". For spirits, the limits are 4,000 ml or 9,000 ml, so 36,000 points are allowed:
  each ml over 22% costs 9 and each ml up to 22% costs 4. Sizes such as a 2.5 ml pod are
  counted in thousandths, so every sum is still a whole number.
*/
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./limits.js'));
  else root.Check = factory(root.Limits);
})(typeof self !== 'undefined' ? self : this, function (Limits) {
  'use strict';

  var PARTS = 1000;
  var CATEGORIES = Object.keys(Limits.limits);
  // Alcohol, tobacco and vapes have no allowance under 17. Other goods still do
  var NEEDS_FULL_AGE = CATEGORIES.filter(function (name) { return name !== 'otherGoods'; });
  // Still and sparkling wine have been one kind since 1 October 2026
  var SAME_AS = { still: 'wine', sparkling: 'wine' };

  function commonMultiple(numbers) {
    function divisor(a, b) { return b ? divisor(b, a % b) : a; }
    return numbers.reduce(function (a, b) { return a / divisor(a, b) * b; });
  }

  // { cap: points allowed, points: { kind: points for one ml, gram, item or penny } }
  function scale(category, privateCraft) {
    var limits = (privateCraft && Limits.privateCraft[category]) || Limits.limits[category];
    var kinds = Object.keys(limits);
    var cap = commonMultiple(kinds.map(function (kind) { return limits[kind]; }));
    var points = {};
    kinds.forEach(function (kind) { points[kind] = cap / limits[kind]; });
    return { cap: cap, points: points };
  }

  function categoryOf(kind) {
    kind = SAME_AS[kind] || kind;
    return CATEGORIES.filter(function (name) { return kind in Limits.limits[name]; })[0];
  }

  function isUnder(age) { return age < Limits.fullAge; }

  /*
    Checks one traveller. Travellers are never added together.
    traveller: { under17, forSale, privateCraft, items: [{ kind, count, size }] }
    The kind "unclear" is chewing tobacco or snus, which the official sources don't settle.
  */
  function traveller(person) {
    var result = { answer: 'nothing-to-declare', over: [], unclear: false, categories: {} };
    if (person.forSale) { result.answer = 'commercial'; return result; }

    person.items.forEach(function (item) {
      if (item.kind === 'unclear') { result.unclear = true; return; }
      var kind = SAME_AS[item.kind] || item.kind;
      var name = categoryOf(kind);
      if (!name) throw new Error('Unknown kind: ' + item.kind);
      var part = result.categories[name];
      if (!part) {
        part = result.categories[name] = scale(name, person.privateCraft);
        part.used = 0;
        part.amounts = {};
      }
      var amount = Math.round(item.size * PARTS) * item.count;
      if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Not an amount: ' + item.count + ' x ' + item.size);
      part.used += part.points[kind] * amount;
      part.amounts[kind] = (part.amounts[kind] || 0) + amount / PARTS;
    });

    CATEGORIES.forEach(function (name) {
      var part = result.categories[name];
      if (!part) return;
      var allowed = part.cap * PARTS;
      part.noAllowance = !!person.under17 && NEEDS_FULL_AGE.indexOf(name) !== -1;
      part.over = part.noAllowance || part.used > allowed;
      part.left = part.over ? 0 : allowed - part.used;
      // For showing only. "over" was already decided from whole numbers
      part.percent = part.noAllowance ? null : 100 * part.used / allowed;
      if (part.over) result.over.push(name);
    });
    // Chewing tobacco or snus might count towards tobacco, so tobacco can't be called fine
    if (result.unclear && result.categories.tobacco && !result.categories.tobacco.over) result.categories.tobacco.unclear = true;

    if (result.over.length) result.answer = 'declare';
    else if (result.unclear) result.answer = 'cant-answer';
    return result;
  }

  // How much more of one kind fits, in whole ml, grams, items or pence, rounded down
  function room(part, kind) { return Math.floor(part.left / (part.points[kind] * PARTS)); }
  // How many more of one size fit
  function roomFor(part, kind, size) { return Math.floor(part.left / (part.points[kind] * Math.round(size * PARTS))); }
  // The most of one size a person can bring, if they bring nothing else that shares the limit
  function most(kind, size, privateCraft) {
    var name = categoryOf(kind), s = scale(name, privateCraft);
    return Math.floor(s.cap * PARTS / (s.points[SAME_AS[kind] || kind] * Math.round(size * PARTS)));
  }

  // Which kind a drink is. base: beer, wine, cider, or anything else
  function sortDrink(base, abv) {
    if (abv <= Limits.noAlcoholUpTo) return 'goods';
    if (base === 'beer' || base === 'wine') return base;
    if (base === 'cider' && abv < Limits.ciderBelow) return 'cider';
    return abv > Limits.strengthLine ? 'over22' : 'upTo22';
  }

  // For arrivals in Northern Ireland. The Canary Islands, Channel Islands, Gibraltar and the
  // north of Cyprus aren't in this list, so they count as anywhere else
  var EU = ['EU', 'Austria', 'Belgium', 'Bulgaria', 'Croatia', 'Cyprus', 'Czechia', 'Denmark', 'Estonia', 'Finland',
    'France', 'Germany', 'Greece', 'Hungary', 'Ireland', 'Italy', 'Latvia', 'Lithuania', 'Luxembourg', 'Malta',
    'Netherlands', 'Poland', 'Portugal', 'Romania', 'Slovakia', 'Slovenia', 'Spain', 'Sweden'];

  // Which rules a journey follows. to: "GB" or "NI"
  function route(trip) {
    if (trip.forSale) return 'commercial';
    if (trip.to === 'GB') return trip.from === 'Northern Ireland' ? 'nothing-to-declare' : 'gb-limits';
    var usual = trip.taxPaid !== false;
    if (trip.from === 'Great Britain') return usual && trip.ukResident !== false ? 'nothing-to-declare' : 'check-gov-uk';
    if (EU.indexOf(trip.from) !== -1) return usual ? 'ni-no-limits' : 'check-gov-uk';
    return 'ni-limits';
  }

  return { traveller: traveller, isUnder: isUnder, categoryOf: categoryOf, room: room, roomFor: roomFor, most: most, sortDrink: sortDrink, route: route };
});
