/*
  Duty Free Limit Check: the luggage label that passes the page on.

  A button beside the answer, under the film and in the footer. On a phone it opens the phone's own share menu.
  Elsewhere it opens a few plain links in the page itself, so it covers nothing. It sends the
  page's address, never the basket. Nothing loads from other sites, and nothing is sent until
  someone chooses.
*/
(function () {
  'use strict';

  var ICONS = {
    copy: 'M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1',
    whatsapp: 'M4 20l1.300-4A8 8 0 1 1 8.500 19zM9 9.500c0 3 2.500 5.500 5.500 5.500l1-1.500-2-1-1 .8c-1-.4-1.800-1.200-2.200-2.200l.8-1-1-2z',
    email: 'M3 6h18v12H3zM3 6l9 7 9-7',
    facebook: 'M14 24V13.700h3.800l.6-4.200H14V6.800c0-1.200.6-2.100 2.300-2.100h2.200V1.200A20 20 0 0 0 15.300 1C12 1 9.700 3 9.700 6.400v3.100H6v4.200h3.700V24z',
    x: 'M18.900 1.200h3.700l-8 9.200L24 22.800h-7.400l-5.800-7.500-6.600 7.500H.5l8.600-9.800L0 1.200h7.600l5.200 6.900zM17.600 20.600h2L6.500 3.200H4.300z'
  };
  var SVG = 'http://www.w3.org/2000/svg';
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // The page, or one part of it: the film's label carries its own address and words
  function page(box) {
    var part = box.dataset;
    return { url: document.querySelector('link[rel=canonical]').href + (part.part || ''), title: part.title || document.title, text: part.text || document.querySelector('meta[property="og:title"]').content };
  }
  function make(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  function icon(name) {
    var svg = document.createElementNS(SVG, 'svg'), path = document.createElementNS(SVG, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    if (name === 'facebook' || name === 'x') svg.setAttribute('class', 'solid');
    path.setAttribute('d', ICONS[name]);
    svg.append(path);
    return svg;
  }

  // The ways to send it, opened below the label
  function open(box) {
    var it = page(box), both = encodeURIComponent(it.text + ' ' + it.url), ways = make('div', 'ways-to-send'), list = make('ul');
    function add(way) { var item = make('li'); item.append(way); list.append(item); }
    var copyButton = make('button');
    copyButton.type = 'button';
    copyButton.append(icon('copy'), 'Copy link');
    copyButton.addEventListener('click', function () { copy(box); });
    add(copyButton);
    [
      ['whatsapp', 'WhatsApp', 'https://wa.me/?text=' + both],
      ['facebook', 'Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(it.url)],
      ['x', 'X', 'https://x.com/intent/post?text=' + encodeURIComponent(it.text) + '&url=' + encodeURIComponent(it.url)],
      ['email', 'Email', 'mailto:?subject=' + encodeURIComponent(it.text) + '&body=' + both]
    ].forEach(function (way) {
      var link = make('a');
      link.href = way[2];
      link.append(icon(way[0]), way[1]);
      if (way[0] !== 'email') {
        link.target = '_blank';
        link.rel = 'noopener';
        link.append(make('span', 'vh', ' (opens in a new tab)'));
      }
      link.addEventListener('click', function () { setTimeout(function () { close(box, true); }); });   // the link opens first
      add(link);
    });
    var note = make('p', 'send-note', box.dataset.note || 'This sends the page, not what you added.');
    note.setAttribute('role', 'status');
    ways.append(list, note);
    box.append(ways);
    box.querySelector('.send-open').setAttribute('aria-expanded', 'true');
    copyButton.focus({ preventScroll: true });
    ways.scrollIntoView({ block: 'nearest' });
  }
  function close(box, focus) {
    var ways = box.querySelector('.ways-to-send'), button = box.querySelector('.send-open');
    if (ways) ways.remove();
    button.setAttribute('aria-expanded', 'false');
    if (focus) button.focus({ preventScroll: true });
  }

  function copy(box) {
    var url = page(box).url;
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () {
      close(box, true);
      said(box, 'Link copied');
    }).catch(function () {
      var note = box.querySelector('.send-note');
      if (note) note.textContent = 'Copy this link: ' + url;
    });
  }
  // The label says it's done, and turns once on its string
  function said(box, words) {
    var label = box.querySelector('.send-words'), status = box.querySelector('.send-status');
    label.dataset.was = label.dataset.was || label.textContent;
    label.textContent = words;
    status.textContent = words;
    clearTimeout(box.timer);
    box.timer = setTimeout(function () { label.textContent = label.dataset.was; status.textContent = ''; }, 3000);
    if (!calm) box.querySelector('.send-open').animate([0, -4, 2.5, -1, 0].map(function (turn) { return { rotate: turn + 'deg', easing: 'ease-in-out' }; }), { duration: 1200 });
  }

  document.querySelectorAll('.send').forEach(function (box) {
    box.querySelector('.send-open').addEventListener('click', function () {
      if (box.querySelector('.ways-to-send')) return close(box);
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
        navigator.share(page(box)).catch(function (error) { if (error.name !== 'AbortError') open(box); });
        return;
      }
      open(box);
    });
    box.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && box.querySelector('.ways-to-send')) close(box, true);
    });
  });
})();
