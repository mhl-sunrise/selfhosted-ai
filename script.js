/* Self-Hosted AI Field Guide — page behaviour (no dependencies) */
(function () {
  'use strict';

  var el = function (id) { return document.getElementById(id); };

  /* ── 1. Sample-page gallery ── */
  var g = el('gallery');
  function step(dir) {
    if (!g) return;
    var fig = g.querySelector('figure');
    var w = fig ? fig.getBoundingClientRect().width + 20 : 340;
    g.scrollBy({ left: dir * w, behavior: 'smooth' });
  }
  if (g) {
    el('g-prev').addEventListener('click', function () { step(-1); });
    el('g-next').addEventListener('click', function () { step(1); });
    g.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    });
  }

  /* ── 2. Downloads ──
     On an ordinary web server the links are plain <a download> and need no script.
     Inside a Claude artifact, page-started downloads are blocked, so when the
     platform's "downloads" capability is present we hand the file to it instead. */
  var saver = null;
  var status = el('dl-status');
  function say(msg) { if (status) status.textContent = msg; }

  if (window.claude && typeof window.claude.use === 'function') {
    window.claude.use('downloads').then(function (ns) { saver = ns; }).catch(function () {});
  }

  Array.prototype.forEach.call(document.querySelectorAll('a[data-dl]'), function (a) {
    a.addEventListener('click', function (e) {
      if (!saver) return;               /* plain link behaviour */
      e.preventDefault();
      a.setAttribute('aria-busy', 'true');
      say('Preparing ' + a.dataset.dl + ' …');
      fetch(a.getAttribute('href'))
        .then(function (r) { if (!r.ok) throw { code: 'fetch' }; return r.blob(); })
        .then(function (blob) { return saver.save({ filename: a.dataset.dl, data: blob }); })
        .then(function () { say('Saved. Enjoy the read.'); })
        .catch(function (err) {
          var c = err && err.code;
          if (c === 'declined') say('Download cancelled.');
          else if (c === 'rate_limited') say('A download prompt is already open. Finish that one first.');
          else if (c === 'host_unavailable') say('This app cannot save files. Open the page in a browser to download.');
          else if (c === 'fetch') say('The file could not be loaded. Reload the page and try again.');
          else say('Downloads are not available in this view. Open the page in a browser to download.');
        })
        .then(function () { a.removeAttribute('aria-busy'); });
    });
  });
})();
