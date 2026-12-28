/*
  Duty Free Limit Check: turns amounts into words, such as 750 into "75 cl".
  Used by the tool and by tools/update-pages.js, so both write figures the same way.
*/
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Words = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var GAP = '\u00a0';  // keeps a number and its unit on one line

  // 1234.5 becomes "1,234.5". Up to three decimals, never rounded up
  function number(value) {
    var parts = String(Math.floor(value * 1000 + 1e-6) / 1000).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+$)/g, ',');
    return parts.join('.');
  }
  function litres(ml) { return number(ml / 1000) + GAP + (ml === 1000 ? 'litre' : 'litres'); }
  function money(pence) {
    var pounds = Math.floor(pence / 100), rest = pence % 100;
    return '£' + number(pounds) + (rest ? '.' + (rest < 10 ? '0' : '') + rest : '');
  }

  // An amount of one kind: ml, grams, items or pence
  function amount(kind, value) {
    if (kind === 'goods') return money(value);
    if (kind === 'tobacco') return number(value) + GAP + 'g';
    if (kind === 'vape') return number(value) + GAP + 'ml';
    if (/^(cigarettes|cigarillos|cigars|heated)$/.test(kind)) return number(value);
    return value < 1000 ? number(value) + GAP + 'ml' : litres(value);
  }

  // The size of one bottle, can or pouch, the way shops write it
  function size(kind, value) {
    if (/^(beer|cider|vape)$/.test(kind) && value < 1000) return number(value) + GAP + 'ml';
    if (kind === 'tobacco') return number(value) + GAP + 'g';
    if (value >= 1000) return number(value / 1000) + GAP + (value === 1000 ? 'litre' : 'litres');
    return number(value / 10) + GAP + 'cl';
  }

  // Never says 100% for something over the limit, or for something not quite full
  function percent(value, over) {
    if (over) return number(Math.ceil(value)) + '%';
    return value > 0 && value < 1 ? 'Under 1%' : Math.floor(value) + '%';
  }

  function date(iso) {
    var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var parts = iso.split('-').map(Number);
    return parts[2] + ' ' + months[parts[1] - 1] + ' ' + parts[0];
  }

  // "wine", "wine and tobacco", "wine, tobacco and vapes"
  function list(items) {
    return items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
  }

  /*
    Reads a number somebody typed, as whole thousandths, so 0.75 gives 750 with no rounding.
    Understands 1,000 and also 0,75, which is how most of Europe writes 0.75.
    Gives null for anything else: letters, minus signs, or more than three decimals.
  */
  function read(text) {
    text = String(text).trim().replace(/^£\s*/, '');
    if (/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(text)) text = text.replace(/,/g, '');
    else if (/^\d*,\d{1,2}$/.test(text)) text = text.replace(',', '.');
    var match = /^(\d{0,9})(?:\.(\d{0,3}))?$/.exec(text);
    if (!match || !(match[1] || match[2])) return null;
    return Number(match[1] || 0) * 1000 + Number(((match[2] || '') + '000').slice(0, 3));
  }

  return { number: number, litres: litres, money: money, amount: amount, size: size, percent: percent, date: date, list: list, read: read };
});
