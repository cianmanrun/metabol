const paths = {
  copy: 'M9 9h11v12H9zM15 6V3H4v12h2',
  play: 'M6 4L20 12L6 20Z',
  pause: 'M7 4v16M17 4v16',
  expand: 'M9 4H4v5M15 4h5v5M4 15v5h5M15 20h5v-5',
  close: 'M5 5l14 14M19 5L5 19',
  back: 'M20 12H4m7-7-7 7 7 7',
  next: 'M4 12h16m-7-7 7 7-7 7',
  arrow: 'M5 19 19 5M6 5h13v13',
  down: 'M5 9l7 7 7-7',
  feed: 'M12 2V22M2 12H22M5 5L19 19M19 5L5 19',
  plus: 'M4 12h16M12 4v16',
  minus: 'M4 12h16',
  docs: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  menu: 'M3 6h18M3 12h18M3 18h18',
  download: 'M12 2v14m-6-6 6 6 6-6M4 16v5h16v-5',
  reset: 'M3 5v6h6M3 11a9 9 0 1 1 2 7',
  flask: 'M8 3h8M10 3v6L3 20h18L14 9V3M7 14h10',
  clock: 'M12 2a10 10 0 1 1 0 20 10 10 0 1 1 0-20M12 6v6l4 2',
  heart: 'M2 12h5l3-8 4 16 3-8h5',
  power: 'M14 2 4 14h7l-1 8 10-12h-7Z',
  search: 'M16 16l6 6M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14',
  eye: 'M2 12Q12-4 22 12 12 28 2 12ZM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6',
  tag: 'M3 4h9l9 9-8 8-10-10zM7 8h1',
  check: 'M3 13l6 6L21 5',
  upload: 'M12 17V3m-6 6 6-6 6 6M3 16v5h18v-5',
}
export const icon = (id, size = 17) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="${paths[id]}"/></svg>`

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
