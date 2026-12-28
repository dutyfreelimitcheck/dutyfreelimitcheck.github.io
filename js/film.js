/*
  Duty Free Limit Check: the film.

  Without this file the picture is a plain link to the film. With it, the film plays in its own place.
  Nothing of it loads before someone presses play. The 1080 file is for full screen only. The film
  pauses when it's scrolled out of sight, so it never lies over anything.
*/
(function () {
  'use strict';

  var SMALL = 'video/guide.mp4', SHARP = 'video/guide-1080.mp4', LONG = 83;
  var player = document.getElementById('player'), video = player && player.querySelector('video');
  if (!video || !video.canPlayType) return;
  var screen = player.querySelector('.screen'), start = player.querySelector('.film-start');
  var ICONS = {
    play: 'M7 4.500v15l12.500-7.500z',
    pause: 'M8 5v14M16 5v14',
    again: 'M5 12a7.500 7.500 0 1 0 2.300-5.400M5 4v4h4',
    sound: 'M4 9.500v5h3.500l5 4v-13l-5 4zM16 9a4.300 4.300 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11',
    quiet: 'M4 9.500v5h3.500l5 4v-13l-5 4zM16.500 9.500l5 5M21.500 9.500l-5 5',
    words: 'M3 5h18v14H3zM10.500 10.500a2.200 2.200 0 1 0 0 3M17.500 10.500a2.200 2.200 0 1 0 0 3',
    full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    less: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5'
  };
  var parts, captions, wantsWords = true, swapping = null, seen = false, message = '', slow, resting, late;

  function make(tag, className, attributes) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    Object.keys(attributes || {}).forEach(function (name) { node.setAttribute(name, attributes[name]); });
    return node;
  }
  function dress(button, icon, label) {
    if (button.dataset.icon === icon) return;
    button.dataset.icon = icon;
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONS[icon] + '"/></svg>';
    button.setAttribute('aria-label', label);
    button.title = label;
  }
  function isOpen() { return player.classList.contains('open'); }
  function isFull() { return document.fullscreenElement === player; }
  function length() { return video.duration || LONG; }
  function at() { return swapping ? swapping.at : video.currentTime; }
  function isPlaying() { return swapping ? swapping.go : !video.paused; }
  function clock(seconds) { return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0'); }

  /* What it shows */
  function show() {
    var going = isPlaying(), ended = video.ended && !swapping, now = at();
    dress(parts.play, ended ? 'again' : going ? 'pause' : 'play', ended ? 'Play again' : going ? 'Pause' : 'Play');
    dress(parts.sound, video.muted ? 'quiet' : 'sound', video.muted ? 'Turn the sound on' : 'Turn the sound off');
    player.classList.toggle('going', going);
    parts.road.max = length();
    parts.road.value = now;
    parts.road.setAttribute('aria-valuetext', clock(now) + ' of ' + clock(length()));
    parts.steps.style.setProperty('--walked', Math.min(1, now / length()) * 100 + '%');
    parts.now.textContent = clock(now);
  }
  // The words stand under the picture, and over it only in full screen
  function say() {
    var cue = captions.activeCues && captions.activeCues[0];
    parts.words.textContent = message || (wantsWords && cue ? cue.text.replace(/\n/g, ' ') : '');
    parts.words.hidden = !wantsWords && !message;
    parts.captions.setAttribute('aria-pressed', String(wantsWords));
  }
  function tell(words) { message = words; say(); }
  function waiting() {
    clearTimeout(slow);
    slow = setTimeout(function () { tell('Loading the film…'); }, 700);
  }
  function arrived() { clearTimeout(slow); if (message) tell(''); }
  // In full screen the buttons rest while the film plays. Any movement, tap or key brings them back
  function wake() {
    player.classList.add('awake');
    clearTimeout(resting);
    resting = setTimeout(function () { player.classList.remove('awake'); }, 2800);
  }

  /* What it does */
  function play() {
    if (video.error) video.load();
    waiting();
    var promise = video.play();
    if (promise) promise.catch(function (error) { if (error.name === 'NotAllowedError') { arrived(); show(); } });
  }
  function turn() {
    if (swapping) swapping.go = !swapping.go;
    else if (video.paused) play();
    else video.pause();
    show();
    wake();
  }
  function goTo(second) {
    second = Math.max(0, Math.min(length() - .1, second));
    if (swapping) swapping.at = second; else video.currentTime = second;
    show();
    wake();
  }
  // The other file, from the same second. The last picture stays until the new file is there
  function swap(file) {
    if (video.getAttribute('src') === file) return;
    if (!swapping) {
      swapping = { at: video.currentTime, go: !video.paused };
      if (video.videoWidth) {
        parts.still.width = video.videoWidth;
        parts.still.height = video.videoHeight;
        parts.still.getContext('2d').drawImage(video, 0, 0);
        parts.still.hidden = false;
      }
    }
    clearTimeout(late);
    if (file === SHARP) late = setTimeout(function () { if (swapping) swap(SMALL); }, 7000);   // a slow connection
    video.src = file;
    video.preload = 'auto';
    video.load();
  }
  function swapped() {
    if (!swapping) return;
    var go = swapping.go;
    clearTimeout(late);
    swapping = null;
    parts.still.hidden = true;
    if (go) play(); else arrived();
    show();
  }
  function failed() {
    if (swapping && video.getAttribute('src') === SHARP) return swap(SMALL);
    clearTimeout(slow);
    clearTimeout(late);
    swapping = null;
    parts.still.hidden = true;
    tell('The film didn\'t load. Check your connection, then press play.');
    show();
  }
  function wantsSharp() {
    var net = navigator.connection || {};
    return !net.saveData && !/2g|3g/.test(net.effectiveType || '') && Math.max(window.screen.width, window.screen.height) * window.devicePixelRatio > 1300;
  }
  function fullScreen() {
    if (isFull()) document.exitFullscreen();
    else if (player.requestFullscreen) player.requestFullscreen().catch(function () {});
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();   // an iPhone uses its own player
  }

  function build() {
    parts = {};
    function button(name, does) {
      parts[name] = make('button', '', { type: 'button' });
      parts[name].addEventListener('click', does);
      return parts[name];
    }
    var track = make('track', '', { kind: 'captions', srclang: 'en', label: 'English', src: 'video/guide.vtt' });
    video.append(track);
    captions = track.track;
    captions.mode = 'hidden';   // loaded, and shown by this player
    parts.still = make('canvas', '', { 'aria-hidden': 'true' });
    parts.still.hidden = true;
    screen.append(parts.still);
    parts.words = make('p', 'film-says');
    parts.steps = make('div', 'film-steps');
    parts.road = make('input', '', { type: 'range', min: '0', max: LONG, step: 'any', value: '0', 'aria-label': 'Place in the film' });
    parts.steps.append(parts.road);
    var time = make('p', 'film-time', { 'aria-hidden': 'true' }), row = make('div', 'film-buttons'), bar = make('div', 'film-bar');
    parts.now = make('b');
    parts.of = make('span');
    parts.of.textContent = ' of ' + clock(LONG);
    time.append(parts.now, parts.of);
    row.append(button('play', turn), button('sound', function () {
      video.muted = !video.muted;
      if (video.muted) { wantsWords = true; say(); }
      show();
    }), button('captions', function () { wantsWords = !wantsWords; say(); }), time, button('full', fullScreen));
    bar.append(parts.steps, row);
    player.append(parts.words, bar);
    dress(parts.captions, 'words', 'Captions');
    dress(parts.full, 'full', 'Full screen');

    captions.addEventListener('cuechange', say);
    // On an iPhone's own full screen, the phone draws the captions
    video.addEventListener('webkitbeginfullscreen', function () { captions.mode = wantsWords ? 'showing' : 'hidden'; });
    video.addEventListener('webkitendfullscreen', function () { captions.mode = 'hidden'; });
    ['play', 'pause', 'ended', 'timeupdate', 'seeking', 'loadedmetadata'].forEach(function (name) { video.addEventListener(name, show); });
    video.addEventListener('waiting', waiting);
    video.addEventListener('playing', function () { player.classList.add('begun'); arrived(); });
    video.addEventListener('loadedmetadata', function () { if (swapping) video.currentTime = swapping.at; });
    video.addEventListener('seeked', swapped);
    video.addEventListener('error', failed);
    parts.road.addEventListener('input', function () { goTo(Number(parts.road.value)); });
    screen.addEventListener('click', function (event) {
      if (!isOpen() || event.target.closest('a')) return;
      if (isFull() && !player.classList.contains('awake')) wake(); else turn();   // the first tap only brings the buttons back
    });
    ['pointermove', 'focusin'].forEach(function (name) { player.addEventListener(name, wake); });
    player.addEventListener('keydown', function (event) {
      if (!isOpen() || event.ctrlKey || event.metaKey || event.altKey) return;
      wake();
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') goTo(at() + (event.key === 'ArrowLeft' ? -5 : 5));
      else if (event.key === ' ' && event.target.tagName !== 'BUTTON') turn();
      else if (event.key === 'Escape' && !isFull()) close();
      else return;
      event.preventDefault();
    });
    document.addEventListener('fullscreenchange', function () {
      dress(parts.full, isFull() ? 'less' : 'full', isFull() ? 'Leave full screen' : 'Full screen');
      wake();
      if (!isOpen()) return;
      if (!isFull()) swap(SMALL); else if (wantsSharp()) swap(SHARP);
    });
    if (window.IntersectionObserver) new IntersectionObserver(function (all) {
      var share = all[all.length - 1].intersectionRatio;
      if (share > .5) seen = true;
      else if (share < .25 && seen && !isFull() && isPlaying()) turn();
    }, { threshold: [0, .24, .26, .51] }).observe(screen);
  }

  function open() {
    if (!parts) build();
    seen = false;
    player.classList.add('open');
    start.setAttribute('tabindex', '-1');
    start.setAttribute('aria-hidden', 'true');
    video.removeAttribute('aria-hidden');
    play();
    show();
    say();
    parts.play.focus({ preventScroll: true });
    // Move only as far as it takes to see the whole player
    var box = player.getBoundingClientRect(), move = box.bottom + 12 - window.innerHeight;
    if (box.top - 12 < move || box.top < 0) move = box.top - 12;
    if (move > 0 || box.top < 0) window.scrollBy(0, move);
    wake();
  }
  // Esc puts the picture back
  function close() {
    video.pause();
    arrived();
    player.classList.remove('open', 'begun');
    start.removeAttribute('tabindex');
    start.removeAttribute('aria-hidden');
    video.setAttribute('aria-hidden', 'true');
    start.focus({ preventScroll: true });
  }

  start.addEventListener('click', function (event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!isOpen()) open();
  });
})();
