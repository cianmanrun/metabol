const paths = {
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
export const git = `<svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.4.5 0 5.9 0 12.6c0 5.3 3.4 9.8 8.2 11.4.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.6-1.4-1.4-1.8-1.4-1.8-1.1-.8.1-.8.1-.8 1.2.1 1.8 1.3 1.8 1.3 1.1 1.9 2.8 1.4 3.5 1.1.1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.4-5.5-6 0-1.3.5-2.4 1.3-3.3-.1-.3-.6-1.6.1-3.3 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.7 1.7.2 3 .1 3.3.8.9 1.3 2 1.3 3.3 0 4.6-2.8 5.7-5.5 6 .4.4.8 1.1.8 2.2v3.2c0 .3.2.7.8.6A12.1 12.1 0 0 0 24 12.6C24 5.9 18.6.5 12 .5Z"/></svg>`
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
export const fmt = (v, d = 3) =>
  Number((v / 1e9).toFixed(d)).toLocaleString('en-US', { maximumFractionDigits: d })
export const duration = (h) => {
  const m = Math.round(h * 60)
  return `${Math.floor(m / 1440)}d ${Math.floor(m / 60) % 24}h ${m % 60}m`
}
export function glyph(i, size = 42) {
  const art = [
    '0011100/0111110/1101011/0111110/0011100/0100010/1100011',
    '0110110/1000001/0011100/0111110/1011101/0101010/1101011',
    '1100011/1111111/1101011/1111111/0111110/0110110/0011100',
    '0011100/0111110/1111111/1011101/1111111/1010101/1101011',
    '0001100/0111110/1101111/0111011/0011110/0111110/0010100',
    '0011110/0110011/1101111/1101001/1111110/0111000/0011110',
    '0001000/0101010/0111110/1011101/0111110/0101010/0001000',
    '0001100/0011110/0111111/1101011/0111110/0011100/0110110',
  ]
  const colors = ['#b5f879', '#ffc78c', '#e2b3ff', '#74dacf', '#9abab1', '#f49f8f', '#9caefd', '#d7dc6b']
  return `<svg width="${size}" height="${size}" viewBox="0 0 7 7" aria-hidden="true" fill="${colors[i % 8]}" shape-rendering="crispEdges">${art[
    i % 8
  ]
    .split('/')
    .map((r, y) =>
      [...r].map((c, x) => (c === '1' ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : '')).join(''),
    )
    .join('')}</svg>`
}
