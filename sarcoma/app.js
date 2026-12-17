// Сайт Евы (sarcoma.tatt).
// 1) Функции render* превращают данные из content.json в HTML.
//    Их вызывает build.js (Node) и вписывает результат прямо в index.html.
// 2) Код в конце файла работает в браузере: просмотр работ, «показать ещё»,
//    календарь записи, копирование текста заявки.

var C = null; // данные из content.json

function setData(d) { C = d; }

// Безопасно вставить текст в HTML
function esc(s) {
  return String(s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
  });
}

// Пути к картинкам: маленькая для сетки, большая для просмотра
function thumb(name) { return 'img/thumb/' + name + '.webp'; }
function full(name) { return 'img/full/' + name + '.webp'; }

// Звёздочка-искра из её работ (4 луча). Только SVG — эмодзи на iPhone ломаются.
var SPARK = '<svg class="spark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0c.6 6.4 2.6 10.6 12 12-9.4 1.4-11.4 5.6-12 12-.6-6.4-2.6-10.6-12-12 9.4-1.4 11.4-5.6 12-12z"/></svg>';

// ---------- Разделы страницы ----------

function renderHeroTags() {
  return C.hero.tags.map(function (t) { return '<span class="plate">• ' + esc(t) + ' •</span>'; }).join('');
}

function renderMe() {
  var text = C.me.text.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');
  var facts = C.me.facts.map(function (f) {
    return '<li><span>&gt; ' + esc(f[0]) + ':</span> ' + esc(f[1]) + '</li>';
  }).join('');
  return text + '<ul class="facts">' + facts + '</ul>';
}

function renderWorks() {
  return C.works.map(function (w, i) {
    var more = i >= C.worksShown ? ' more' : '';
    return '<li class="work' + more + '">' +
      '<button type="button" class="work-btn" data-i="' + i + '" aria-label="Открыть работу ' + esc(w.name) + '">' +
      '<img src="' + thumb(w.img) + '" alt="Тату ' + esc(w.name) + '" loading="lazy" width="560" height="747">' +
      '<span class="file">' + esc(w.name) + '</span>' +
      (w.note ? '<span class="work-note">' + esc(w.note) + '</span>' : '') +
      '</button></li>';
  }).join('');
}

// Эскизы из её актуального designs (снимки сторис лежат в img/st).
// Новые сверху; после C.designs.shown остальные прячутся до «показать ещё».
function sketch(name) { return 'img/st/' + name + '.webp'; }

function renderDesigns() {
  return C.designs.items.map(function (d, i) {
    var more = i >= C.designs.shown ? ' more' : '';
    var label = C.designs.statuses[d.status];
    // Кнопка заявки: для свободного эскиза и для флеш-листа (там надо указать номер)
    var btn = '';
    if (d.status === 'free') btn = '<button type="button" class="btn btn-red want" data-design="' + esc(d.name) + '" data-kind="free">хочу этот</button>';
    if (d.status === 'flash') btn = '<button type="button" class="btn want" data-design="' + esc(d.name) + '" data-kind="flash">хочу с этого листа</button>';
    return '<li class="design is-' + d.status + more + '">' +
      '<span class="num">' + (i + 1) + '.</span>' +
      '<button type="button" class="design-pic" data-i="' + i + '" aria-label="Открыть эскиз ' + esc(d.name) + '">' +
      '<img src="' + sketch(d.img) + '" alt="Эскиз ' + esc(d.name) + '" loading="lazy" width="517" height="770"></button>' +
      '<p class="design-name">' + esc(d.name) + '</p>' +
      '<p class="design-status">• ' + esc(label) + ' •' + (d.note ? ' <span>' + esc(d.note) + '</span>' : '') + '</p>' + btn +
      '</li>';
  }).join('');
}

// Календарь месяца: неделя с понедельника, полоски «скотча» как в её сторис
function renderCalendar() {
  var b = C.booking;
  var first = new Date(b.year, b.monthIndex, 1);
  var days = new Date(b.year, b.monthIndex + 1, 0).getDate();
  var shift = (first.getDay() + 6) % 7; // 0 = понедельник
  var head = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].map(function (d) { return '<li class="wd">' + d + '</li>'; }).join('');
  var cells = '';
  for (var s = 0; s < shift; s++) cells += '<li class="empty"></li>';
  for (var d = 1; d <= days; d++) {
    if (b.busy.indexOf(d) >= 0) cells += '<li class="day busy"><span>' + d + '</span><i class="tape red"></i></li>';
    else if (b.off.indexOf(d) >= 0) cells += '<li class="day off"><span>' + d + '</span><i class="tape blue"></i></li>';
    else cells += '<li class="day free"><button type="button" data-day="' + d + '" aria-label="' + d + ' — свободно, записаться">' + d + '</button></li>';
  }
  return head + cells;
}

function renderSteps() {
  return C.booking.steps.map(function (s, i) {
    return '<li><span class="step-n">0' + (i + 1) + '</span>' + esc(s) + '</li>';
  }).join('');
}

function renderReviews() {
  return C.reviews.items.map(function (r, i) {
    return '<li class="bubble' + (i % 2 ? ' right' : '') + '"><p>' + esc(r) + '</p><span class="meta">клиент · директ</span></li>';
  }).join('');
}

function renderStickers() {
  return C.stickers.packs.map(function (p) {
    return '<li><img src="' + thumb(p.img) + '" alt="Стикеры sarcoma, ' + esc(p.name) + '" loading="lazy" width="560" height="697"><span class="file">' + esc(p.name) + '</span></li>';
  }).join('');
}

function renderSpecs() {
  return C.stickers.specs.map(function (s) { return '<li>- ' + esc(s) + '</li>'; }).join('');
}

function renderFaq() {
  return C.faq.map(function (q) {
    return '<details><summary>' + esc(q[0]) + '<i aria-hidden="true">+</i></summary><p>' + esc(q[1]) + '</p></details>';
  }).join('');
}

// Все списки для build.js: ключ = метка <!--@ключ--> в index.html
function listsHtml() {
  return {
    heroTags: renderHeroTags(),
    me: renderMe(),
    works: renderWorks(),
    designs: renderDesigns(),
    calendar: renderCalendar(),
    steps: renderSteps(),
    reviews: renderReviews(),
    stickers: renderStickers(),
    specs: renderSpecs(),
    faq: renderFaq()
  };
}

// Для Node (build.js)
if (typeof module !== 'undefined') {
  module.exports = { setData: setData, esc: esc, listsHtml: listsHtml };
}

// ---------- Браузер ----------

if (typeof document !== 'undefined') {
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  // Данные нужны для просмотра работ и текста заявки — берём из той же страницы
  fetch('content.json', { cache: 'no-cache' })
    .then(function (r) { return r.json(); })
    .then(function (d) { C = d; init(); });

  function init() {
    initMore();
    initLightbox();
    initBooking();
  }

  // «показать ещё» ↔ «скрыть»: кнопка раскрывает спрятанные карточки раздела
  // и сворачивает их обратно (тогда страница возвращается к началу раздела)
  function initMore() {
    [['#more', '.work', '#works'], ['#more-designs', '.design', '#designs']].forEach(function (p) {
      var btn = $(p[0]);
      if (!btn) return;
      var extra = $$(p[1] + '.more'); // карточки, спрятанные при загрузке
      if (!extra.length) { btn.hidden = true; return; }
      var showText = btn.textContent, open = false;
      btn.addEventListener('click', function () {
        open = !open;
        extra.forEach(function (li) { li.classList.toggle('more', !open); });
        btn.textContent = open ? 'скрыть ↑' : showText;
        btn.setAttribute('aria-expanded', open);
        if (!open) $(p[2]).scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  // Просмотр во весь экран: работы или эскизы. Стрелки, свайп, Esc
  function initLightbox() {
    var box = $('#lightbox'), img = $('#lb-img'), name = $('#lb-name'), note = $('#lb-note'), count = $('#lb-count');
    var cur = 0, lastFocus = null, list = [];

    // Приводим работы и эскизы к одному виду: картинка, название, подпись
    var sets = {
      works: C.works.map(function (w) {
        return { src: full(w.img), name: w.name, note: [w.note, w.date].filter(Boolean).join(' · '), alt: 'Тату ' + w.name };
      }),
      designs: C.designs.items.map(function (d) {
        return { src: sketch(d.img), name: d.name, note: [C.designs.statuses[d.status], d.note].filter(Boolean).join(' · '), alt: 'Эскиз ' + d.name };
      })
    };

    function show(i) {
      cur = (i + list.length) % list.length;
      var it = list[cur];
      img.src = it.src;
      img.alt = it.alt;
      name.textContent = it.name;
      note.textContent = it.note;
      count.textContent = (cur + 1) + ' / ' + list.length;
    }
    function open(set, i) {
      lastFocus = document.activeElement;
      list = sets[set];
      show(i);
      box.hidden = false;
      document.body.classList.add('lock');
      $('#lb-close').focus();
    }
    function close() {
      box.hidden = true;
      document.body.classList.remove('lock');
      if (lastFocus) lastFocus.focus();
    }

    $$('.work-btn').forEach(function (b) {
      b.addEventListener('click', function () { open('works', +b.getAttribute('data-i')); });
    });
    $$('.design-pic').forEach(function (b) {
      b.addEventListener('click', function () { open('designs', +b.getAttribute('data-i')); });
    });
    $('#lb-close').addEventListener('click', close);
    $('#lb-prev').addEventListener('click', function () { show(cur - 1); });
    $('#lb-next').addEventListener('click', function () { show(cur + 1); });
    box.addEventListener('click', function (e) { if (e.target === box) close(); });
    document.addEventListener('keydown', function (e) {
      if (box.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(cur - 1);
      if (e.key === 'ArrowRight') show(cur + 1);
    });
    // Свайп на телефоне
    var x0 = null;
    box.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    box.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1));
      x0 = null;
    });
  }

  // Запись: клик по свободному дню или «хочу этот» → текст заявки копируется,
  // снизу выезжает панель с кнопками tg и директ
  function initBooking() {
    var sheet = $('#sheet'), sheetTitle = $('#sheet-title'), sheetText = $('#sheet-text');
    var months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

    function openSheet(title, text) {
      sheetTitle.textContent = title;
      sheetText.value = text;
      sheet.hidden = false;
      copy(text);
    }
    function copy(text) {
      var done = function () { $('#sheet-copied').textContent = 'текст скопирован — вставь в сообщение'; };
      var fail = function () { $('#sheet-copied').textContent = 'скопируй текст ниже и отправь'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fail);
      else fail();
    }

    $$('.day.free button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.day.free button').forEach(function (x) { x.classList.remove('picked'); });
        b.classList.add('picked');
        var date = b.getAttribute('data-day') + ' ' + months[C.booking.monthIndex];
        openSheet('• ' + date + ' — свободно •',
          'привет! хочу записаться на ' + date + '.\nидея / эскиз: \nместо на теле: \nпримерный размер: ');
      });
    });
    $$('.want').forEach(function (b) {
      b.addEventListener('click', function () {
        var name = b.getAttribute('data-design');
        if (b.getAttribute('data-kind') === 'flash') {
          openSheet('• лист ' + name + ' •',
            'привет! хочу эскиз с листа «' + name + '», номер: \nместо на теле: \nкогда удобно: ');
        } else {
          openSheet('• эскиз ' + name + ' •',
            'привет! хочу свободный эскиз «' + name + '».\nместо на теле: \nкогда удобно: ');
        }
      });
    });
    // Стикеры: заявка на пак
    $$('.want-pack').forEach(function (b) {
      b.addEventListener('click', function () {
        openSheet('• стикеры •',
          'привет! хочу стикерпак (' + C.stickers.price + ').\nкакой: #1 / #2\nсколько паков: ');
      });
    });

    function closeSheet() {
      sheet.hidden = true;
      $$('.day.free button').forEach(function (x) { x.classList.remove('picked'); });
    }
    $('#sheet-copy').addEventListener('click', function () { copy(sheetText.value); });
    $('#sheet-close').addEventListener('click', closeSheet);
    // Закрыть по Esc (если не открыт просмотр работы) и по тапу мимо панели
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !sheet.hidden && $('#lightbox').hidden) closeSheet();
    });
    document.addEventListener('click', function (e) {
      if (sheet.hidden || sheet.contains(e.target)) return;
      if (e.target.closest('.day.free button, .want, .want-pack')) return; // эти кнопки сами открывают панель
      closeSheet();
    });
  }

}
