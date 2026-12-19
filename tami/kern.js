// Кернинг для заголовков. В шрифте Reggae One все русские буквы одной ширины (как иероглифы),
// поэтому между узкими буквами дыры. Здесь записаны пустые поля каждой буквы слева и справа
// в сотых долях её размера. Функция kern() убирает лишнее отрицательными отступами.
// Файл общий: его использует и сборка (build.js), и страница (app.js).
(function (root) {
  const BOUNDS = 'А14,9 Б20,17 В20,17 Г27,20 Д11,13 Е23,19 Ж2,0 З19,16 И16,19 Й16,19 К23,13 Л14,20 М9,11 Н17,17 О14,14 П20,20 Р22,16 С17,16 Т22,16 У16,19 Ф9,8 Х19,14 Ц19,14 Ч17,17 Ш11,11 Щ11,5 Ъ6,11 Ы6,8 Ь25,13 Э16,17 Ю6,5 Я14,22 а19,20 б20,20 в25,20 г31,23 д14,16 е22,20 ж9,9 з20,27 и22,22 й22,22 к25,20 л17,22 м19,19 н23,23 о20,20 п23,22 р23,19 с23,22 т23,20 у20,22 ф5,5 х22,20 ц20,17 ч25,25 ш14,14 щ14,9 ъ11,16 ы16,13 ь25,20 э20,22 ю13,9 я22,27 ё22,20';
  const table = {};
  for (const item of BOUNDS.split(' ')) table[item[0]] = item.slice(1).split(',').map(Number);
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const em = (v) => (v / 100).toFixed(2).replace('0.', '.') + 'em';

  // gap — поле, которое оставляем с каждой стороны буквы
  function kern(text, gap = 4) {
    const words = text.split(' ').map((word) => '<span class="kw">' + [...word].map((ch) => {
      const b = table[ch];
      return b ? `<i style="margin:0 ${em(gap - b[1])} 0 ${em(gap - b[0])}">${ch}</i>` : esc(ch);
    }).join('') + '</span>').join(' ');
    // программам чтения с экрана отдаём обычный текст, а не буквы по одной
    return `<span class="sr">${esc(text)}</span><span class="k" aria-hidden="true">${words}</span>`;
  }
  if (typeof module !== 'undefined') module.exports = kern; else root.kern = kern;
})(this);
