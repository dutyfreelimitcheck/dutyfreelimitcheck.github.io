/*
  Duty Free Limit Check: parts below the first screen fade in, once, as you scroll.
  Only what is still out of sight is ever hidden, and only while this file runs. People who ask
  for less movement get the page as it is.
*/
(function () {
  'use strict';
  if (!window.IntersectionObserver || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var waiting = [];
  var watch = new IntersectionObserver(function (seen) {
    seen.filter(function (one) { return one.isIntersecting; }).forEach(function (one, i) { show(one.target, Math.min(i, 5) * 70); });
  }, { rootMargin: '0px 0px -6%' });
  function show(part, late) {
    watch.unobserve(part);
    if (waiting.indexOf(part) < 0) return;
    waiting.splice(waiting.indexOf(part), 1);
    part.style.setProperty('--late', late + 'ms');
    part.classList.add('come');
    part.classList.remove('wait');
    setTimeout(function () { part.classList.remove('come'); part.style.removeProperty('--late'); }, late + 1700);
  }
  function showAll() { waiting.slice().forEach(function (part) { show(part, 0); }); }

  var PARTS = '.part > :not(ul, ol, div), .part > .panel, .part > .quiz, .part > div:not(.panel) > *, .part > :is(ul, ol) > li, .mixes > li, .next > a, .foot-top > *, .footer-main > *';
  document.querySelectorAll(PARTS).forEach(function (part) {
    if (part.getBoundingClientRect().top < innerHeight || part.closest('details, dialog')) return;
    part.classList.add('wait');
    waiting.push(part);
    watch.observe(part);
  });
  // Jumped over, at the very end, printed, or reached with the keyboard: simply there
  function catchUp() {
    var end = scrollY + innerHeight > document.documentElement.scrollHeight - 8;
    waiting.slice().forEach(function (part) { if (end || part.getBoundingClientRect().bottom < 0) show(part, 0); });
  }
  addEventListener('scrollend', catchUp);
  var timer = setInterval(function () { if (waiting.length) catchUp(); else clearInterval(timer); }, 1500);
  addEventListener('beforeprint', showAll);
  document.addEventListener('focusin', function (event) {
    waiting.slice().forEach(function (part) { if (part.contains(event.target)) show(part, 0); });
  });
})();
