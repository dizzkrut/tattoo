// Сайт Татьяны (tattyana_ink).
// 1) Функции render* превращают данные из content.json в HTML.
//    Их вызывает build.js (Node) и вписывает результат прямо в index.html.
// 2) Код в конце файла работает в браузере: фильтр работ, просмотр фото,
//    «эскиз ↔ кожа», выбор свободного эскиза, сбор заявки в директ.

var C = null; // данные из content.json

function setData(d) { C = d; }

// Безопасно вставить текст в HTML
function esc(s) {
  return String(s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
  });
}

// ---------- Иконки (только SVG: эмодзи на iPhone выглядят иначе) ----------

// Цветы для сургучных печатей — как на обложках её «Актуального»
var SEAL_ICONS = {
  flower: '<circle cx="24" cy="24" r="4"/><path d="M24 20c-3-6-1-11 0-12 1 1 3 6 0 12zM28 23c5-4 10-3 11-2-1 1-5 4-11 2zM26 28c4 5 3 10 2 11-1-1-4-5-2-11zM22 28c-2 6-6 9-7 9 0-1 1-6 7-9zM20 23c-6 0-10-3-10-4 1-1 6-2 10 4z"/>',
  rose: '<path d="M24 14c-6 0-10 4-10 9s4 9 10 9 10-4 10-9-4-9-10-9z"/><path d="M24 18c-3 0-5 2-5 5s2 4 5 4 4-2 4-4-2-3-4-3-2 1-2 2"/><path d="M24 32v9M24 37c-3-1-5-3-6-5M24 39c3-1 5-3 6-5"/>',
  branch: '<path d="M24 42V8"/><path d="M24 14c-4-1-6-4-6-6 3 0 6 2 6 6zM24 14c4-1 6-4 6-6-3 0-6 2-6 6zM24 23c-5-1-8-4-8-7 4 0 8 3 8 7zM24 23c5-1 8-4 8-7-4 0-8 3-8 7zM24 32c-5-1-8-4-8-7 4 0 8 3 8 7zM24 32c5-1 8-4 8-7-4 0-8 3-8 7z"/>',
  bloom: '<path d="M24 30c-6 0-9-6-8-14 3 2 5 5 8 5s5-3 8-5c1 8-2 14-8 14z"/><path d="M24 21c-2-3-2-7 0-10 2 3 2 7 0 10z"/><path d="M24 30v12M24 38c-4 0-7-3-7-5 3 0 6 2 7 5z"/>'
};

function sealIcon(name) {
  return '<svg viewBox="0 0 48 48" aria-hidden="true">' + (SEAL_ICONS[name] || SEAL_ICONS.flower) + '</svg>';
}

// Четырёхлучевая звёздочка — она есть в её работах (рыбка, ветки, лента)
var STAR = '<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0l1.4 9.2L24 12l-10.6 2.8L12 24l-1.4-9.2L0 12l10.6-2.8z"/></svg>';

// ---------- Разделы страницы ----------

function renderChips() {
  return C.hero.chips.map(function (t) { return '<li>' + STAR + esc(t) + '</li>'; }).join('');
}

function renderSeals() {
  return C.seals.map(function (s) {
    return '<li><a class="seal-link" href="' + esc(s.href) + '">' +
      '<span class="seal">' + sealIcon(s.icon) + '</span>' +
      '<span class="seal-label">' + esc(s.label) + '</span></a></li>';
  }).join('');
}

function renderFilters() {
  return C.filters.map(function (f, i) {
    var count = f[0] === 'all' ? C.works.length : C.works.filter(function (w) { return w.tags.indexOf(f[0]) >= 0; }).length;
    return '<li><button type="button" class="filter' + (i === 0 ? ' is-on' : '') + '" data-f="' + f[0] + '" aria-pressed="' + (i === 0) + '">' +
      esc(f[1]) + ' <sup>' + count + '</sup></button></li>';
  }).join('');
}

function renderWorks() {
  return C.works.map(function (w, i) {
    var hidden = i >= C.worksShown ? ' is-more' : '';
    return '<li class="work' + hidden + '" data-tags="' + w.tags.join(' ') + '">' +
      '<button type="button" class="work-btn" data-i="' + i + '" aria-label="Открыть фото: ' + esc(w.name) + '">' +
      '<img src="img/w/s/' + w.img + '.webp" alt="Тату «' + esc(w.name) + '»" loading="lazy" width="440" height="550">' +
      '<span class="work-cap"><span class="work-name">' + esc(w.name) + '</span>' +
      (w.note ? '<span class="work-note">' + esc(w.note) + '</span>' : '') + '</span>' +
      '</button></li>';
  }).join('');
}

function renderPairs() {
  return C.pairs.map(function (p, i) {
    return '<article class="pair">' +
      '<div class="pair-stage" data-pair="' + i + '">' +
      '<img class="pair-sketch" src="img/' + p.sketch + '.webp" alt="Эскиз «' + esc(p.name) + '»" loading="lazy" width="440" height="550">' +
      '<img class="pair-skin" src="img/' + p.skin + '.webp" alt="Тату «' + esc(p.name) + '» на коже" loading="lazy" width="440" height="550">' +
      '<span class="pair-tag pair-tag-sketch">эскиз</span><span class="pair-tag pair-tag-skin">на коже</span>' +
      '</div>' +
      '<div class="pair-text"><h3>' + esc(p.name) + '</h3><p>' + esc(p.text) + '</p>' +
      '<div class="switch" role="group" aria-label="Что показать">' +
      '<button type="button" class="is-on" data-show="sketch" aria-pressed="true">эскиз</button>' +
      '<button type="button" data-show="skin" aria-pressed="false">на коже</button></div></div>' +
      '</article>';
  }).join('');
}

function renderWannado() {
  var st = C.wannado.statuses;
  return C.wannado.items.map(function (d, i) {
    var can = d.status !== 'booked';
    return '<li class="card is-' + d.status + '">' +
      '<button type="button" class="card-pic" data-w="' + i + '" aria-label="Открыть эскиз: ' + esc(d.name) + '">' +
      // pos — какую часть картинки показать в карточке (по умолчанию центр)
      '<img src="img/st/' + d.img + '.webp" alt="Эскиз «' + esc(d.name) + '»" loading="lazy"' +
      (d.pos ? ' style="object-position:' + esc(d.pos) + '"' : '') + '></button>' +
      '<div class="card-body">' +
      '<p class="card-status">' + esc(st[d.status]) + (d.note ? ' · ' + esc(d.note) : '') + '</p>' +
      '<h3>' + esc(d.name) + '</h3>' +
      (can ? '<button type="button" class="btn btn-small want" data-want="' + esc(d.name) + '">хочу этот</button>'
           : '<span class="card-off">уже ждёт своего человека</span>') +
      '</div></li>';
  }).join('');
}

function renderMeText() {
  return C.me.text.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');
}

function renderFacts() {
  return C.me.facts.map(function (f) { return '<div><dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd></div>'; }).join('');
}

function renderSteps() {
  return C.steps.map(function (s, i) {
    return '<li><span class="step-n">' + (i + 1) + '</span><h3>' + esc(s[0]) + '</h3><p>' + esc(s[1]) + '</p></li>';
  }).join('');
}

function renderPrices() {
  return C.prices.map(function (p) {
    return '<li><span>' + esc(p[0]) + '</span><i aria-hidden="true"></i><b>' + esc(p[1]) + '</b></li>';
  }).join('');
}

function renderReviews() {
  return C.reviews.map(function (r) {
    return '<li><blockquote>«' + esc(r[0]) + '»</blockquote><span>' + esc(r[1]) + '</span></li>';
  }).join('');
}

function renderFaq() {
  return C.faq.map(function (q) {
    return '<details><summary>' + esc(q[0]) + '<i aria-hidden="true"></i></summary><p>' + esc(q[1]) + '</p></details>';
  }).join('');
}

function chipGroup(name, list) {
  return list.map(function (t) {
    return '<label class="pick"><input type="radio" name="' + name + '" value="' + esc(t) + '"><span>' + esc(t) + '</span></label>';
  }).join('');
}

// Все списки для build.js: ключ = метка <!--@ключ--> в index.html
function listsHtml() {
  return {
    chips: renderChips(),
    seals: renderSeals(),
    filters: renderFilters(),
    works: renderWorks(),
    pairs: renderPairs(),
    wannado: renderWannado(),
    meText: renderMeText(),
    facts: renderFacts(),
    steps: renderSteps(),
    prices: renderPrices(),
    reviews: renderReviews(),
    faq: renderFaq(),
    places: chipGroup('place', C.form.places),
    sizes: chipGroup('size', C.form.sizes)
  };
}

// Для Node (build.js)
if (typeof module !== 'undefined') {
  module.exports = { setData: setData, esc: esc, listsHtml: listsHtml };
}

// ---------- Браузер ----------

if (typeof document !== 'undefined') {
  var $ = function (s, root) { return (root || document).querySelector(s); };
  var $$ = function (s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); };

  // Данные нужны для просмотра фото и текста заявки
  fetch('content.json', { cache: 'no-cache' })
    .then(function (r) { return r.json(); })
    .then(function (d) { C = d; init(); });

  function init() {
    initHeader();
    initReveal();
    initWorks();
    initPairs();
    initWannado();
    initForm();
    initViewer();
  }

  // --- Шапка: тень при прокрутке и мобильное меню ---
  function initHeader() {
    var head = $('.top');
    var onScroll = function () { head.classList.toggle('is-scrolled', window.scrollY > 10); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    var burger = $('.burger');
    burger.addEventListener('click', function () {
      var open = document.body.classList.toggle('menu-open');
      burger.setAttribute('aria-expanded', open);
    });
    $$('.menu a').forEach(function (a) {
      a.addEventListener('click', function () {
        document.body.classList.remove('menu-open');
        burger.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // --- Плавное появление блоков при прокрутке ---
  function initReveal() {
    var items = $$('.reveal');
    if (!('IntersectionObserver' in window)) { items.forEach(function (el) { el.classList.add('is-in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (el) { io.observe(el); });
  }

  // --- Работы: фильтр и «показать ещё» ---
  var currentFilter = 'all';
  var showAll = false;

  function visibleWorks() {
    return $$('.work').filter(function (li) { return !li.hidden; });
  }

  function applyFilter() {
    var shown = 0;
    $$('.work').forEach(function (li) {
      var match = currentFilter === 'all' || li.dataset.tags.split(' ').indexOf(currentFilter) >= 0;
      var fits = showAll || currentFilter !== 'all' || shown < C.worksShown;
      li.hidden = !(match && fits);
      if (match && fits) shown++;
    });
    // «Показать ещё» нужна только в режиме «все», пока не раскрыли
    $('.more-btn').hidden = showAll || currentFilter !== 'all';
  }

  function initWorks() {
    $$('.work').forEach(function (li) { li.classList.remove('is-more'); });
    applyFilter();
    $$('.filter').forEach(function (b) {
      b.addEventListener('click', function () {
        currentFilter = b.dataset.f;
        $$('.filter').forEach(function (x) {
          var on = x === b;
          x.classList.toggle('is-on', on);
          x.setAttribute('aria-pressed', on);
        });
        applyFilter();
      });
    });
    $('.more-btn').addEventListener('click', function () { showAll = true; applyFilter(); });
    $$('.work-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        var list = visibleWorks().map(function (li) { return +$('.work-btn', li).dataset.i; });
        var photos = list.map(function (i) {
          var w = C.works[i];
          return { src: 'img/w/' + w.img + '.webp', cap: w.name };
        });
        openViewer(photos, list.indexOf(+b.dataset.i));
      });
    });
  }

  // --- Эскиз ↔ на коже ---
  function initPairs() {
    $$('.pair').forEach(function (pair) {
      var stage = $('.pair-stage', pair);
      var btns = $$('.switch button', pair);
      function show(which) {
        stage.classList.toggle('show-skin', which === 'skin');
        btns.forEach(function (b) {
          var on = b.dataset.show === which;
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-pressed', on);
        });
      }
      btns.forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.show); }); });
      stage.addEventListener('click', function () { show(stage.classList.contains('show-skin') ? 'sketch' : 'skin'); });
    });
  }

  // --- Wannado: просмотр и «хочу этот» ---
  function initWannado() {
    $$('.card-pic').forEach(function (b) {
      b.addEventListener('click', function () {
        var photos = C.wannado.items.map(function (d) { return { src: 'img/st/' + d.img + '.webp', cap: d.name }; });
        openViewer(photos, +b.dataset.w);
      });
    });
    $$('.want').forEach(function (b) {
      b.addEventListener('click', function () { chooseSketch(b.dataset.want); });
    });
  }

  function chooseSketch(name) {
    var idea = $('#f-idea');
    idea.value = 'Свободный эскиз «' + name + '»';
    $('#book').scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(function () { idea.focus({ preventScroll: true }); }, 600);
    updatePreview();
  }

  // --- Заявка: собираем текст, копируем, открываем директ ---
  function collect() {
    var f = $('#book-form');
    var idea = f.idea.value.trim();
    var place = (f.querySelector('input[name=place]:checked') || {}).value;
    var size = (f.querySelector('input[name=size]:checked') || {}).value;
    var name = f.name.value.trim();
    var lines = [C.form.hello];
    if (idea) lines.push('Идея: ' + idea);
    if (place) lines.push('Место: ' + place);
    if (size) lines.push('Размер: ' + size);
    if (f.ref.checked) lines.push('Есть референсы — пришлю фото.');
    if (name) lines.push('Меня зовут ' + name + '.');
    return lines.join('\n');
  }

  function updatePreview() { $('#preview').textContent = collect(); }

  function initForm() {
    var f = $('#book-form');
    f.addEventListener('input', updatePreview);
    f.addEventListener('change', updatePreview);
    updatePreview();
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = collect();
      copyText(text).then(function () { toast(C.form.toast); });
      // Директ открываем сразу, в том же клике — иначе браузер заблокирует окно
      window.open(C.contacts.direct, '_blank', 'noopener');
    });
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () { fallbackCopy(text); });
    }
    fallbackCopy(text);
    return Promise.resolve();
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) { /* ничего */ }
    document.body.removeChild(ta);
  }

  var toastTimer = null;
  function toast(msg) {
    var t = $('.toast');
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-on'); }, 4200);
  }

  // --- Просмотр фото во весь экран: стрелки, клавиши, свайп ---
  var viewer = { list: [], i: 0 };

  function initViewer() {
    var v = $('.viewer');
    $('.viewer-close').addEventListener('click', closeViewer);
    $('.viewer-prev').addEventListener('click', function () { step(-1); });
    $('.viewer-next').addEventListener('click', function () { step(1); });
    v.addEventListener('click', function (e) { if (e.target === v) closeViewer(); });
    document.addEventListener('keydown', function (e) {
      if (!v.classList.contains('is-on')) return;
      if (e.key === 'Escape') closeViewer();
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    });
    var x0 = null;
    v.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    v.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
      x0 = null;
    });
  }

  function openViewer(list, i) {
    viewer.list = list;
    viewer.i = Math.max(0, i);
    show();
    $('.viewer').classList.add('is-on');
    document.body.classList.add('no-scroll');
    $('.viewer-close').focus();
  }

  function closeViewer() {
    $('.viewer').classList.remove('is-on');
    document.body.classList.remove('no-scroll');
  }

  function step(d) {
    var n = viewer.list.length;
    viewer.i = (viewer.i + d + n) % n;
    show();
  }

  function show() {
    var p = viewer.list[viewer.i];
    var img = $('.viewer img');
    img.src = p.src;
    img.alt = p.cap;
    $('.viewer-cap').textContent = p.cap;
    $('.viewer-count').textContent = (viewer.i + 1) + ' / ' + viewer.list.length;
  }
}
