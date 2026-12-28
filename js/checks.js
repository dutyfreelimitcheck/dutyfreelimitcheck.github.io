/*
  Duty Free Limit Check: the 86 checks.

  Compares check.js, the tool's own code, with data/test-cases.json.
  Used by the "Run all checks" button and by the files in tools/.
*/
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./check.js'));
  else root.Checks = factory(root.Check);
})(typeof self !== 'undefined' ? self : this, function (Check) {
  'use strict';

  var CATEGORIES = { beerCider: 'beer and cider', wine: 'wine', spiritsOther: 'spirits and other alcohol', tobacco: 'tobacco', vaping: 'vapes', otherGoods: 'everything else' };
  var KINDS = { beer: 'beer', cider: 'cider', wine: 'wine', over22: 'alcohol over 22%', upTo22: 'other alcohol up to 22%', goods: 'everything else' };
  var ROUTES = {
    'gb-limits': 'the limits on this site', 'nothing-to-declare': 'nothing to declare', 'ni-no-limits': 'no limits for your own use',
    'ni-limits': 'Northern Ireland\'s lower limits', 'check-gov-uk': 'no answer here, see GOV.UK', 'commercial': 'no allowance, must be declared'
  };

  // One traveller's result in words, such as "declare: wine 105.6%"
  function inWords(outcome) {
    if (outcome.answer === 'commercial') return 'no allowance, must be declared';
    var parts = Object.keys(CATEGORIES).filter(function (name) { return name in outcome.used; }).map(function (name) {
      var used = outcome.used[name];
      return CATEGORIES[name] + (used === null ? ', no allowance' : ' ' + Number(used.toFixed(1)) + '%') + (outcome.over.indexOf(name) !== -1 ? ' (over)' : '');
    });
    return (outcome.answer === 'declare' ? 'declare' : 'within') + (parts.length ? ': ' + parts.join('; ') : ', empty basket');
  }

  function checkBasket(item, tolerance) {
    var got = item.travellers.map(function (person) {
      var result = Check.traveller({
        under17: Check.isUnder(person.age), forSale: person.commercial, privateCraft: person.privateCraft,
        items: person.basket.map(function (line) { return { kind: line[0], count: line[1], size: line[2] }; })
      });
      var used = {};
      Object.keys(result.categories).forEach(function (name) { used[name] = result.categories[name].percent; });
      return { answer: result.answer, over: result.over, used: used };
    });
    var pass = item.travellers.every(function (want, i) {
      var has = got[i];
      if (want.answer !== has.answer) return false;
      if (want.answer === 'commercial') return true;
      var names = Object.keys(want.used);
      return want.over.slice().sort().join() === has.over.slice().sort().join() &&
        names.length === Object.keys(has.used).length &&
        names.every(function (name) {
          if (want.used[name] === null || has.used[name] === null) return want.used[name] === has.used[name];
          return Math.abs(want.used[name] - has.used[name]) <= tolerance;  // false if a category is missing
        });
    });
    function all(list) {
      return list.map(function (one, i) { return (list.length > 1 ? 'Traveller ' + (i + 1) + ': ' : '') + inWords(one); }).join('. ');
    }
    return { expected: all(item.travellers), got: all(got), pass: pass };
  }

  function simple(want, got, words) { return { expected: words[want], got: words[got] || String(got), pass: want === got }; }

  function runAll(data) {
    function row(group, title) {
      return function (item) {
        var outcome = group === 'baskets' ? checkBasket(item, data.about.percentTolerance)
          : group === 'sorting' ? simple(item.kind, Check.sortDrink(item.base, item.abv), KINDS)
          : simple(item.expect, Check.route({ from: item.from, to: item.to, forSale: item.commercial, taxPaid: item.taxPaid, ukResident: item.ukResident }), ROUTES);
        outcome.id = item.id;
        outcome.title = title(item);
        outcome.source = item.source;
        outcome.from = item.from;
        outcome.group = group;
        return outcome;
      };
    }
    return [].concat(
      data.cases.map(row('baskets', function (item) { return item.title; })),
      data.sorting.cases.map(row('sorting', function (item) { return item.drink + (/%/.test(item.drink) ? '' : ', ' + item.abv + '%'); })),
      data.routes.cases.map(row('routes', function (item) { return item.title; }))
    );
  }

  // The short version of an answer, such as "Over the limit"
  function plain(answer) {
    if (/^declare/.test(answer)) return 'Over the limit';
    if (/^within/.test(answer)) return 'Within the limits';
    return answer.charAt(0).toUpperCase() + answer.slice(1);
  }

  // How many of a set of results each source accounts for
  function count(results) {
    var n = { official: 0, 'official-service': 0, ours: 0 };
    results.forEach(function (result) { n[result.source] += 1; });
    return n;
  }

  return { runAll: runAll, count: count, plain: plain };
});
