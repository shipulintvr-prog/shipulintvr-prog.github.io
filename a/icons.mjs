const paths = {
  muted: '<path d="M2 9h4l5-5v16l-5-5H2zM16 9l6 6m0-6-6 6"/>',
  replay:
    '<path d="M4 10a8.6 8.6 0 1 1 1 7M4 4v6h6"/><path d="M10 9v6l5-3z" fill="currentColor"/>',
  skip: '<path d="M5 5v14l11-7zM19 5v14"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.4"/><path d="m16 16 5.3 5.3"/>',
  menu: '<path d="M2 8h20M2 16h20"/>',
  close: '<path d="m5 5 14 14m0-14L5 19"/>',
  wave: '<path d="M2 9v6m4-10v14m4-17v20m4-15v10m4-13v16m4-11v6"/>',
  play: '<path fill="currentColor" d="M6 4v16l14-8Z"/>',
  pause: '<path stroke-width="4" d="M8 5v14M16 5v14"/>',
  grid: [3, 13]
    .flatMap((x) =>
      [3, 13].map(
        (y) =>
          '<rect width="7.5" height="7.5" x="' +
          x +
          '" y="' +
          y +
          '" rx="1.6"/>',
      ),
    )
    .join(''),
  down: '<path d="m5 9 7 7 7-7"/>',
  heart:
    '<path d="M20.5 5.5C18 3 14.2 4 12 6.7 9.8 4 6 3 3.5 5.5.7 8.3 2 12.5 5 15.4L12 22l7-6.6c3-2.9 4.3-7.1 1.5-9.9Z"/>',
  expand: '<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>',
  prev: '<path d="M5 5v14m14 0L8 12l11-7z"/>',
  next: '<path d="M19 5v14M5 19l11-7L5 5z"/>',
  repeat:
    '<path d="M3 11V8a3 3 0 0 1 3-3h14m-3-3 3 3-3 3M21 13v3a3 3 0 0 1-3 3H4m3-3-3 3 3 3"/>',
  volume: '<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  queue: '<path d="M3 6h18M3 12h10M3 18h10M17 11l5 4-5 4Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  check: '<path d="m3 13 6 6 12-14"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  book: '<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
  planet:
    '<circle cx="12" cy="12" r="7"/><ellipse cx="12" cy="12" rx="11" ry="3" transform="rotate(-25 12 12)"/>',
}
export const icon = (n) =>
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  paths[n] +
  '</svg>'
