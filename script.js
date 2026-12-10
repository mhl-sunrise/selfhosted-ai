(function () {
  'use strict';
  var el = function (id) { return document.getElementById(id); };
  var all = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 1. gallery buttons and arrow keys */
  var g = el('gallery');
  function step(dir) {
    var fig = g.querySelector('figure'); if (!fig) return;
    g.scrollBy({ left: dir * (fig.getBoundingClientRect().width + 22), behavior: reduce ? 'auto' : 'smooth' });
  }
  if (g) {
    el('g-prev').addEventListener('click', function () { step(-1); });
    el('g-next').addEventListener('click', function () { step(1); });
    g.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    });
  }

  /* 2. downloads: plain links on a web server, the downloads capability inside the Claude viewer */
  var saver = null, status = el('dl-status');
  if (window.claude && typeof window.claude.use === 'function') {
    window.claude.use('downloads').then(function (ns) { saver = ns; }).catch(function () {});
  }
  var MSG = { declined: 'Download cancelled.', rate_limited: 'Too many downloads at once. Wait a moment and try again.', host_unavailable: 'Downloads are not available in this viewer. Open the page in a browser.' };
  all('a[data-dl]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (!saver) return;
      e.preventDefault();
      a.setAttribute('aria-busy', 'true'); status.textContent = 'Preparing ' + a.dataset.dl + ' …';
      fetch(a.getAttribute('href')).then(function (r) { if (!r.ok) throw { code: 'fetch' }; return r.blob(); })
        .then(function (blob) { return saver.save({ filename: a.dataset.dl, data: blob }); })
        .then(function () { status.textContent = 'Saved ' + a.dataset.dl + '.'; })
        .catch(function (err) { status.textContent = MSG[err && err.code] || 'The download did not start. Try again, or open the page in a browser.'; })
        .then(function () { a.removeAttribute('aria-busy'); });
    });
  });

  /* 3. nav hairline */
  var nav = document.querySelector('.nav');
  function onScroll() { nav.classList.toggle('scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* 4. the eight layers: the row nearest the middle of the screen lights its slab */
  var rows = all('#layers li'), slabs = all('#iso .slab'), cap = el('stack-cap');
  function setLayer(i) {
    rows.forEach(function (r, k) { r.classList.toggle('on', k === i); });
    slabs.forEach(function (s, k) { s.classList.toggle('on', k === i); });
    if (cap && rows[i]) cap.textContent = 'Layer ' + (i + 1) + ' · ' + rows[i].querySelector('h3').textContent;
  }
  setLayer(0);
  rows.forEach(function (r, i) { r.addEventListener('mouseenter', function () { setLayer(i); }); });

  /* 5. hero background: a drifting mesh of nodes, drawn on canvas */
  var cv = el('mesh');
  function startMesh() {
  // ponytail: decorative only, so phones and slow CPUs skip it
  if (window.innerWidth < 900 || (navigator.hardwareConcurrency || 8) < 4) { if (cv) cv.remove(); return; }
  if (cv && cv.getContext) {
    var ctx = cv.getContext('2d'), pts = [], W = 0, H = 0, raf = 0, seen = true, dpr = Math.min(window.devicePixelRatio || 1, 2);
    var size = function () {
      var r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(64, Math.max(22, W * H / 22000))); pts = [];
      for (var i = 0; i < n; i++) pts.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .22, vy: (Math.random() - .5) * .22 });
    };
    var draw = function () {
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i]; p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > W) p.vx *= -1; if (p.y < 0 || p.y > H) p.vy *= -1;
        for (var j = i + 1; j < pts.length; j++) {
          var q = pts[j], dx = p.x - q.x, dy = p.y - q.y, d = Math.sqrt(dx * dx + dy * dy);
          if (d < 150) { ctx.strokeStyle = 'rgba(58,21,18,' + (0.16 * (1 - d / 150)).toFixed(3) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
        }
        ctx.fillStyle = 'rgba(58,21,18,.34)'; ctx.beginPath(); ctx.arc(p.x, p.y, 1.7, 0, 6.283); ctx.fill();
      }
      if (!reduce && seen) raf = setTimeout(function () { requestAnimationFrame(draw); }, 33);
    };
    size(); draw(); cv.classList.add('on');
    window.addEventListener('resize', function () { clearTimeout(raf); size(); draw(); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en) {
      var was = seen; seen = en[0].isIntersecting; if (seen && !was && !reduce) { clearTimeout(raf); draw(); }
    }).observe(cv);
  }
  }

  /* 7. smooth wheel scrolling: the wheel moves a target and every frame closes part of the gap.
     Touch, keyboard, the scrollbar and in-page links stay native, and any of them stops the glide. */
  if (!reduce && window.matchMedia('(pointer: fine)').matches) {
    var sTo = 0, sAt = 0, sRaf = 0, sT = 0;
    var sTick = function (now) {
      sAt += (sTo - sAt) * (1 - Math.exp(-(now - sT) / 130)); sT = now;
      if (Math.abs(sTo - sAt) < .5) { sAt = sTo; sRaf = 0; } else sRaf = requestAnimationFrame(sTick);
      window.scrollTo({ top: sAt, behavior: 'instant' });
    };
    window.addEventListener('wheel', function (e) {
      if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // zoom and sideways scrolling
      e.preventDefault();
      if (!sRaf) { sAt = sTo = window.scrollY; sT = performance.now(); sRaf = requestAnimationFrame(sTick); }
      var step = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
      sTo = Math.max(0, Math.min(document.documentElement.scrollHeight - window.innerHeight, sTo + step));
    }, { passive: false });
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
      window.addEventListener(ev, function () { cancelAnimationFrame(sRaf); sRaf = 0; }, { passive: true });
    });
  }

  /* 6. motion. Everything is readable without it: GSAP only moves things that are already on the page. */
  function later(fn) { (window.requestIdleCallback || function (f) { setTimeout(f, 200); })(fn, { timeout: 1500 }); }
  function load(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  function afterLoad(fn) { if (document.readyState === 'complete') later(fn); else window.addEventListener('load', function () { later(fn); }); }
  afterLoad(function () {
    startMesh();
    if (reduce) return;
    load('js/gsap.min.js').then(function () { return load('js/ScrollTrigger.min.js'); }).then(motion).catch(function () {});
  });
  function motion() {
  var gsap = window.gsap, ST = window.ScrollTrigger;
  if (!gsap || !ST) return;
  gsap.registerPlugin(ST);
  var ease = 'power3.out';

  /* Nothing that is already on screen may move when this late script starts: entrances only run for things still below the fold. */
  function below(n) { return n && n.getBoundingClientRect().top > window.innerHeight; }
  gsap.to('.cv-a', { y: -10, duration: 3.4, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  gsap.to('.cv-b', { y: -14, duration: 4.1, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  gsap.to('.cv-c', { y: -8, duration: 3.7, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  var art = el('hero-art');
  if (art && window.matchMedia('(pointer: fine)').matches) {
    var mx = gsap.quickTo(art, 'x', { duration: .8, ease: ease }), my = gsap.quickTo(art, 'y', { duration: .8, ease: ease });
    document.querySelector('.hero').addEventListener('pointermove', function (e) {
      mx((e.clientX / window.innerWidth - .5) * 26); my((e.clientY / window.innerHeight - .5) * 18);
    });
  }
  gsap.to('.hero-art', { yPercent: -8, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  var track = el('ticker');
  if (track) { track.innerHTML += track.innerHTML; gsap.to(track, { xPercent: -50, duration: 34, ease: 'none', repeat: -1 }); }

  all('.stat b').forEach(function (b) {
    if (!below(b)) return;
    var end = +b.dataset.count, pre = b.dataset.prefix || '', suf = b.dataset.suffix || '', o = { v: 0 };
    gsap.to(o, { v: end, duration: 1.6, ease: 'power2.out', scrollTrigger: { trigger: b, start: 'top 90%', once: true },
      onUpdate: function () { b.textContent = pre + Math.round(o.v).toLocaleString('en-US') + suf; } });
  });

  all('[data-rise]').forEach(function (n) { if (below(n)) gsap.from(n, { y: 40, duration: 1, ease: ease, scrollTrigger: { trigger: n, start: 'top 90%', once: true } }); });
  [['.reasons', 'article'], ['.facts', 'li'], ['.plans', '.plan'], ['.faq', 'details']].forEach(function (p) {
    var box = document.querySelector(p[0]); if (!below(box)) return;
    gsap.from(box.querySelectorAll(p[1]), { y: 46, duration: 1, ease: ease, stagger: .09, scrollTrigger: { trigger: box, start: 'top 86%', once: true } });
  });
  if (below(document.querySelector('.reasons'))) gsap.from('.reasons article', { '--rule': .08, duration: 1.2, ease: 'power2.inOut', stagger: .12, scrollTrigger: { trigger: '.reasons', start: 'top 86%', once: true } });
  gsap.fromTo('#timeline', { '--p': 0 }, { '--p': 1, ease: 'none', scrollTrigger: { trigger: '#timeline', start: 'top 82%', end: 'top 38%', scrub: .6 } });

  /* spread is a CSS variable on purpose: tweening the slabs' own transform left them stuck lifted and killed the .on lift */
  if (below(el('iso'))) gsap.from('#iso', { '--s': 1.5, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '.stack-art', start: 'top 80%', once: true } });
  /* sample pages drift sideways as the page scrolls. Relative steps, so dragging or the arrow buttons still work in between. */
  if (g) {
    var gp = 0; g.classList.add('drift');
    ST.create({ trigger: g, start: 'top bottom', end: 'bottom top', onUpdate: function (s) { g.scrollLeft += (s.progress - gp) * (g.scrollWidth - g.clientWidth); gp = s.progress; } });
  }
  rows.forEach(function (r, i) {
    ST.create({ trigger: r, start: 'top 58%', end: 'bottom 58%', onToggle: function (s) { if (s.isActive) setLayer(i); } });
  });
  ST.refresh();
  }
})();
