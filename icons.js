// Pixel glyphs are drawn in a 20-unit square. Palette changes with the button.
const glyphs = {
  banner: 'M3 1h2v2h12v3h-2v3h2v3H5v7H3zM10 4l-3 3 3 3 3-3zM7 13h2v4H7zM11 13h2v2h-2z',
  crown: 'M1 4l5 4 4-7 4 7 5-4-2 10H3zM10 7l-2 3 2 2 2-2zM3 16h14v2H3z',
  lift:'M2 18L9 16L13 12L15 7H11L16 1L20 7H18L17 13L12 18Z M2 13L7 8L6 7L8 5L10 7L9 9L8 9L3 15Z',
  share: 'M13 1h6v6h-6V6L7 9v2l6 3v-1h6v6h-6v-2l-7-4H1V7h5l7-4z',
  eye: 'M1 8h2V6h3V4h8v2h3v2h2v4h-2v2h-3v2H6v-2H3v-2H1zM4 10l4 4h4l4-4-4-4H8zM7 10l3-3 3 3-3 3z',
  moon: 'M14 1H7v2H4v3H2v8h2v3h3v2h8v-2h3v-4h-3v1h-4v-2H8V8h1V5h2V3h3z',
  drop: 'M10 1l7 10v5l-4 3H7l-4-3v-5zM6 11v4h4v-2H8v-2z',
  clock: 'M5 1h10v3h-3v2h4v2h2v8h-2v2H4v-2H2V8h2V6h4V4H5zM5 9v6h10V9zM8 9h3v2h3v2H8z',
  shell: 'M1 8h3V5h4V2h4v3h4v3h3v7h-3v3h-3v-3H7v3H4v-3H1zM7 8v4h6V8z',
  flower: 'M8 1h4v5h6v5h-4l3 5-5 3-2-5-3 5-5-3 4-5H1V6h7zM8 8v3h4V8z',
  book: 'M1 3h7v2h4V3h7v13h-7v2H8v-2H1zM9 7v7h2V7zM3 6v2h4V6zM13 6v2h4V6z',
  fang: 'M1 2h18v6l-4 11-2-10H7L5 19 1 8z',
  wave: 'M1 12h3L9 4h7v2h3v6l-5-4-3 5h8v4H1z',
  axe: 'M1 6l6-5 3 3 3-3 2 2-3 3 6 6-5 5-4-7-7 9-2-2 7-10z',
  bell: 'M8 1h4v3h3v3h1v5h2v3H2v-3h2V7h1V4h3zM8 16h4v3H8z',
  peak: 'M0 17 7 3l4 7 3-6 6 13zM4 13h6L7 8z',
  thorn: 'M1 4l7 3 2-7 3 7 6-3-3 7 4 3-7 1-3 5-3-5-7-1 5-3zM8 9v4h4V9z',
  feather: 'M19 1h-8L6 6v5l-5 6 2 2 5-6h5l4-4h-5l6-3z',
  sun: 'M8 0h4v4H8zM8 16h4v4H8zM0 8h4v4H0zM16 8h4v4h-4zM5 8l3-3h4l3 3v4l-3 3H8l-3-3zM2 2h3v3H2zM15 15h3v3h-3zM15 2h3v3h-3zM2 15h3v3H2z',
  wing: 'M1 2l8 6v9l-5-3h3l-5-4h4L1 7zM19 2l-8 6v9l5-3h-3l5-4h-4l5-3z',
  snow: 'M9 0h2v7l6-5 1 3-5 4h6v2h-6l5 4-1 3-6-5v7H9v-7l-6 5-1-3 5-4H1V9h6L2 5l1-3 6 5z',
  turn: 'M1 8l7-7v5h7l4 4v5l-4 4H9v-4h5v-5H8v5z',
  lotus: 'M10 0l4 7-4 7-4-7zM0 5l5 4 4 8H5l-4-5zM20 5l-5 4-4 8h4l4-5z',

  on: 'M2 7h4l5-4v14l-5-4H2zM13 7h2v6h-2zM15 4h2v2h-2zM17 6h2v8h-2zM15 14h2v2h-2z',
  off: 'M1 7h4l5-4v14l-5-4H1zM12 7h2v2h-2zm4 0h2v2h-2zm-2 2h2v2h-2zm-2 2h2v2h-2zm4 0h2v2h-2z',
  settings:
    'M8 1h4v3h2l2-2 2 2-2 2v2h3v4h-3v2l2 2-2 2-2-2h-2v3H8v-3H6l-2 2-2-2 2-2v-2H1V8h3V6L2 4l2-2 2 2h2zM8 7v1H7v4h1v1h4v-1h1V8h-1V7z',
  full: 'M2 2h6v2H4v4H2zM12 2h6v6h-2V4h-4zM2 12h2v4h4v2H2zM16 12h2v6h-6v-2h4z',
  small: 'M2 6h4V2h2v6H2zM12 2h2v4h4v2h-6zM6 12v-0H2v2h4v4h2v-6zM12 12h6v2h-4v4h-2z',
  close: 'M3 5l2-2 5 5 5-5 2 2-5 5 5 5-2 2-5-5-5 5-2-2 5-5z',
  pause: 'M4 3h4v14H4zM12 3h4v14h-4z',
  go: 'M1 4h4l6 6-6 6H1l6-6zM9 4h4l6 6-6 6H9l6-6z',
  sword: 'M19 1l-1 5-9 8-3-3L14 2zM3 9h2l6 6v2H9l-2-2-4 4-2-2 4-4-2-2z',
  jump: 'M10 1l8 8h-5v5H7V9H2zM5 16h10v2H5z',
  dash: 'M1 5h9L8 7H1zM2 9h5l-2 2H2zM1 13h3l-2 2H1zM12 4h7L8 16H2zM14 13h3l-3 3h-3z',
  fire: 'M11 0l3 5v4l3-3 1 4v4l-3 4-4 1 3-5-3 1-1-6-4 5 2 5-4-2-2-4V9l2-4 1 4 5-6z',
  heart: 'M2 5h2V3h4v2h4V3h4v2h2v5l-8 8-8-8z',
  star: 'M10 0l3 7 7 3-7 3-3 7-3-7-7-3 7-3z',
  bolt: 'M11 1h6l-6 7h6L5 20l3-9H3z',
  shield: 'M10 1l8 3v7l-3 5-5 3-5-3-3-5V4zM10 4v12l4-3 1-3V6z',
  wind: 'M0 9h12l2-2V5h-3v2H8V4l2-2h5l2 2v4l-4 4H0zM6 14h7l4-4h3l-5 6H6z',
  plus: 'M8 2h4v6h6v4h-6v6H8v-6H2V8h6z',
  bow: 'M3 2h5l5 4 3-3H8V1h11v11h-2V5l-3 3 4 4v6l-3-1v-5l-3-2-9 9-2-2 9-9-3-3H3z',
  ring: 'M6 2h8l4 4v8l-4 4H6l-4-4V6zM7 5L5 7v6l2 2h6l2-2V7l-2-2zM10 6l4 4-4 4-4-4z',
  coin: [
    ['#622638', 'M6 1h8v2h3v3h2v8h-2v3h-3v2H6v-2H3v-3H1V6h2V3h3z'],
    ['#ff9b17', 'M6 2h8v2h2v2h2v8h-2v2h-2v2H6v-2H4v-2H2V6h2V4h2z'],
    ['#ffdc42', 'M6 2h8v2h2v2h1v6h-2v2h-2v2H6v-2H4v-2H2V6h2V4h2z'],
    ['#a54c24', 'M7 6h6v7H7z'],
    ['#fffbd3', 'M6 2h6v2H6zM4 4h2v3H4zM7 13h6v1H7z'],
  ],
  medal: [
    ['#e05a46', 'M2 1h5l5 8H7zM13 1h5l-5 8H8z'],
    ['#bf6926', 'M6 7h8v2h2v8h-2v2H6v-2H4V9h2z'],
    ['#ffce52', 'M7 6h6v2h2v8h-2v2H7v-2H5V8h2z'],
    ['#fff3b1', 'M10 8l1 3h3l-2 2 1 3-3-2-3 2 1-3-2-2h3z'],
  ],
  podium: [
    ['#f79444', 'M6 4h2V2h4v2h2v3h-2v2H8V7H6zM7 10h6v9H7z'],
    ['#ffe08a', 'M9 1h2v3h4v2h-3v2H8V6H5V4h4zM7 10h6v3H7zM9 14h2v4H9z'],
    ['#b2dcff', 'M1 12h5v7H1z'],
    ['#da895e', 'M14 14h5v5h-5z'],
  ],
  scroll: [
    ['#ae5428', 'M3 2h14v2h2v12h-2v2H3v-2H1V4h2z'],
    ['#ffcc6d', 'M2 4h16v11H2z'],
    ['#fff0c4', 'M4 3h12v13H4z'],
    ['#994c32', 'M6 6h8v2H6zM6 10h5v1H6z'],
    ['#d43632', 'M13 12h3v7l-2-1-1 1z'],
  ],
  pad: [
    ['#9b95b6', 'M3 4h14v2h2v4h1v6h-5l-2-3H7l-2 3H0v-6h1V6h2z'],
    ['#fff0d6', 'M3 4h14v2h1v4h1v4h-4l-2-3H7l-2 3H1v-4h1V6h1z'],
    ['#382039', 'M4 6h2v2h2v2H6v2H4v-2H2V8h2z'],
    ['#e0422f', 'M14 6h2v2h-2z'],
    ['#399697', 'M11 8h2v2h-2z'],
  ],
};
function icon(key) {
  let parts = glyphs[key];
  if (typeof parts === 'string') parts = [['currentColor', parts]];
  return (
    '<svg viewBox="0 0 20 20" fill-rule="evenodd" shape-rendering="crispEdges" aria-hidden="true">' +
    parts.map(([color, d]) => '<path fill="' + color + '" d="' + d + '"/>').join('') +
    '</svg>'
  );
}
document.querySelectorAll('[data-icon]').forEach((i) => (i.innerHTML = icon(i.dataset.icon)));
