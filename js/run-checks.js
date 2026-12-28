/*
  Duty Free Limit Check: the "Ask all questions" button. The checking itself is in checks.js.

  The answers are ready at once. They are then shown over a few seconds, with some of the
  questions in turn, so that a visitor can see what is being compared.
*/
(function () {
  'use strict';

  var SHOWN = ['O3', 'W2', 'V1', 'T2', 'A4', 'D5', 'W2'];  // easy to picture, and a mix of answers
  var TIME = 5600;
  var button = document.getElementById('run-checks'), summary = document.getElementById('checks-summary');
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var run = 0;

  function get(id) { return document.getElementById(id); }

  function showQuestion(result) {
    get('q-text').textContent = result.title;
    get('q-want').textContent = Checks.plain(result.expected);
    get('q-got').textContent = Checks.plain(result.got);
    get('q-mark').className = result.pass ? 'same' : 'same different';
    get('q-mark').querySelector('img').src = 'img/result-' + (result.pass ? 'within' : 'over') + '.svg';
    get('q-mark').querySelector('span').textContent = result.pass ? 'Same answer, so it passes' : 'Different answer, so it fails';
    if (!calm) document.querySelector('.quiz').animate([{ opacity: .35, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
  }

  // part: how far through, from 0 to 1. The three sources fill side by side
  function showTracks(results, part) {
    document.querySelectorAll('[data-track]').forEach(function (row) {
      var mine = results.filter(function (result) { return result.source === row.dataset.track; });
      var asked = mine.slice(0, Math.round(mine.length * part)), right = asked.filter(function (result) { return result.pass; }).length;
      row.querySelector('.score').textContent = right + ' of ' + mine.length + ' right';
      row.querySelector('.track span').style.width = 100 * right / mine.length + '%';
      row.classList.toggle('done', part === 1 && right === mine.length);
    });
  }

  function showRow(result) {
    var cell = get('got-' + result.id), mark = document.createElement('strong');
    mark.className = result.pass ? 'pass' : 'fail';
    mark.textContent = result.pass ? '✓ Same' : '✗ Different';
    cell.textContent = '';
    cell.append(mark, result.got);
  }

  function finish(results) {
    var passed = results.filter(function (result) { return result.pass; }), n = Checks.count(passed);
    var time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    showTracks(results, 1);
    results.filter(function (result) { return !result.pass; }).slice(0, 1).forEach(showQuestion);
    summary.textContent = 'The checker got ' + passed.length + ' of ' + results.length + ' right, tested on your device at ' + time + '. That\'s ' +
      n.official + ' from GOV.UK, ' + n['official-service'] + ' from HMRC\'s published code and ' + n.ours + ' of our own.';
    button.disabled = false;
    button.textContent = 'Ask them again';
  }

  function play(results) {
    var mine = run += 1, start = performance.now(), last = -1;
    var shown = SHOWN.map(function (id) { return results.filter(function (result) { return result.id === id; })[0]; }).filter(Boolean);
    function step(now) {
      if (mine !== run) return;
      var part = Math.min(1, (now - start) / TIME), at = Math.min(shown.length - 1, Math.floor(part * shown.length));
      if (at !== last) { last = at; showQuestion(shown[at]); }
      if (part < 1) { showTracks(results, part); requestAnimationFrame(step); } else finish(results);
    }
    requestAnimationFrame(step);
  }

  button.addEventListener('click', function () {
    button.disabled = true;
    button.textContent = 'Asking the questions';
    summary.textContent = '';
    fetch('data/test-cases.json').then(function (response) {
      if (!response.ok) throw new Error('No test data');
      return response.json();
    }).then(function (data) {
      var results = Checks.runAll(data);
      results.forEach(showRow);
      if (calm) finish(results); else play(results);
    }).catch(function () {
      summary.textContent = 'The questions didn\'t load, so nothing was tested. Check your connection and try again.';
      button.disabled = false;
      button.textContent = 'Try again';
    });
  });

  get('run-area').hidden = false;
})();
