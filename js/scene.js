/*
  Duty Free Limit Check: the pictures on the home page that follow the basket.

  - The board at the top: a line under each limit fills up
  - The open case: everything is drawn one by one, side by side, as large as fits. The numbers
    under it are always exact, even when there is too much to draw
  - The two doors: the one that fits the answer opens, and the case moves to it

  tool.js says what is in the basket through a "basket" event. The answer in words never waits
  for this file, and doesn't need it.
*/
(function () {
  'use strict';
  var gate = document.querySelector('.gate'), pack = document.querySelector('.pack'), tally = document.querySelector('.tally'), nodes = {}, now = [];
  var MOST = 96;   // more than this can't be told apart
  // Which part of each 112 x 156 picture is the thing itself: left, top, width, height
  var CUT = { wine: [28, 4, 56, 142], spirits: [24, 8, 64, 140], port: [26, 4, 60, 142], beer: [30, 30, 52, 116], cider: [30, 30, 52, 116], vapes: [32, 24, 60, 122], tobacco: [26, 44, 60, 104], carton: [6, 40, 100, 108], cigars: [6, 40, 100, 108], pouch: [16, 50, 80, 98], heated: [20, 44, 72, 104], goods: [14, 38, 84, 110] };
  var ORDER = ['wine', 'port', 'spirits', 'beer', 'cider', 'tobacco', 'carton', 'pouch', 'cigars', 'heated', 'vapes', 'goods'];
  // Real things aren't all as tall as a bottle of wine
  var TALL = { wine: 1, port: 1, spirits: .92, beer: .62, cider: .62, vapes: .6, tobacco: .5, carton: .55, cigars: .55, pouch: .5, heated: .5, goods: .72 };
  function picture(item) {
    if (item.shelf === 'tobacco') return item.size === 200 ? 'carton' : { tobacco: 'pouch', cigars: 'cigars', cigarillos: 'cigars', heated: 'heated' }[item.kind] || 'tobacco';
    if (item.shelf === 'beer') return item.kind === 'beer' ? 'beer' : 'cider';
    return item.shelf === 'spirits' && item.kind === 'upTo22' ? 'port' : item.shelf;
  }
  // Lays everything out in rows for one height. Null if it doesn't fit
  function layOut(list, tall, wide, high) {
    var gap = Math.max(1.5, tall * .07), rows = [[]], x = 0;
    list.forEach(function (name) {
      var h = tall * TALL[name], w = h * CUT[name][2] / CUT[name][3];
      if (x && x + w > wide) { rows.push([]); x = 0; }
      rows[rows.length - 1].push({ name: name, w: w, h: h, x: x });
      x += w + gap;
    });
    var y = 0, out = [];
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i], last = row[row.length - 1], line = Math.max.apply(null, row.map(function (one) { return one.h; })), left = (wide - last.x - last.w) / 2;
      if (left < -.5) return null;
      y += line;
      row.forEach(function (one) { one.x += left; one.y = y - one.h; out.push(one); });
      y += gap * 1.3;
    }
    y -= gap * 1.3;
    if (y > high) return null;
    out.forEach(function (one) { one.y += high - y; });   // it all stands on the bottom
    return out;
  }
  function draw() {
    var wide = pack.clientWidth, high = pack.clientHeight, groups = {}, total = 0;
    now.forEach(function (item) { var name = picture(item); groups[name] = (groups[name] || 0) + item.count; total += item.count; });
    var names = ORDER.filter(function (name) { return groups[name]; }), list = [];
    names.forEach(function (name) {
      var n = total <= MOST ? groups[name] : Math.max(1, Math.floor(groups[name] * MOST / total));
      while (n--) list.push(name);
    });
    var low = 4, top = high * .62, best = list.length ? layOut(list, top, wide, high) : [];
    if (!best) {
      for (var i = 0; i < 14; i++) { var mid = (low + top) / 2, tried = layOut(list, mid, wide, high); if (tried) { low = mid; best = tried; } else top = mid; }
    }
    var seen = {}, used = {};
    (best || []).forEach(function (one) {
      var k = seen[one.name] = (seen[one.name] || 0) + 1, key = one.name + k, node = nodes[key], cut = CUT[one.name], big = one.h / cut[3];
      if (!node) {
        node = nodes[key] = document.createElement('span');
        var img = new Image();
        img.src = 'img/' + one.name + '.svg';
        img.alt = '';
        node.append(img);
        node.className = 'new';
        pack.append(node);
      }
      node.style.width = one.w + 'px';
      node.style.height = one.h + 'px';
      node.style.transform = 'translate(' + one.x.toFixed(2) + 'px,' + one.y.toFixed(2) + 'px)';
      node.firstChild.style.width = 112 * big + 'px';
      node.firstChild.style.height = 156 * big + 'px';
      node.firstChild.style.transform = 'translate(' + -cut[0] * big + 'px,' + -cut[1] * big + 'px)';
      used[key] = true;
    });
    Object.keys(nodes).forEach(function (key) { if (!used[key]) { nodes[key].remove(); delete nodes[key]; } });
    tally.textContent = '';
    names.forEach(function (name) {
      var line = document.createElement('li'), img = new Image();
      img.src = 'img/' + name + '.svg';
      img.alt = '';
      line.append(img, '×' + groups[name].toLocaleString('en-GB'));
      tally.append(line);
    });
  }

  function drawBoard(limits) {
    document.querySelectorAll('.board [data-part]').forEach(function (row) {
      var used = limits[row.dataset.part];
      row.dataset.state = !used ? '' : used.over ? 'over' : 'within';
      // The unit stands beside it already
      row.querySelector('em').textContent = used ? used.text.replace(/[ \u00a0](litres?|ml|cigarettes|cigars|small cigars|heated sticks)$/, '') : '';
      row.querySelector('i').style.transform = 'scaleX(' + (used ? Math.max(.02, used.percent / 100) : 0) + ')';
    });
  }

  document.addEventListener('basket', function (event) {
    now = event.detail.items;
    gate.dataset.tone = event.detail.tone;
    drawBoard(event.detail.limits);
    draw();
  });
  addEventListener('resize', draw);
})();
