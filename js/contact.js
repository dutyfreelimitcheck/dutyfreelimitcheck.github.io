/*
  Duty Free Limit Check: the "Contact MSKWEB" pop-up.

  GitHub Pages can't send email, so messages go through this site's own form at Formspree. Its
  address is in data-endpoint on the form in how-it-works.html. To use another service, change
  that address, the connect-src part of the page's Content-Security-Policy, and the privacy text.
*/
(function () {
  'use strict';

  var dialog = document.getElementById('contact-form');
  var open = document.getElementById('open-contact');
  var form = dialog.querySelector('form');

  var status = document.getElementById('contact-status');
  var send = form.querySelector('[type=submit]');
  var toPrivacy = false;

  function show() { if (!dialog.open) dialog.showModal(); }
  function fromAddress() { if (location.hash === '#contact') show(); }

  function clearErrors() {
    form.querySelectorAll('.error').forEach(function (node) { node.remove(); });
    form.querySelectorAll('[aria-invalid]').forEach(function (field) {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    });
  }

  function check() {
    clearErrors();
    var wrong = [].filter.call(form.elements, function (field) { return field.dataset.error && !field.checkValidity(); });
    wrong.forEach(function (field) {
      var error = document.createElement('p');
      error.className = 'error';
      error.id = field.id + '-error';
      error.textContent = field.dataset.error;
      field.after(error);
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', error.id);
    });
    if (wrong.length) wrong[0].focus();
    return !wrong.length;
  }

  open.addEventListener('click', show);
  window.addEventListener('hashchange', fromAddress);
  dialog.querySelector('.x').addEventListener('click', function () { dialog.close(); });
  dialog.addEventListener('click', function (event) { if (event.target === dialog) dialog.close(); });
  // The privacy link sits under the pop-up, so close it first. What was typed is kept
  document.getElementById('contact-privacy').addEventListener('click', function (event) {
    event.preventDefault();
    toPrivacy = true;
    dialog.close();
  });
  dialog.addEventListener('close', function () {
    if (toPrivacy) {
      toPrivacy = false;
      var heading = document.getElementById('privacy');
      history.pushState(null, '', '#privacy');
      heading.focus({ preventScroll: true });
      heading.scrollIntoView();
      return;
    }
    if (location.hash === '#contact') history.replaceState(null, '', location.pathname + '#who');
    open.focus();
  });

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    status.textContent = '';
    if (!check()) return;
    send.disabled = true;
    status.textContent = 'Sending your message.';
    fetch(form.dataset.endpoint, {
      method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' },
      credentials: 'omit'  // never accept or send cookies
    }).then(function (response) {
      if (!response.ok) throw new Error('Not sent');
      form.reset();
      status.textContent = 'Message sent. MSKWEB will reply to the email address you gave.';
    }).catch(function () {
      status.textContent = 'Your message wasn\'t sent. Check your connection and try again. What you wrote is still here.';
    }).then(function () { send.disabled = false; });
  });

  open.hidden = false;
  fromAddress();
})();
