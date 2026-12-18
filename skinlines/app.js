// Сайт Нургуль (tattoo.skinlines.art).
// 1) Функции render* превращают данные из content.json в HTML.
//    Их вызывает build.js (Node) и вписывает результат прямо в index.html.
// 2) Код в конце файла работает в браузере: тонкая линия через всю страницу,
//    фильтр работ, просмотр фото, примерка надписи, сбор заявки в WhatsApp.

var C = null; // данные из content.json

function setData(d) { C = d; }

// Безопасно вставить текст в HTML.
// Заодно ставим неразрывные пробелы в ценах, чтобы «15 000 ₸» не рвалось на две строки.
function esc(s) {
  return String(s)
    .replace(/(\d) (?=\d{3}\b)/g, '$1\u00a0')
    .replace(/ ₸/g, '\u00a0₸')
    .replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
}

// Четырёхлучевая звёздочка — такие стоят у неё вокруг бабочек и фей
var SPARK = '<svg class="spark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0z"/></svg>';

// ---------- Разделы страницы ----------

function renderSteps() {
  return C.first.steps.map(function (s, i) {
    return '<li class="step reveal"><span class="step-n">0' + (i + 1) + '</span>' +
      '<h3>' + esc(s[0]) + '</h3><p>' + esc(s[1]) + '</p></li>';
  }).join('');
}

function renderFilters() {
  return C.filters.map(function (f, i) {
    var n = f[0] === 'all' ? C.works.length : C.works.filter(function (w) { return w.tags.indexOf(f[0]) >= 0; }).length;
    return '<li><button type="button" class="chip' + (i === 0 ? ' is-on' : '') + '" data-f="' + f[0] + '" aria-pressed="' + (i === 0) + '">' +
      esc(f[1]) + '<sup>' + n + '</sup></button></li>';
  }).join('');
}

function renderWorks() {
  return C.works.map(function (w, i) {
    return '<li class="work' + (i >= C.worksShown ? ' is-more' : '') + '" data-tags="' + w.tags.join(' ') + '">' +
      '<button type="button" class="work-btn" data-i="' + i + '" aria-label="Открыть фото: ' + esc(w.name) + '">' +
      '<img src="img/w/s/' + w.img + '.webp" alt="Тату «' + esc(w.name) + '», ' + esc(w.place) + '" loading="lazy" width="440" height="550">' +
      '<span class="work-cap"><span class="work-name">' + esc(w.name) + '</span><span class="work-place">' + esc(w.place) + '</span></span>' +
      '</button></li>';
  }).join('');
}

function renderFonts() {
  return C.tryon.fonts.map(function (f, i) {
    return '<li><button type="button" class="chip font-chip' + (i === 0 ? ' is-on' : '') + '" data-font="' + esc(f[0]) + '" aria-pressed="' + (i === 0) + '">' +
      '<span style="font-family:\'' + esc(f[0]) + '\'">Аа</span> ' + esc(f[1]) + '</button></li>';
  }).join('');
}

function renderFactors() {
  return C.prices.factors.map(function (t) { return '<li>' + SPARK + esc(t) + '</li>'; }).join('');
}

function renderPierceList() {
  return C.piercing.list.map(function (p) {
    return '<li><span>' + esc(p[0]) + '</span><i aria-hidden="true"></i><b>' + esc(p[1]) + '</b></li>';
  }).join('');
}

function renderPiercePhotos() {
  return C.piercing.photos.map(function (p) {
    return '<figure class="pierce-pic reveal"><img src="img/w/s/' + p[0] + '.webp" alt="Пирсинг: ' + esc(p[1]) + '" loading="lazy" width="440" height="550">' +
      '<figcaption>' + esc(p[1]) + '</figcaption></figure>';
  }).join('');
}

function renderModelRules() {
  return C.models.rules.map(function (t) { return '<li>' + SPARK + esc(t) + '</li>'; }).join('');
}

function renderModelSend() {
  return C.models.send.map(function (t, i) { return '<li><span>0' + (i + 1) + '</span>' + esc(t) + '</li>'; }).join('');
}

function renderReviews() {
  return C.reviews.list.map(function (t) {
    return '<li class="review reveal"><blockquote>' + esc(t) + '</blockquote></li>';
  }).join('');
}

function renderCare() {
  return C.care.steps.map(function (s, i) {
    return '<li class="care-step reveal' + (i === 2 ? ' is-no' : '') + '"><h3><span>0' + (i + 1) + '</span>' + esc(s[0]) + '</h3><ul>' +
      s[1].map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></li>';
  }).join('');
}

function renderAboutText() {
  return C.about.text.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('');
}

function renderFacts() {
  return C.about.facts.map(function (f) { return '<li><b>' + esc(f[0]) + '</b><span>' + esc(f[1]) + '</span></li>'; }).join('');
}

function renderFaq() {
  return C.faq.map(function (q) {
    return '<details class="qa"><summary>' + esc(q[0]) + '<span aria-hidden="true"></span></summary><p>' + esc(q[1]) + '</p></details>';
  }).join('');
}

function chips(name, list, valueIndex) {
  return list.map(function (it, i) {
    var val = Array.isArray(it) ? it[valueIndex] : it;
    var label = Array.isArray(it) ? it[1] : it;
    return '<label class="pick"><input type="radio" name="' + name + '" value="' + esc(val) + '"' + (name === 'type' && i === 0 ? ' checked' : '') + '>' +
      '<span>' + esc(label) + '</span></label>';
  }).join('');
}

function renderTypes() { return chips('type', C.book.types, 0); }
function renderPlaces() { return chips('place', C.book.places); }
function renderSizes() { return chips('size', C.book.sizes); }

// Календарь января 2027: 1 января — пятница
function renderCalendar() {
  var html = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(function (d) { return '<span class="cal-dow">' + d + '</span>'; }).join('');
  for (var e = 0; e < 4; e++) html += '<span></span>';
  for (var d = 1; d <= 31; d++) {
    var busy = C.book.busy.indexOf(d) >= 0;
    html += '<button type="button" class="cal-day' + (busy ? ' is-busy' : '') + '" data-day="' + d + '"' +
      (busy ? ' disabled aria-label="' + d + ' января — занято"' : ' aria-label="' + d + ' января"') + '>' + d + '</button>';
  }
  return html;
}

function listsHtml() {
  return {
    steps: renderSteps(), filters: renderFilters(), works: renderWorks(), fonts: renderFonts(),
    factors: renderFactors(), pierceList: renderPierceList(), piercePhotos: renderPiercePhotos(),
    modelRules: renderModelRules(), modelSend: renderModelSend(), reviews: renderReviews(),
    care: renderCare(), aboutText: renderAboutText(), facts: renderFacts(), faq: renderFaq(),
    types: renderTypes(), places: renderPlaces(), sizes: renderSizes(), calendar: renderCalendar()
  };
}

if (typeof module !== 'undefined') {
  module.exports = { setData: setData, esc: esc, listsHtml: listsHtml };
}

// =====================================================================
// Дальше — только браузер
// =====================================================================
if (typeof window !== 'undefined') {
  document.addEventListener('DOMContentLoaded', function () {
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var data = window.SITE; // works и контакты, их вписывает build.js

    // На телефоне мессенджеры открываются приложением, и новая вкладка осталась бы пустой.
    // Поэтому там открываем ссылки в этой же вкладке: сайт остаётся на месте.
    var isPhone = window.matchMedia('(pointer: coarse)').matches;
    if (isPhone) $$('a[target=_blank]').forEach(function (a) { a.removeAttribute('target'); });

    // ---------- 1. Одна тонкая линия через всю страницу ----------
    // Линия петляет от блока к блоку и «прорисовывается» по мере прокрутки,
    // как игла по коже. Красная точка на конце — сама игла.
    var svg = $('#thread');
    var path = $('#thread-path');
    var needle = $('#thread-dot');
    var total = 0;

    function buildThread() {
      var doc = document.documentElement;
      var w = doc.clientWidth;
      // сначала убираем старую высоту линии, иначе она сама растягивает страницу
      svg.style.height = '0px';
      var h = document.body.scrollHeight;
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      svg.style.height = h + 'px';
      // Линия идёт по полю страницы (слева или справа от текста),
      // а на другую сторону переходит плавной дугой в промежутке между блоками,
      // чтобы не перечёркивать текст.
      var content = Math.min(1180, w - 40);
      var gutter = (w - content) / 2;
      function sideX(s) { return s === 'l' ? gutter / 2 : w - gutter / 2; }

      // Начало — подпись «листай» внизу первого экрана
      var cue = $('.hero-note');
      var cur = cue && cue.offsetParent
        ? [w / 2, cue.getBoundingClientRect().bottom + window.scrollY]
        : [w / 2, $('#top').offsetHeight - 10];
      var d = 'M' + cur[0] + ' ' + cur[1];
      function curveTo(x, y) {
        var dy = (y - cur[1]) * 0.5;
        d += ' C' + cur[0] + ' ' + (cur[1] + dy) + ',' + x + ' ' + (y - dy) + ',' + x + ' ' + y;
        cur = [x, y];
      }
      $$('[data-thread]').forEach(function (el) {
        var top = el.getBoundingClientRect().top + window.scrollY;
        var bottom = top + el.offsetHeight;
        var x = sideX(el.getAttribute('data-thread'));
        var pad = Math.min(60, el.offsetHeight * 0.1);
        curveTo(x, top + pad);
        d += ' L' + x + ' ' + (bottom - pad);
        cur = [x, bottom - pad];
      });
      curveTo(w / 2, h - 40);
      path.setAttribute('d', d);
      total = path.getTotalLength();
      path.style.strokeDasharray = total;
      drawThread();
    }

    function drawThread() {
      if (!total) return;
      var doc = document.documentElement;
      var max = document.body.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, (window.scrollY + window.innerHeight * 0.6) / (max + window.innerHeight * 0.6)) : 1;
      var len = reduce ? total : total * p;
      path.style.strokeDashoffset = total - len;
      var pt = path.getPointAtLength(len);
      needle.setAttribute('cx', pt.x);
      needle.setAttribute('cy', pt.y);
    }

    if (svg && path) {
      var raf = 0;
      window.addEventListener('scroll', function () {
        if (raf) return;
        raf = requestAnimationFrame(function () { raf = 0; drawThread(); });
      }, { passive: true });
      var rt;
      window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(buildThread, 150); });
      window.addEventListener('load', buildThread);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(buildThread);
      // открыли/закрыли вопрос — высота страницы поменялась
      $$('details').forEach(function (d) { d.addEventListener('toggle', buildThread); });
      buildThread();
    }

    // ---------- 2. Появление блоков ----------
    if ('IntersectionObserver' in window && !reduce) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
      }, { rootMargin: '0px 0px -8% 0px' });
      $$('.reveal').forEach(function (el) { io.observe(el); });
    } else {
      $$('.reveal').forEach(function (el) { el.classList.add('is-in'); });
    }

    // ---------- 3. Фильтр работ и «показать все» ----------
    var grid = $('#works-grid');
    var more = $('#works-more');
    var filter = 'all';
    var expanded = false;

    function applyWorks() {
      var shown = 0;
      $$('.work', grid).forEach(function (li) {
        var ok = filter === 'all' || li.getAttribute('data-tags').split(' ').indexOf(filter) >= 0;
        var hide = !ok || (!expanded && filter === 'all' && shown >= data.worksShown);
        li.hidden = hide;
        li.classList.remove('is-more');
        if (!hide) shown++;
      });
      more.hidden = expanded || filter !== 'all';
      if (svg) setTimeout(buildThread, 50);
    }

    $$('[data-f]').forEach(function (b) {
      b.addEventListener('click', function () {
        filter = b.getAttribute('data-f');
        $$('[data-f]').forEach(function (x) {
          x.classList.toggle('is-on', x === b);
          x.setAttribute('aria-pressed', x === b);
        });
        applyWorks();
      });
    });
    more.addEventListener('click', function () { expanded = true; applyWorks(); });
    applyWorks();

    // ---------- 4. Просмотр фото ----------
    var box = $('#lightbox');
    var boxImg = $('#lb-img');
    var boxCap = $('#lb-cap');
    var cur = 0;

    function visibleIdx() {
      return $$('.work', grid).filter(function (li) { return !li.hidden; })
        .map(function (li) { return +$('.work-btn', li).getAttribute('data-i'); });
    }
    function openWork(i) {
      cur = i;
      var w = data.works[i];
      boxImg.src = 'img/w/' + w.img + '.webp';
      boxImg.alt = 'Тату «' + w.name + '»';
      boxCap.textContent = w.name + ' · ' + w.place;
      if (!box.open) box.showModal();
    }
    function step(dir) {
      var list = visibleIdx();
      var pos = list.indexOf(cur);
      openWork(list[(pos + dir + list.length) % list.length]);
    }
    $$('.work-btn').forEach(function (b) {
      b.addEventListener('click', function () { openWork(+b.getAttribute('data-i')); });
    });
    $('#lb-prev').addEventListener('click', function () { step(-1); });
    $('#lb-next').addEventListener('click', function () { step(1); });
    $('#lb-close').addEventListener('click', function () { box.close(); });
    box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
    box.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    });
    // свайп на телефоне
    var sx = null;
    box.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    box.addEventListener('touchend', function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
      sx = null;
    });

    // ---------- 5. Примерка надписи ----------
    var tryInput = $('#try-text');
    var tryOut = $('#try-ink');
    var trySize = $('#try-size');
    var tryFont = data.fonts[0][0];
    function fontLabel(name) {
      var f = data.fonts.filter(function (x) { return x[0] === name; })[0];
      return f ? f[1] : name;
    }

    function renderTry() {
      var t = tryInput.value.trim() || tryInput.placeholder;
      tryOut.textContent = t;
      tryOut.style.fontFamily = "'" + tryFont + "', cursive";
      // длинный текст — мельче, чтобы влез на руку
      var base = +trySize.value;
      var k = Math.min(1, 11 / Math.max(6, t.length));
      // Comforter рисует буквы мельче других — подтягиваем до того же визуального размера
      var fix = { 'Comforter': 1.4 }[tryFont] || 1;
      tryOut.style.fontSize = (base * fix * (0.55 + 0.45 * k)).toFixed(1) + 'px';
    }
    $$('.font-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        tryFont = b.getAttribute('data-font');
        $$('.font-chip').forEach(function (x) {
          x.classList.toggle('is-on', x === b);
          x.setAttribute('aria-pressed', x === b);
        });
        renderTry();
      });
    });
    tryInput.addEventListener('input', renderTry);
    trySize.addEventListener('input', renderTry);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(renderTry);
    renderTry();

    // «Хочу такую» — переносим надпись в заявку
    var form = $('#book-form');
    var idea = $('#f-idea');
    $('#try-to-form').addEventListener('click', function () {
      var t = tryInput.value.trim() || tryInput.placeholder;
      $('input[name=type][value=tattoo]', form).checked = true;
      idea.value = 'Надпись «' + t + '», почерк «' + fontLabel(tryFont) + '» из примерки на сайте.';
      updateMsg();
      $('#book').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    });

    // ---------- 6. Заявка ----------
    var day = null;
    var msgBox = $('#msg');
    var waBtn = $('#send-wa');

    $$('.cal-day:not(.is-busy)').forEach(function (b) {
      b.addEventListener('click', function () {
        var on = b.classList.contains('is-on');
        $$('.cal-day').forEach(function (x) { x.classList.remove('is-on'); x.setAttribute('aria-pressed', 'false'); });
        day = on ? null : +b.getAttribute('data-day');
        if (!on) { b.classList.add('is-on'); b.setAttribute('aria-pressed', 'true'); }
        updateMsg();
      });
    });

    function val(name) {
      var el = $('input[name=' + name + ']:checked', form);
      return el ? el.value : '';
    }

    function buildMsg() {
      var type = val('type');
      var typeLabel = { tattoo: 'тату', piercing: 'пирсинг', model: 'стать моделью' }[type];
      var lines = ['Здравствуйте, Нургуль! Пишу с сайта.'];
      lines.push('Хочу: ' + typeLabel + '.');
      if (idea.value.trim()) lines.push('Идея: ' + idea.value.trim());
      if (val('place')) lines.push('Место: ' + val('place').toLowerCase() + '.');
      if (type !== 'piercing' && val('size')) lines.push('Размер: ' + val('size').toLowerCase() + '.');
      if (day) lines.push('Удобная дата: ' + day + ' января.');
      var name = $('#f-name').value.trim();
      if (name) lines.push('Меня зовут ' + name + '.');
      if (type !== 'piercing') lines.push('Референсы пришлю следующим сообщением.');
      return lines.join('\n');
    }

    function updateMsg() {
      var type = val('type');
      $('#size-row').hidden = type === 'piercing';
      var m = buildMsg();
      msgBox.textContent = m;
      waBtn.href = 'https://wa.me/' + data.waNumber + '?text=' + encodeURIComponent(m);
    }
    // Копирование заявки: в Direct нельзя передать текст ссылкой, как в WhatsApp,
    // поэтому копируем его в буфер — человеку остаётся только вставить.
    var copiedNote = $('#copied');
    var copiedTimer;
    function copyMsg() {
      var text = buildMsg();
      var ok = false;
      // 1) старый способ — срабатывает сразу, в том же нажатии (важно для iPhone)
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
      document.body.appendChild(ta);
      ta.focus();
      ta.setSelectionRange(0, text.length);
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      // 2) новый способ — на случай, если старый браузер не поддержал
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(function () {});
        ok = true;
      }
      if (ok) {
        copiedNote.hidden = false;
        clearTimeout(copiedTimer);
        copiedTimer = setTimeout(function () { copiedNote.hidden = true; }, 6000);
      }
      return ok;
    }
    $('#copy-msg').addEventListener('click', copyMsg);
    // Кнопка Direct: копируем текст и даём ссылке открыть Instagram как обычно
    $('#send-direct').addEventListener('click', copyMsg);

    form.addEventListener('input', updateMsg);
    form.addEventListener('change', updateMsg);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (isPhone) location.href = waBtn.href;
      else window.open(waBtn.href, '_blank', 'noopener');
    });
    updateMsg();

    // ---------- 7. Нижняя кнопка на телефоне ----------
    var bar = $('#mbar');
    var hero = $('#top');
    var bookSec = $('#book');
    if ('IntersectionObserver' in window) {
      var seen = { hero: true, book: false };
      var bo = new IntersectionObserver(function (es) {
        es.forEach(function (e) { seen[e.target === hero ? 'hero' : 'book'] = e.isIntersecting; });
        bar.classList.toggle('is-on', !seen.hero && !seen.book);
      });
      bo.observe(hero);
      bo.observe(bookSec);
    }
  });
}
