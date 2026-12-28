/*
  Duty Free Limit Check: the tool on the home page.

  Each card adds one kind of thing. The slip below the cards shows the answer.
  This file draws the cards, the pop-ups and the answer. The pictures are in scene.js. It does no sums of its own:
  those are in check.js, and the figures are in limits.js.
  Nothing is stored or sent. The basket is gone when the page closes.
*/
(function () {
  'use strict';

  var MOST_OF_ONE = 9999;       // of one thing
  var MOST_TRAVELLERS = 12;
  var HMRC_PHONE = '0300 322 9434';
  var COMMERCIAL = 'https://www.gov.uk/guidance/bringing-commercial-goods-into-great-britainin-your-baggage';
  // name: at the start of a line. the: inside "Declare the ...". many: takes "are" and "them"
  var CATEGORIES = {
    beerCider: { name: 'Beer and cider', the: 'beer and cider', many: true },
    wine: { name: 'Wine', the: 'wine' },
    spiritsOther: { name: 'Spirits and liqueurs', the: 'spirits and liqueurs', many: true },
    tobacco: { name: 'Tobacco', the: 'tobacco' },
    vaping: { name: 'Vapes', the: 'vapes', many: true },
    otherGoods: { name: 'Everything else', the: 'everything else' }
  };
  var ITEMS = { cigarettes: 'cigarettes', cigarillos: 'small cigars', cigars: 'cigars', heated: 'heated sticks' };


  function get(id) { return document.getElementById(id); }

  // Makes an element. Text always goes in as text, never as HTML
  function make(tag, options) {
    var node = document.createElement(tag);
    Object.keys(options || {}).forEach(function (key) {
      if (key === 'on') Object.keys(options.on).forEach(function (event) { node.addEventListener(event, options.on[event]); });
      else if (options[key] !== null && options[key] !== undefined) {
        if (key in node && key !== 'list') node[key] = options[key]; else node.setAttribute(key, options[key]);
      }
    });
    [].slice.call(arguments, 2).forEach(function (child) { if (child) node.append(child); });
    return node;
  }
  function outside(text, href, label) {
    return make('a', { href: href, target: '_blank', rel: 'noopener', 'aria-label': label ? label + ' (opens in a new tab)' : null },
      text, label ? null : make('span', { className: 'vh' }, ' (opens in a new tab)'));
  }

  /* ---------- What the visitor has told us ---------- */
  var people = [newPerson()];
  var now = 0;                  // which person is open
  var privateCraft = false;     // the same for everyone
  var place = 'GB';
  var draft = null;             // what is in the open pop-up
  var nextId = 1;
  var sheet = get('sheet'), about = get('about');

  // on: for each card, the item its counter belongs to
  function newPerson() { return { under17: false, forSale: false, items: [], on: {} }; }
  function person() { return people[now]; }
  function nameOfPerson(i) { return i ? 'Traveller ' + (i + 1) : 'You'; }
  function check(who) {
    return Check.traveller({ under17: who.under17, forSale: who.forSale, privateCraft: privateCraft, items: who.items });
  }
  function isEmpty(who) { return !who.items.length && !who.forSale; }
  // True while a number on a card is being typed and can't be used yet
  function isUnfinished(who) { return who.items.some(function (item) { return item.unfinished; }); }

  function sameAs(kind, size, name) {
    return person().items.filter(function (item) { return item.kind === kind && item.size === size && item.name === name; })[0];
  }
  // Puts something in the basket, together with any of the same already there
  function put(item) {
    var same = sameAs(item.kind, item.size, item.name);
    if (same) same.count += item.count;
    else { item.id = nextId++; person().items.push(item); same = item; }
    person().on[item.shelf] = same.id;
  }
  function remove(item) {
    var who = person();
    who.items.splice(who.items.indexOf(item), 1);
    var left = who.items.filter(function (other) { return other.shelf === item.shelf; }).pop();
    who.on[item.shelf] = left && left.id;
    refresh('Removed ' + item.name + '.');
  }
  function goTo(node) {
    node.focus({ preventScroll: true });
    node.scrollIntoView({ block: 'nearest' });
  }

  /* ---------- The cards ---------- */
  function card(shelf) { return document.querySelector('[data-card="' + shelf + '"]'); }
  // The item a card's counter belongs to
  function itemOn(shelf) {
    var who = person();
    return who.items.filter(function (item) { return item.id === who.on[shelf]; })[0];
  }
  function focusCard(shelf) {
    var box = card(shelf), plus = box.querySelector('.plus');
    goTo(plus && plus.offsetParent && !plus.disabled ? plus : box.querySelector('.add'));
  }
  // What one tap on Add adds: the first size of the first kind. Spirits and "everything else"
  // have none, because we need the kind or the price first
  function usual(shelfId) {
    var type = shelfById(shelfId).kinds[0];
    if (shelfId === 'spirits' || type.priced) return null;
    var preset = type.sizes[0];
    return { shelf: shelfId, kind: type.kind, size: preset.size, count: 1, name: nameOf(type, type.kind, preset.size), one: preset.one, many: preset.many };
  }
  function capital(text) { return text.charAt(0).toUpperCase() + text.slice(1); }

  document.querySelectorAll('[data-card]').forEach(function (box) {
    var shelf = box.dataset.card, count = box.querySelector('.count');
    box.querySelector('.pic').append(make('p', { className: 'state' }));
    box.querySelector('.add').addEventListener('click', function () {
      var item = usual(shelf);
      if (!item || itemOn(shelf)) { openSheet(shelf); return; }
      put(item);
      refresh('Added 1 × ' + item.name + '.');
      focusCard(shelf);
    });
    box.querySelector('.choose').addEventListener('click', function () { openSheet(shelf); });
    if (!count) return;
    box.querySelector('.minus').addEventListener('click', function () {
      var item = itemOn(shelf);
      if (!item) return;
      if (item.count > 1) return change(item, -1);
      remove(item);
      focusCard(shelf);
    });
    box.querySelector('.plus').addEventListener('click', function () { var item = itemOn(shelf); if (item) change(item, 1); });
    count.addEventListener('focus', function () { count.select(); });
    // While the number can't be used, there is no answer, so an old one never stays on the page
    count.addEventListener('input', function () {
      var item = itemOn(shelf), n = Words.read(count.value);
      item.unfinished = n === null || n % 1000 > 0 || n < 1000 || n > MOST_OF_ONE * 1000;
      if (!item.unfinished) item.count = n / 1000;
      refresh(item.unfinished ? '' : Words.number(item.count) + ' × ' + item.name + '.');
    });
    count.addEventListener('blur', function () {
      var item = itemOn(shelf);
      if (!item || !item.unfinished) return;
      item.unfinished = false;
      // Emptied, or typed 0: take it out. Anything else we can't read goes back to the last good number
      if (/^\s*0*\s*$/.test(count.value)) remove(item); else refresh(Words.number(item.count) + ' × ' + item.name + '.');
    });
  });

  function change(item, by) {
    item.count = Math.min(MOST_OF_ONE, item.count + by);
    refresh(Words.number(item.count) + ' × ' + item.name + '.');
  }

  // "3 items, £165"
  function allItems(items) {
    var n = 0, pence = 0;
    items.forEach(function (one) { n += one.count; pence += one.count * one.size; });
    return Words.number(n) + (n === 1 ? ' item, ' : ' items, ') + Words.money(pence);
  }
  // Whether this card's things fit: { tone, word, rest }. The rest is for screen readers
  function stateOf(who, result, mine) {
    if (!mine.length || isUnfinished(who)) return null;
    if (who.forSale) return { tone: 'over', word: 'Declare', rest: ', no allowance' };
    var parts = mine.filter(function (one) { return one.kind !== 'unclear'; }).map(function (one) { return result.categories[Check.categoryOf(one.kind)]; });
    var over = parts.filter(function (part) { return part.over; })[0];
    if (over) return over.noAllowance ? { tone: 'over', word: 'Declare', rest: ', no allowance' } : { tone: 'over', word: 'Over', rest: ' the limit' };
    if (parts.length < mine.length || parts.some(function (part) { return part.unclear; })) return { tone: 'cant', word: 'Can\'t say', rest: '' };
    return { tone: 'within', word: 'Within', rest: ' the limit' };
  }
  function drawState(box, state) {
    var label = box.querySelector('.state'), key = state ? state.word : '';
    box.dataset.tone = state ? state.tone : '';
    if (label.dataset.key === key) return;
    label.dataset.key = key;
    label.textContent = '';
    if (state) label.append(icon(state.tone, 16), make('span', {}, state.word, make('span', { className: 'vh' }, state.rest)));
  }
  function drawCards() {
    var who = person(), result = check(who);
    document.querySelectorAll('[data-card]').forEach(function (box) {
      var shelf = box.dataset.card, item = itemOn(shelf), first = usual(shelf), counts = box.querySelector('.stepper'), count = box.querySelector('.count');
      var mine = who.items.filter(function (one) { return one.shelf === shelf; }), more = mine.filter(function (one) { return one !== item; });
      var counted = !!(item && counts && item.kind !== 'unclear');
      box.classList.toggle('is-in', mine.length > 0);
      drawState(box, stateOf(who, result, mine));
      box.querySelector('.choose-text').textContent = shelf === 'goods' ? (mine.length ? allItems(mine) : 'Gifts, clothes, gadgets')
        : item ? capital(item.name) : first ? capital(first.name) : 'Choose the kind';
      box.querySelector('.also').textContent = shelf !== 'goods' && more.length ? 'and ' + more.map(function (one) { return one.kind === 'unclear' ? one.name : Words.number(one.count) + ' × ' + one.name; }).join(', ') : '';
      box.querySelector('.add').hidden = counted;
      box.querySelector('.add').textContent = mine.length ? 'Add another' : 'Add';
      if (!counts) return;
      counts.hidden = !counted;
      if (!counted) return;
      if (!item.unfinished && count.value.replace(/,/g, '') !== String(item.count)) count.value = item.count;
      if (item.unfinished) count.setAttribute('aria-invalid', 'true'); else count.removeAttribute('aria-invalid');
      box.querySelector('.minus').setAttribute('aria-label', item.count > 1 ? 'One fewer' : 'Remove');
      box.querySelector('.plus').disabled = item.count >= MOST_OF_ONE;
    });
  }

  /* ---------- The pop-up for choosing a kind, size, price or number ---------- */
  function shelfById(id) { return Limits.shelves.filter(function (shelf) { return shelf.id === id; })[0]; }
  function by(id, list) { return list.filter(function (one) { return one.id === id; })[0]; }

  // The kind the draft adds up to, or null while a question is still open
  function draftKind() {
    var type = draft.type;
    if (!type) return null;
    if (type.kind) return type.kind;
    if (!draft.reply) return null;
    if (type.asks === 'cider') return Check.sortDrink(draft.reply === 'yes' ? 'cider' : 'other', Limits.ciderBelow - 0.1);
    return Check.sortDrink('other', draft.reply === 'more' ? Limits.strengthLine + 0.1 : Limits.strengthLine);
  }

  function choice(name, value, text, note, checked, change) {
    var input = make('input', { type: 'radio', name: name, value: value, checked: checked, on: { change: change } });
    return make('label', { className: 'choice' }, input, make('span', {}, text, note ? make('small', {}, note) : null));
  }
  function group(id, legend, className, hint, choices) {
    var set = make('fieldset', { id: id, className: 'field' }, make('legend', {}, legend), hint ? make('p', { className: 'hint', id: id + '-hint' }, hint) : null,
      make('div', { className: 'choices ' + (className || '') }));
    if (hint) set.setAttribute('aria-describedby', id + '-hint');
    choices.forEach(function (one) { set.lastChild.append(one); });
    return set;
  }

  function openSheet(shelfId, typeId, sizeIndex) {
    var shelf = shelfById(shelfId);
    draft = { shelf: shelf, type: null, reply: null, sizeIndex: sizeIndex || 0, other: '', unit: '', price: '', count: '1' };
    // Spirits have nothing chosen in advance, because the kind decides the limit
    draft.type = typeId ? by(typeId, shelf.kinds) : shelfId === 'spirits' ? null : shelf.kinds[0];

    get('sheet-heading').textContent = shelf.name;
    get('sheet-about').textContent = shelf.about || '';
    get('sheet-picture').src = 'img/' + shelfId + '.svg';
    var form = get('sheet-form');
    form.textContent = '';
    if (shelf.kinds.length > 1) {
      form.append(group('kind', 'What is it?', '', null, shelf.kinds.map(function (type) {
        return choice('kind', type.id, type.name, type.note, type === draft.type, function () {
          draft.type = type; draft.reply = null; draft.sizeIndex = 0; draft.other = '';
          resize(drawRest);
        });
      })));
    }
    form.append(make('div', { id: 'rest' }));
    drawRest();
    if (!sheet.open) sheet.showModal();
    get('sheet-heading').focus();
    sheet.scrollTop = 0;
  }
  sheet.addEventListener('close', function () {
    if (sheet.open) return;  // opened again before this ran
    draft = null;
    // Leave the form in place while the pop-up slides away
    setTimeout(function () { if (!sheet.open) get('sheet-form').textContent = ''; }, calm.matches ? 0 : 260);
  });

  // Lets the pop-up grow or shrink to its new contents instead of jumping
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  function resize(change) {
    var before = sheet.open && !calm.matches ? sheet.offsetHeight : 0;
    change();
    var after = sheet.offsetHeight;
    if (!before || before === after) return;
    sheet.classList.add('is-moving');
    var move = sheet.animate([{ height: before + 'px' }, { height: after + 'px' }], { duration: 280, easing: 'cubic-bezier(.2, .8, .2, 1)' });
    move.onfinish = move.oncancel = function () { sheet.classList.remove('is-moving'); };
  }

  // Everything below "What is it?"
  function drawRest() {
    var rest = get('rest'), type = draft.type;
    rest.textContent = '';
    if (!type) return;

    if (type.kind === 'unclear') {
      rest.append(make('p', { className: 'note' }, 'The official sources don\'t settle how these count, so we can\'t check them. Add them and we\'ll leave them out of the sums.'), addButton());
      return;
    }
    if (type.asks === 'strength') {
      rest.append(group('reply', 'What does the label say?', 'pair', 'Look for % vol.', [
        choice('reply', 'less', Limits.strengthLine + '% or less', '', false, answered),
        choice('reply', 'more', 'More than ' + Limits.strengthLine + '%', '', false, answered)
      ]));
    }
    if (type.asks === 'cider') {
      rest.append(group('reply', 'Plain apple or pear, under ' + Limits.ciderBelow + '%?', 'pair', null, [
        choice('reply', 'yes', 'Yes', '', false, answered),
        choice('reply', 'no', 'No, or it\'s fruit-flavoured', '', false, answered)
      ]), make('p', { id: 'cider-note', className: 'note', hidden: true },
        'This counts with port and liqueurs, as a drink of ' + Limits.strengthLine + '% or less, not with cider. ', make('a', { href: 'how-it-works.html#worked-out' }, 'How we know')));
    }
    if (type.priced) drawPrice(rest); else drawSizes(rest, type);
    drawCount(rest);
    rest.append(addButton());
    refreshAdd();
  }

  function answered(event) {
    draft.reply = event.target.value;
    clearError('reply');
    if (get('cider-note')) resize(function () { get('cider-note').hidden = draft.reply !== 'no'; });
  }

  function sizeKind(type) { return type.kind || (type.asks === 'cider' ? 'cider' : 'over22'); }
  function sizeName(type, preset) { return preset.name || Words.size(sizeKind(type), preset.size); }

  function drawSizes(rest, type) {
    var kind = sizeKind(type), counted = kind in ITEMS;
    var choices = type.sizes.map(function (preset, i) {
      return choice('size', i, sizeName(type, preset), '', i === draft.sizeIndex, sized);
    });
    choices.push(choice('size', 'other', 'Other size', '', false, sized));
    rest.append(group('size', 'Size', 'sizes', null, choices));

    var units = counted || kind === 'tobacco' || kind === 'vape' ? null : ['cl', 'ml', 'litres'];
    draft.unit = units ? units[0] : '';
    var label = counted ? 'How many in each pack or box?' : kind === 'tobacco' ? 'Grams in each pouch or tin' : kind === 'vape' ? 'Millilitres of liquid in each' : 'How big is each one?';
    var field = make('div', { id: 'other', className: 'field', hidden: true },
      make('label', { htmlFor: 'other-size' }, label),
      make('div', { className: 'with-unit' },
        make('input', { id: 'other-size', type: 'text', inputMode: 'decimal', autocomplete: 'off', on: { input: function (event) { draft.other = event.target.value; clearError('other-size'); refreshAdd(); } } }),
        units ? make('select', { id: 'other-unit', 'aria-label': 'Unit', on: { change: function (event) { draft.unit = event.target.value; clearError('other-size'); refreshAdd(); } } })
          : counted ? null : make('span', { 'aria-hidden': 'true' }, kind === 'tobacco' ? 'grams' : 'ml')));
    if (units) units.forEach(function (unit) { field.querySelector('select').append(make('option', { value: unit }, unit)); });
    rest.append(field);
  }
  function sized(event) {
    draft.sizeIndex = event.target.value === 'other' ? 'other' : Number(event.target.value);
    resize(function () {
      get('other').hidden = draft.sizeIndex !== 'other';
      clearError('other-size');
      drawQuick();
    });
    refreshAdd();
    if (draft.sizeIndex === 'other') get('other-size').focus();
  }

  function drawPrice(rest) {
    rest.append(
      make('div', { className: 'field' },
        make('label', { htmlFor: 'price' }, 'Price of one, in pounds'),
        make('div', { className: 'with-unit' }, make('span', { 'aria-hidden': 'true' }, '£'),
          make('input', { id: 'price', type: 'text', inputMode: 'decimal', autocomplete: 'off', 'aria-describedby': 'price-hint', on: { input: function (event) { draft.price = event.target.value; clearError('price'); refreshAdd(); } } })),
        make('ul', { id: 'price-hint', className: 'hint hints' },
          make('li', {}, 'Leave out things you took from the UK, medicines you need, and a visitor\'s own luggage.'),
          make('li', {}, 'If it was a gift, use what it would cost to buy.'),
          make('li', {}, 'HMRC uses its own exchange rates, so a total close to the limit could go either way.'))));
  }

  function drawCount(rest) {
    rest.append(make('div', { className: 'field', role: 'group', 'aria-labelledby': 'count-label' },
      make('label', { id: 'count-label', htmlFor: 'count' }, 'How many?'),
      make('div', { className: 'count-row' },
        make('div', { className: 'stepper' },
          make('button', { type: 'button', id: 'fewer', 'aria-label': 'One fewer', on: { click: function () { step(-1); } } }, '−'),
          make('input', { id: 'count', type: 'text', inputMode: 'numeric', autocomplete: 'off', value: draft.count, on: {
            input: function (event) { draft.count = event.target.value; clearError('count'); refreshAdd(); },
            focus: function (event) { event.target.select(); }
          } }),
          make('button', { type: 'button', id: 'more', 'aria-label': 'One more', on: { click: function () { step(1); } } }, '+')),
        make('div', { id: 'quick', className: 'quick' }))));
    drawQuick();
  }
  function drawQuick() {
    var quick = get('quick'), preset = draft.type.sizes && draft.type.sizes[draft.sizeIndex];
    quick.textContent = '';
    (preset ? preset.quick : []).forEach(function (n) {
      quick.append(make('button', { type: 'button', className: 'quiet', 'aria-label': 'Set to ' + n, on: { click: function () { setCount(n); } } }, String(n)));
    });
  }
  function setCount(n) {
    draft.count = String(n);
    get('count').value = draft.count;
    clearError('count');
    refreshAdd();
  }
  function step(by) {
    var n = readCount();
    setCount(n === null ? 1 : Math.min(MOST_OF_ONE, Math.max(1, n + by)));
  }

  function readCount() {
    var n = Words.read(draft.count);
    return n === null || n % 1000 || n < 1000 || n > MOST_OF_ONE * 1000 ? null : n / 1000;
  }
  // The size in ml, grams or items, or the price in pence. Null if it can't be used
  function readSize() {
    if (draft.type.priced) {
      var price = Words.read(draft.price);
      return price === null || price % 10 || price < 10 || price > 1e8 ? null : price / 10;
    }
    if (draft.sizeIndex !== 'other') return draft.type.sizes[draft.sizeIndex].size;
    var size = Words.read(draft.other), kind = sizeKind(draft.type);
    if (size === null || size <= 0) return null;
    if (kind in ITEMS) return size % 1000 || size > 1e7 ? null : size / 1000;
    size = size * ({ cl: 10, litres: 1000 }[draft.unit] || 1) / 1000;
    return size > (kind === 'tobacco' ? 10000 : kind === 'vape' ? 1000 : 100000) ? null : size;
  }
  function sizeProblem() {
    var kind = sizeKind(draft.type), typed = Words.read(draft.other);
    if (kind in ITEMS) return 'Enter a whole number from 1 to 10,000.';
    if (typed === null || typed <= 0) return kind === 'tobacco' ? 'Enter the grams, such as 40.' : 'Enter a size, such as ' + (kind === 'vape' ? '20' : draft.unit === 'litres' ? '0.75' : draft.unit === 'ml' ? '250' : '37.5') + '.';
    return 'Enter a size up to ' + (kind === 'tobacco' ? '10,000 grams.' : kind === 'vape' ? '1,000 ml.' : '100 litres.');
  }

  function addButton() { return make('button', { type: 'button', id: 'add', className: 'main', on: { click: add } }, 'Add to basket'); }
  function refreshAdd() {
    var n = readCount(), size = readSize(), preset = draft.type.sizes && draft.type.sizes[draft.sizeIndex], text = 'Add to basket';
    if (n && size) {
      if (preset) text = 'Add ' + Words.number(n) + ' ' + (n === 1 ? preset.one : preset.many);
      else if (draft.type.priced) text = 'Add ' + Words.number(n) + ' at ' + Words.money(size);
      else text = 'Add ' + Words.number(n) + ' × ' + (sizeKind(draft.type) in ITEMS ? Words.number(size) : Words.size(sizeKind(draft.type), size));
    }
    get('add').textContent = text;
    get('fewer').disabled = n !== null && n <= 1;
    get('more').disabled = n !== null && n >= MOST_OF_ONE;
  }

  function showError(id, text) {
    clearError(id);
    var node = get(id), error = make('p', { className: 'error', id: id + '-error' }, text);
    var holder = node.closest('.with-unit, .count-row') || node.lastChild;
    holder.after(error);
    var target = node.matches('fieldset') ? node.querySelector('input') : node;
    node.setAttribute('aria-describedby', [error.id, id + '-hint'].filter(get).join(' '));
    if (target === node) node.setAttribute('aria-invalid', 'true'); else node.classList.add('invalid');
    return target;
  }
  function clearError(id) {
    var node = get(id), error = get(id + '-error');
    if (!error) return;
    error.remove();
    node.removeAttribute('aria-invalid');
    node.classList.remove('invalid');
    if (get(id + '-hint')) node.setAttribute('aria-describedby', id + '-hint'); else node.removeAttribute('aria-describedby');
  }

  // What a line in the basket is called
  function nameOf(type, kind, size) {
    if (type.priced) return 'item at ' + Words.money(size);
    if (kind === 'cigarettes') return size === 1 ? 'cigarettes' : size === 200 ? 'carton of 200 cigarettes' : 'pack of ' + Words.number(size) + ' cigarettes';
    if (kind in ITEMS) return size === 1 ? ITEMS[kind] : 'pack of ' + Words.number(size) + ' ' + ITEMS[kind];
    if (kind === 'tobacco') return Words.size(kind, size) + ' tobacco';
    var what = type.label || (type.asks === 'cider' ? (kind === 'cider' ? 'cider' : 'fruity or strong cider') : 'liqueur or other drink, ' + (kind === 'over22' ? 'over ' : 'up to ') + Limits.strengthLine + '%');
    return Words.size(sizeKind(type), size).replace('litres', 'litre') + ' ' + what;
  }

  function add() {
    var type = draft.type, shelf = draft.shelf.id;
    if (type.kind === 'unclear') {
      if (!person().items.some(function (item) { return item.kind === 'unclear'; })) put({ shelf: shelf, kind: 'unclear', name: 'chewing tobacco or snus', count: 1, size: 1 });
      sheet.close();
      refresh('Added chewing tobacco or snus.');
      focusCard(shelf);
      return;
    }
    var kind = draftKind(), size = readSize(), count = readCount(), wrong = [];
    if (!kind) wrong.push(showError('reply', type.asks === 'cider' ? 'Choose yes or no.' : 'Choose the strength on the label.'));
    if (size === null) wrong.push(type.priced ? showError('price', /[1-9]/.test(draft.price) && Words.read(draft.price) > 1e8 ? 'Enter a price up to £100,000. Anything above that is over the limit too.' : 'Enter the price in pounds, such as 45 or 45.50.') : showError('other-size', sizeProblem()));
    if (count === null) wrong.push(showError('count', 'Enter a whole number from 1 to 9,999.'));
    var name = !wrong.length && nameOf(type, kind, size), same = !wrong.length && sameAs(kind, size, name);
    if (same && same.count + count > MOST_OF_ONE) wrong.push(showError('count', 'You already have ' + Words.number(same.count) + ' of these. The most we can count is 9,999.'));
    if (wrong.length) { wrong[0].focus(); return; }

    var preset = type.sizes && type.sizes[draft.sizeIndex];
    put({ shelf: shelf, kind: kind, size: size, count: count, name: name, one: preset && preset.one, many: preset && preset.many });
    sheet.close();
    refresh('Added ' + Words.number(count) + ' × ' + name + '.');
    focusCard(shelf);
  }

  /* ---------- The answer ---------- */
  function linesIn(who, name) { return who.items.filter(function (item) { return item.kind !== 'unclear' && Check.categoryOf(item.kind) === name; }); }
  function sum(part) { return Object.keys(part.amounts).reduce(function (total, kind) { return total + part.amounts[kind]; }, 0); }
  function capOf(name, kind) { return ((privateCraft && Limits.privateCraft[name]) || Limits.limits[name])[kind]; }
  // One kind, or kinds with the same limit, such as beer and cider: these can be added up
  function addsUp(name, part) {
    var kinds = Object.keys(name === 'beerCider' ? Limits.limits[name] : part.amounts);
    return kinds.length === 1 || name === 'beerCider' ? kinds[0] : null;
  }
  function withItems(kind, value) { return Words.amount(kind, value) + (kind in ITEMS ? ' ' + ITEMS[kind] : ''); }

  function used(name, part) {
    if (part.unclear) return 'No result';
    var kind = addsUp(name, part);
    if (part.noAllowance) return (kind ? withItems(kind, sum(part)) + ', no' : 'No') + ' allowance';
    if (!kind || name === 'spiritsOther') return Words.percent(part.percent, part.over) + (part.over ? ' of the limit' : ' used');
    var total = sum(part), cap = capOf(name, kind);
    if (kind === 'goods') return Words.money(total) + ' of ' + Words.money(cap);
    if (name === 'beerCider' || name === 'wine') return Words.number(total / 1000) + ' of ' + Words.litres(cap);
    return Words.number(total) + ' of ' + withItems(kind, cap);
  }

  // "Room for 18 more 75 cl bottles"
  function room(name, part, lines) {
    if (part.unclear) return 'Chewing tobacco or snus might share this limit, so we can\'t say.';
    if (!part.left) return 'Full. ' + (name === 'tobacco' ? 'One' : 'Any') + ' more, and tax is due on all of it.';
    var last = lines[lines.length - 1], n = Check.roomFor(part, last.kind, last.size), kind = addsUp(name, part);
    if (name === 'spiritsOther') {
      var neat = function (ml) { return ml < 1000 ? ml : Math.floor(ml / 10) * 10; };  // two decimals are enough, rounded down
      return 'Room for ' + Words.amount('over22', neat(Check.room(part, 'over22'))) + ' of spirits, or ' + Words.amount('upTo22', neat(Check.room(part, 'upTo22'))) + ' of drinks up to ' + Limits.strengthLine + '%';
    }
    if (name === 'tobacco' && !kind) {
      var sticks = Check.room(part, 'cigarettes'), grams = Check.room(part, 'tobacco');
      return sticks || grams ? 'Room for ' + (sticks ? withItems('cigarettes', sticks) + ', or ' : '') + Words.amount('tobacco', grams) + ' of tobacco' : 'Almost full. There\'s no room for another cigarette.';
    }
    if (last.one && last.size !== 1 && n >= 1) {
      var bottle = name === 'vaping' ? null : Words.size(last.kind, last.size).replace('litres', 'litre');
      if (kind in ITEMS) return 'Room for ' + Words.number(n) + ' more ' + (n === 1 ? last.one : last.many) + ' of ' + last.size;
      if (bottle) return 'Room for ' + Words.number(n) + ' more ' + bottle + ' ' + (n === 1 ? last.one : last.many);
    }
    var left = Check.room(part, kind);
    if (!left) return 'Almost full. There\'s no room for anything more.';
    return 'Room for ' + Words.amount(kind, left) + ' more';
  }

  // "Tax is due on all 25 bottles, not just the extra one."
  function taxDue(name, part, lines) {
    var one = lines.length === 1 && lines[0], kind = addsUp(name, part), most = one && Check.most(one.kind, one.size, privateCraft);
    if (kind === 'goods') {
      var tooDear = lines.some(function (item) { return item.size > capOf(name, 'goods'); }), split = tooDear ? ' One item can\'t be split between people.' : '';
      if (one && one.count === 1) return 'Tax is due on the full ' + Words.money(one.size) + '.' + split;
      return 'Tax is due on the full ' + Words.money(sum(part)) + ', not just the extra ' + Words.money(sum(part) - capOf(name, 'goods')) + '.' + split;
    }
    if (one && one.many && one.count > 1 && most) {
      var extra = one.count - most;
      return 'Tax is due on ' + (one.count === 2 ? 'both ' : 'all ' + Words.number(one.count) + ' ') + one.many + ', not just the extra ' + (extra === 1 ? 'one' : Words.number(extra)) + '.';
    }
    if (!kind) return 'Tax is due on all of it, not just the extra.';
    return 'Tax is due on all ' + withItems(kind, sum(part)) + ', not just the extra ' + Words.amount(kind, sum(part) - capOf(name, kind)) + '.';
  }

  function mostAllowed(name, part, lines) {
    var they = now ? 'they' : 'you', start = 'The most ' + they + ' can bring is ', one = lines.length === 1 && lines[0], kind = addsUp(name, part);
    if (kind === 'goods') return start + Words.money(capOf(name, 'goods')) + ' in total.';
    var most = one && Check.most(one.kind, one.size, privateCraft);
    if (one && one.many && most) return start + Words.number(most) + ' ' + (most === 1 ? one.one : one.many) + '.';
    if (kind) return start + withItems(kind, capOf(name, kind)) + ' in total.';
    if (name === 'spiritsOther') return start + Words.litres(capOf(name, 'over22')) + ' over ' + Limits.strengthLine + '%, or ' + Words.litres(capOf(name, 'upTo22')) + ' up to ' + Limits.strengthLine + '%, or a mix that adds up to 100%.';
    return start + 'a mix that adds up to 100%.';
  }

  // The headline for one traveller: { tone, title, text, short }
  function headline(who, result) {
    var out = result.over.filter(function (name) { return result.categories[name].noAllowance; });
    var over = result.over.filter(function (name) { return !result.categories[name].noAllowance; });
    var names = function (list) { return Words.list(list.map(function (name) { return CATEGORIES[name].the; })); };
    if (who.forSale) return { tone: 'over', title: 'No allowance for goods you sell', text: 'Goods you sell or are paid for have no allowance. You must declare them, whatever the amount.', short: 'declare the goods for sale' };
    if (result.over.length) {
      var many = out.length > 1 || (out[0] && CATEGORIES[out[0]].many), it = many ? 'them' : 'it';
      var title = out.length ? 'No allowance under ' + Limits.fullAge + (over.length ? ', and everything else is over the limit' : '')
        : over.length === 1 ? CATEGORIES[over[0]].name + (CATEGORIES[over[0]].many ? ' are' : ' is') + ' over the limit'
        : over.length + ' limits are over: ' + over.map(function (name) { return CATEGORIES[name].the; }).join(', ');
      var text = out.length ? 'Declare the ' + names(out) + ': tax is due on all of ' + it + '. Nobody else\'s allowance can cover ' + it + '.'
        : over.length === 1 ? taxDue(over[0], result.categories[over[0]], linesIn(who, over[0]))
        : 'Tax is due on everything in each of these, not just the extra.';
      return { tone: 'over', title: title, text: text, short: 'declare ' + (result.over.length === 1 && result.over[0] === 'otherGoods' ? '' : 'the ') + names(result.over) };
    }
    if (result.unclear) return { tone: 'cant', title: 'We can\'t answer this one', short: 'we can\'t answer this one' };
    return { tone: 'within', title: 'Within the limits', text: (now ? 'They' : 'You') + ' don\'t need to declare these goods or pay tax on them.', short: 'within the limits' };
  }


  function icon(tone, size) { return make('img', { src: 'img/result-' + { within: 'within', over: 'over', cant: 'cant-answer' }[tone] + '.svg', alt: '', width: size, height: size }); }

  // The bar fills towards the limit. When it's over, a mark shows where the limit was
  function meter(part) {
    var fill = make('span', { className: 'fill' }), box = make('div', { className: 'meter', 'aria-hidden': 'true' }, fill);
    fill.style.width = (!part || part.over ? 100 : part.unclear ? 0 : Math.max(2, part.percent)) + '%';
    if (part && part.over && !part.noAllowance) {
      var mark = make('span', { className: 'mark' });
      mark.style.left = 10000 / part.percent + '%';
      box.append(mark);
    }
    return box;
  }

  // One line for each thing, only where a card can't show it all
  function lineFor(item) {
    var counted = item.kind !== 'unclear';
    function again(message) { refresh(message); }
    return make('li', {},
      make('div', {}, make('span', { className: 'line-name' }, capital(item.name)),
        make('button', { type: 'button', className: 'link', 'aria-label': 'Remove ' + item.name, 'data-key': 'remove-' + item.id, on: { click: function () { remove(item); goTo(get('answer-heading')); } } }, 'Remove')),
      counted ? make('div', { className: 'stepper small', role: 'group', 'aria-label': capital(item.name) },
        make('button', { type: 'button', className: 'minus', 'aria-label': 'One fewer', disabled: item.count < 2, 'data-key': 'minus-' + item.id, on: { click: function () { change(item, -1); } } }, '−'),
        make('span', { className: 'number' }, Words.number(item.count)),
        make('button', { type: 'button', className: 'plus', 'aria-label': 'One more', disabled: item.count >= MOST_OF_ONE, 'data-key': 'plus-' + item.id, on: { click: function () { change(item, 1); } } }, '+')) : null);
  }

  function groupRow(who, name, result) {
    var part = result.categories[name], lines = linesIn(who, name);
    var mine = who.items.filter(function (item) { return (item.kind === 'unclear' ? 'tobacco' : Check.categoryOf(item.kind)) === name; });
    var say = !part || part.noAllowance ? '' : part.over ? mostAllowed(name, part, lines) : room(name, part, lines);
    var row = make('li', { 'data-name': name, className: !part ? '' : part.over ? 'is-over' : part.unclear ? 'is-cant' : '' },
      make('img', { className: 'row-pic', src: 'img/' + { beerCider: 'beer', wine: 'wine', spiritsOther: 'spirits', tobacco: 'tobacco', vaping: 'vapes', otherGoods: 'goods' }[name] + '.svg', alt: '', width: 112, height: 156 }),
      make('div', { className: 'use' }, make('strong', {}, CATEGORIES[name].name), make('span', {}, who.forSale ? 'No allowance' : part ? used(name, part) : 'No result')),
      who.forSale || !part ? null : meter(part),
      make('p', { className: 'room' }, say ? say.replace(/\.$/, '') + '. ' : '', outside('Source', Limits.source, 'Source for the ' + CATEGORIES[name].the + ' limit')));
    if (mine.length > 1 || name === 'otherGoods' || mine[0].kind === 'unclear') row.append(make('ul', { className: 'lines' }, ...mine.map(lineFor)));
    return row;
  }

  function verdict(tone, title, content) {
    return make('div', { className: 'verdict ' + tone }, icon(tone, 36), make('h3', {}, title), ...content);
  }
  function askHmrc() {
    return make('p', {}, 'The official sources don\'t settle how chewing tobacco and snus count. Ask HMRC on ', make('a', { href: 'tel:' + HMRC_PHONE.replace(/ /g, '') }, HMRC_PHONE.replace(/ /g, '\u00a0')), '.');
  }

  // For the board at the top: { wine: { text: '9 of 18 litres', percent: 50, over: false } }
  function usedNow(who) {
    var parts = check(who).categories, out = {};
    Object.keys(parts).forEach(function (name) {
      var part = parts[name];
      if (!part.unclear) out[name] = { text: part.noAllowance ? 'No allowance' : used(name, part), percent: part.over ? 100 : part.percent, over: !!part.over };
    });
    return out;
  }

  // The words change at once. The bar glides on from where it was
  var drawn = {};
  function glide(row, from, isNew) {
    var fill = row.querySelector('.fill'), mark = row.querySelector('.mark'), how = { duration: 750, easing: 'cubic-bezier(.22, .8, .26, 1)' };
    if (isNew) row.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], how);
    if (fill) fill.animate([{ width: from + '%' }, { width: fill.style.width }], how);
    if (mark && from < 100) mark.animate([{ left: '100%' }, { left: mark.style.left }], how);
  }

  function drawAnswer() {
    var who = person(), empty = isEmpty(who), unfinished = isUnfinished(who), result = check(who), head = headline(who, result), over = result.over.length > 0;
    var box = get('verdict'), groups = get('groups'), held = document.activeElement && document.activeElement.dataset.key;
    var old = {}, key = head.tone + head.title;
    if (drawn.who === who) groups.querySelectorAll('[data-name]').forEach(function (row) {
      var bar = row.querySelector('.fill');
      if (bar) old[row.dataset.name] = 100 * bar.offsetWidth / bar.parentNode.offsetWidth;
    });
    box.textContent = '';
    groups.textContent = '';
    get('answer').classList.toggle('is-waiting', people.length === 1 && empty);
    if (empty || unfinished) {
      box.append(make('p', { className: 'waiting' }, unfinished ? 'Type a whole number from 1 to 9,999 to see the answer.' : now ? 'Nothing added for traveller ' + (now + 1) + ' yet.' : 'Add something, and the answer shows here.'));
      over = false;
    } else {
      if (who.forSale) {
        box.append(verdict('over', head.title, [make('p', {}, head.text), make('p', {}, 'To check ' + (now ? 'their' : 'your') + ' own things, leave the sale goods out and change the answer to that question.'),
          make('p', {}, outside('How to declare goods for sale', COMMERCIAL))]));
      } else {
        var clear = Object.keys(result.categories).some(function (name) { return !result.categories[name].over && !result.categories[name].unclear; });
        if (over) box.append(verdict('over', head.title, [make('p', {}, head.text)]));
        if (result.unclear) box.append(verdict('cant', 'We can\'t answer this one', [askHmrc()]));
        if (!over && clear) box.append(verdict('within', result.unclear ? 'The rest is within the limits' : head.title, result.unclear ? [] : [make('p', {}, head.text)]));
      }
      Object.keys(CATEGORIES).forEach(function (name) {
        if (result.categories[name] || (name === 'tobacco' && result.unclear)) groups.append(groupRow(who, name, result));
      });
    }
    if (!empty && !unfinished) {
      box.classList.toggle('is-new', drawn.key !== key);
      if (!calm.matches) groups.querySelectorAll('[data-name]').forEach(function (row) { glide(row, old[row.dataset.name] || 0, drawn.who === who && !(row.dataset.name in old)); });
    }
    drawn = { who: who, key: empty || unfinished ? '' : key };
    get('todo').hidden = !over;
    get('ways').hidden = !over || who.forSale;
    get('whose').hidden = !over;
    get('other-rules').hidden = empty || unfinished;
    get('send').hidden = empty || unfinished;
    get('assumed').hidden = empty || unfinished;
    get('assumed-text').textContent = 'We assumed: arriving in England, Scotland or Wales, ' + (who.under17 ? 'under ' + Limits.fullAge : 'aged ' + Limits.fullAge + ' or over') +
      (who.forSale ? ', with some of it for sale' : ', all for ' + (now ? 'them' : 'you') + ' or for gifts') +
      (result.categories.otherGoods ? ', and ' + (privateCraft ? '' : 'not ') + 'on a private plane or boat' : '') + '.';
    if (held) {  // pressing a button here draws the list again, so give the keyboard its place back
      var again = groups.querySelector('[data-key="' + held + '"]');
      if (again) (again.disabled ? again.parentNode.querySelector('.plus:not(:disabled), .minus:not(:disabled)') : again).focus({ preventScroll: true });
    }
  }

  /* ---------- Several people ---------- */
  function statusOf(who) { return isEmpty(who) || isUnfinished(who) ? null : headline(who, check(who)); }
  function drawPeople() {
    var box = get('people'), many = people.length > 1;
    box.textContent = '';
    box.className = 'people' + (many ? ' many' : '');
    people.forEach(function (who, i) {
      var status = statusOf(who);
      box.append(make('button', { type: 'button', className: 'person', 'aria-pressed': String(i === now), on: { click: function () { openPerson(i); box.children[i].focus(); } } },
        many ? (status ? icon(status.tone, 22) : make('span', { className: 'no-icon' })) : null,
        make('span', {}, make('strong', {}, nameOfPerson(i)), many ? ': ' + (status ? status.short : 'nothing added yet') : '')));
    });
    if (people.length < MOST_TRAVELLERS) box.append(make('button', { type: 'button', className: 'person new', on: { click: addPerson } }, '+ Add person'));
    get('remove-person').hidden = !now;
    get('remove-person').textContent = 'Remove traveller ' + (now + 1);
    get('whose-cards').hidden = !many;
    get('whose-cards').textContent = now ? 'Traveller ' + (now + 1) + '\'s things' : 'Your things';
  }
  function openPerson(i) {
    now = i;
    refresh();
  }
  function addPerson() {
    people.push(newPerson());
    openPerson(people.length - 1);
    openAbout();
  }
  get('add-person').addEventListener('click', addPerson);
  get('remove-person').addEventListener('click', function () {
    var gone = nameOfPerson(now);
    people.splice(now, 1);
    now = Math.max(0, now - 1);
    refresh(gone + ' removed.');
    goTo(get('answer-heading'));
  });

  /* ---------- About the person and the trip ---------- */
  function openAbout() {
    var who = person(), first = now === 0;
    get('about-heading').textContent = first ? 'About your trip' : 'About traveller ' + (now + 1);
    get('trip').hidden = !first;
    get('about-hint').hidden = first;
    get('under17').checked = who.under17;
    get('for-sale').checked = who.forSale;
    get('private').checked = privateCraft;
    get('under17-text').textContent = (first ? 'I\'m' : 'They\'re') + ' under ' + Limits.fullAge;
    get('for-sale-text').textContent = first ? 'I\'ll sell some of this, or someone is paying me for it' : 'They\'ll sell some of this, or someone is paying them for it';
    get('about-done').textContent = first ? 'Done' : 'Add their things';
    document.querySelector('input[name=arrive][value=' + place + ']').checked = true;
    about.showModal();
    get('about-heading').focus();
  }
  document.querySelectorAll('[data-about]').forEach(function (button) { button.addEventListener('click', openAbout); });
  get('under17').addEventListener('change', function (event) { person().under17 = event.target.checked; refresh(); });
  get('for-sale').addEventListener('change', function (event) { person().forSale = event.target.checked; refresh(); });
  get('private').addEventListener('change', function (event) { privateCraft = event.target.checked; refresh(); });
  document.querySelectorAll('input[name=arrive]').forEach(function (input) { input.addEventListener('change', function () { arrive(input.value); }); });
  // Both pop-ups close with their button, the Escape key, or a click outside them
  [sheet, about].forEach(function (dialog) {
    dialog.addEventListener('click', function (event) { if (event.target === dialog || event.target.closest('.x, #about-done')) dialog.close(); });
  });
  about.addEventListener('close', function () {
    if (now) goTo(get('whose-cards')); else if (place === 'NI') goTo(get('northern-heading'));
  });

  function arrive(where) {
    place = where;
    get('gb').hidden = place !== 'GB';
    northern.classList.toggle('open', place === 'NI');
    get('place').textContent = place === 'NI' ? 'Northern Ireland' : 'England, Scotland or Wales';
    drawBar(overall());
  }
  // Northern Ireland: a written answer for each route
  var northern = get('northern-ireland');
  northern.querySelectorAll('[data-from]').forEach(function (button) {
    button.addEventListener('click', function () {
      var answer = Check.route({ from: button.dataset.from, to: 'NI' });
      northern.querySelectorAll('[data-from]').forEach(function (other) { other.setAttribute('aria-pressed', String(other === button)); });
      northern.querySelectorAll('[data-route]').forEach(function (block) { block.classList.toggle('open', block.dataset.route === answer); });
      goTo(northern.querySelector('[data-route].open h3'));
    });
  });

  /* ---------- The answer in one line on phones, and what a screen reader hears ---------- */
  var ORDER = ['over', 'cant', 'within'], said = '', timer;

  function overall() {
    var all = people.map(function (who, i) { var status = statusOf(who); return status && { tone: status.tone, title: status.title, short: status.short, i: i }; }).filter(Boolean);
    all.sort(function (a, b) { return ORDER.indexOf(a.tone) - ORDER.indexOf(b.tone) || a.i - b.i; });
    var worst = all[0];
    if (!worst || isUnfinished(person())) return null;
    var text = people.length === 1 || worst.tone === 'within' ? worst.title : nameOfPerson(worst.i) + ': ' + worst.short;
    if (people.length > 1 && worst.tone === 'within') text = all.length === people.length ? 'Everyone is within the limits' : 'Within the limits so far';
    return { tone: worst.tone, text: text };
  }
  function drawBar(status) {
    var show = !!status && place === 'GB';
    get('bar').hidden = !show;
    if (!show) return;
    get('bar').className = 'bar ' + status.tone;
    get('bar-text').textContent = status.text;
    get('bar-icon').src = icon(status.tone).getAttribute('src');
  }
  // One short message, after a pause, so quick taps on + don't pile up
  function say(change, status) {
    var answer = isUnfinished(person()) ? '' : status ? status.text + '.' : 'Nothing added yet.';
    clearTimeout(timer);
    timer = setTimeout(function () {
      var message = [change, answer === said ? '' : answer].filter(Boolean).join(' ');
      said = answer;
      if (message) get('live').textContent = message;
    }, 400);
  }
  get('bar').addEventListener('click', function (event) {
    event.preventDefault();
    get('answer-heading').focus({ preventScroll: true });
    get('answer').scrollIntoView({ block: 'start' });
  });
  // Draws everything again from the basket, so an old answer is never left on the page
  function refresh(change) {
    var status = overall();
    drawCards();
    drawPeople();
    drawAnswer();
    drawBar(status);
    say(change, status);
    // For js/scene.js: what is in the basket now. Nothing waits for it
    document.dispatchEvent(new CustomEvent('basket', { detail: { who: person(), tone: (statusOf(person()) || {}).tone || '', limits: isUnfinished(person()) || person().forSale ? {} : usedNow(person()), items: person().items.map(function (item) { return { id: item.id, shelf: item.shelf, kind: item.kind, size: item.size, count: item.count }; }) } }));
  }

  /* ---------- Starting ---------- */
  document.querySelectorAll('[data-open]').forEach(function (button) {
    button.addEventListener('click', function () { var to = button.dataset.open.split(' '); openSheet(to[0], to[1]); });
  });
  // The other pages link here with something ready to add
  var READY = { '#add-carton': ['tobacco', 'cigarettes', 1], '#add-wine': ['wine'] };
  function fromAddress() {
    if (READY[location.hash]) { arrive('GB'); openSheet.apply(null, READY[location.hash]); }
    if (location.hash === '#northern-ireland') { arrive('NI'); goTo(get('northern-heading')); }
  }
  window.addEventListener('hashchange', fromAddress);
  // Fetch the three result pictures early, so none is missing beside the first answer
  ORDER.forEach(function (tone) { new Image().src = icon(tone).src; });
  refresh();
  clearTimeout(timer);
  fromAddress();
})();
