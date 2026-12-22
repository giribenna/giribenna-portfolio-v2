/* Girish Benna — portfolio behaviour.
   Three small jobs: theme toggle, sticky nav state, scroll-spy. */
(function () {
  'use strict';

  /* ---------- theme ---------- */
  var btn = document.getElementById('themer');
  if (btn) {
    btn.addEventListener('click', function () {
      var root = document.documentElement;
      var current = root.dataset.theme;
      if (!current) {
        current = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      }
      var next = current === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      try { localStorage.setItem('theme', next); } catch (e) {}
      btn.setAttribute('aria-label', 'Switch to ' + (next === 'dark' ? 'light' : 'dark') + ' theme');
    });
  }

  /* ---------- copy email ---------- */
  var copy = document.getElementById('copymail');
  if (copy && navigator.clipboard) {
    copy.addEventListener('click', function () {
      navigator.clipboard.writeText(copy.dataset.mail).then(function () {
        var original = copy.textContent;
        copy.textContent = 'Copied';
        setTimeout(function () { copy.textContent = original; }, 1600);
      }, function () {});
    });
  }

  /* ---------- mobile menu ---------- */
  var burger = document.getElementById('burger');
  var panel = document.getElementById('navpanel');
  if (burger && panel) {
    var setOpen = function (open) {
      panel.dataset.open = String(open);
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    burger.addEventListener('click', function () {
      setOpen(panel.dataset.open !== 'true');
    });
    panel.addEventListener('click', function (e) {
      if (e.target.closest('a')) setOpen(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && panel.dataset.open === 'true') { setOpen(false); burger.focus(); }
    });
    addEventListener('resize', function () {
      if (innerWidth >= 896 && panel.dataset.open === 'true') setOpen(false);
    }, { passive: true });
  }

  /* ---------- sticky nav shadow ---------- */
  var nav = document.getElementById('nav');
  if (nav) {
    var sentinel = document.createElement('div');
    sentinel.setAttribute('aria-hidden', 'true');
    nav.parentNode.insertBefore(sentinel, nav);
    new IntersectionObserver(function (entries) {
      nav.dataset.stuck = String(!entries[0].isIntersecting);
    }, { rootMargin: '0px' }).observe(sentinel);
  }

  /* ---------- scroll-spy ---------- */
  function spy(linkSelector, sectionSelector) {
    var links = Array.prototype.slice.call(document.querySelectorAll(linkSelector));
    if (!links.length) return;
    var map = {};
    links.forEach(function (a) {
      var id = (a.getAttribute('href') || '').split('#')[1];
      if (id) map[id] = a;
    });
    var sections = Array.prototype.slice.call(document.querySelectorAll(sectionSelector))
      .filter(function (s) { return map[s.id]; });
    if (!sections.length) return;

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.removeAttribute('aria-current'); });
        map[e.target.id].setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-20% 0px -70% 0px', threshold: 0 });

    sections.forEach(function (s) { io.observe(s); });
  }

  spy('.toc a', '.cs-sec');

  /* Top nav: highlight the section currently crossing the upper third.
     IntersectionObserver alone mis-fires at page top, so read positions. */
  (function navSpy() {
    var links = Array.prototype.slice.call(document.querySelectorAll('.nav__links a'));
    var map = {};
    links.forEach(function (a) {
      var id = (a.getAttribute('href') || '').split('#')[1];
      if (id && document.getElementById(id)) map[id] = a;
    });
    var ids = Object.keys(map);
    if (!ids.length) return;

    var ticking = false;
    function update() {
      ticking = false;
      var line = window.scrollY + window.innerHeight * 0.3;
      var active = null;
      ids.forEach(function (id) {
        var top = document.getElementById(id).getBoundingClientRect().top + window.scrollY;
        if (top <= line) active = id;
      });
      links.forEach(function (a) { a.removeAttribute('aria-current'); });
      if (active) map[active].setAttribute('aria-current', 'true');
    }
    addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    addEventListener('resize', update, { passive: true });
    update();
  })();
})();
