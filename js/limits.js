/*
  Duty Free Limit Check: every limit, common size and the last-checked date.

  This is the only place to change a figure. Afterwards:
    1. change any checks in data/test-cases.json that the new rule affects
    2. run: node tools/update-pages.js
    3. reread the examples on the pages

  Drinks and vape liquid are in millilitres, tobacco in grams, money in pence.
*/
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Limits = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  return {
    lastChecked: '2026-12-28',
    fullAge: 17,

    // What counts as what
    strengthLine: 22,     // % ABV. Up to and including this is the lower-strength group
    ciderBelow: 8.5,      // % ABV. Apple or pear cider this strong or stronger isn't "cider"
    noAlcoholUpTo: 1.2,   // % ABV. This or less isn't an alcoholic drink here

    // Limits for each person arriving in England, Scotland or Wales.
    // Kinds listed together share one limit: using half of one leaves half of the others.
    limits: {
      beerCider: { beer: 42000, cider: 42000 },
      wine: { wine: 18000 },
      spiritsOther: { over22: 4000, upTo22: 9000 },
      tobacco: { cigarettes: 200, cigarillos: 100, cigars: 50, tobacco: 250, heated: 200 },
      vaping: { vape: 50 },
      otherGoods: { goods: 39000 }
    },
    privateCraft: { otherGoods: { goods: 27000 } },

    // Limits for each person arriving in Northern Ireland from outside the EU.
    // Shown in words only: there is no basket check for Northern Ireland yet.
    northernIreland: { beer: 16000, stillWine: 4000, over22: 1000, upTo22: 2000 },
    // Arriving in Northern Ireland from the EU: officers may ask questions above these
    questionsAbove: { cigarettes: 800, tobacco: 1000, vape: 200, beer: 110000, wine: 90000, over22: 10000, fortified: 20000 },

    declareDaysBefore: 5,
    cashToDeclare: 1000000,

    // Where each limit comes from
    source: 'https://www.gov.uk/bringing-goods-into-uk-personal-use/arriving-in-Great-Britain',

    // The six buttons, in the order they appear. "sizes" are the quick choices, the first
    // one already chosen; "quick" are the number buttons. "one" and "many" name the thing.
    shelves: [
      { id: 'tobacco', name: 'Cigarettes and tobacco', category: 'tobacco', kinds: [
        { id: 'cigarettes', name: 'Cigarettes', kind: 'cigarettes', sizes: [
          { size: 20, name: 'Pack of 20', one: 'pack', many: 'packs', quick: [2, 5, 10] },
          { size: 200, name: 'Carton of 200', one: 'carton', many: 'cartons', quick: [1, 2] },
          { size: 1, name: 'Single', one: 'cigarette', many: 'cigarettes', quick: [20, 50, 100] }
        ] },
        { id: 'tobacco', name: 'Rolling, pipe or shisha tobacco', kind: 'tobacco', sizes: [
          { size: 50, one: 'pouch', many: 'pouches', quick: [2, 4, 5] },
          { size: 30, one: 'pouch', many: 'pouches', quick: [2, 5, 8] }
        ] },
        { id: 'cigars', name: 'Cigars', kind: 'cigars', sizes: [
          { size: 1, name: 'Single', one: 'cigar', many: 'cigars', quick: [5, 10, 25] }
        ] },
        { id: 'cigarillos', name: 'Small cigars, 3\u00a0g or less each', kind: 'cigarillos', sizes: [
          { size: 1, name: 'Single', one: 'small cigar', many: 'small cigars', quick: [10, 20, 50] }
        ] },
        { id: 'heated', name: 'Heated tobacco sticks', kind: 'heated', sizes: [
          { size: 20, name: 'Pack of 20', one: 'pack', many: 'packs', quick: [2, 5, 10] }
        ] },
        { id: 'chewing', name: 'Chewing tobacco or snus', kind: 'unclear' }
      ] },
      { id: 'spirits', name: 'Spirits and liqueurs', category: 'spiritsOther', kinds: [
        { id: 'spirits', name: 'Gin, vodka, whisky, rum', note: 'over 22%', kind: 'over22', label: 'spirits', sizes: [
          { size: 700, one: 'bottle', many: 'bottles', quick: [1, 2, 4] },
          { size: 1000, one: 'bottle', many: 'bottles', quick: [1, 2, 4] }
        ] },
        { id: 'port', name: 'Port, sherry, vermouth', note: '22% or less', kind: 'upTo22', label: 'port, sherry or vermouth', sizes: [
          { size: 750, one: 'bottle', many: 'bottles', quick: [1, 2, 6] }
        ] },
        { id: 'liqueur', name: 'Liqueurs and other drinks', asks: 'strength', sizes: [
          { size: 700, one: 'bottle', many: 'bottles', quick: [1, 2, 4] },
          { size: 1000, one: 'bottle', many: 'bottles', quick: [1, 2, 4] }
        ] }
      ] },
      { id: 'wine', name: 'Wine and fizz', about: 'Red, white, ros\u00e9, Champagne, prosecco, cava', category: 'wine', kinds: [
        { id: 'wine', kind: 'wine', label: 'wine or fizz', sizes: [
          { size: 750, one: 'bottle', many: 'bottles', quick: [6, 12, 24] },
          { size: 200, one: 'bottle', many: 'bottles', quick: [6, 12, 24] },
          { size: 1500, one: 'bottle', many: 'bottles', quick: [2, 6, 12] }
        ] }
      ] },
      { id: 'beer', name: 'Beer and cider', category: 'beerCider', kinds: [
        { id: 'beer', name: 'Beer or lager', kind: 'beer', label: 'beer', sizes: [
          { size: 440, one: 'can', many: 'cans', quick: [6, 12, 24] },
          { size: 330, one: 'can', many: 'cans', quick: [6, 12, 24] },
          { size: 500, one: 'can', many: 'cans', quick: [6, 12, 24] },
          { size: 568, one: 'can', many: 'cans', quick: [6, 12, 24] }
        ] },
        { id: 'cider', name: 'Cider', asks: 'cider', sizes: [
          { size: 440, one: 'can', many: 'cans', quick: [6, 12, 24] },
          { size: 330, one: 'can', many: 'cans', quick: [6, 12, 24] },
          { size: 500, one: 'can', many: 'cans', quick: [6, 12, 24] },
          { size: 568, one: 'can', many: 'cans', quick: [6, 12, 24] }
        ] }
      ] },
      { id: 'vapes', name: 'Vapes', about: 'Count all the liquid, with or without nicotine.', category: 'vaping', kinds: [
        { id: 'vape', kind: 'vape', label: 'vape liquid', sizes: [
          { size: 10, name: '10\u00a0ml bottle', one: 'bottle', many: 'bottles', quick: [2, 5] },
          { size: 2, name: '2\u00a0ml pod or vape', one: 'pod or vape', many: 'pods or vapes', quick: [2, 5, 10] }
        ] }
      ] },
      { id: 'goods', name: 'Everything else', about: 'Clothes, perfume, gadgets, gifts', category: 'otherGoods', kinds: [
        { id: 'goods', kind: 'goods', priced: true }
      ] }
    ]
  };
});
