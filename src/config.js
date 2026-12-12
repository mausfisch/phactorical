// Размеры изометрии и палитра (docs/GDD.md §8). Владелец — TZ-A1.
// Цвета мира и материалов теперь в render/theme.js (TZ-A5); COLORS ниже — для простых экранов и заглушек.

export const TILE_W = 64;
export const TILE_H = 32;
export const TILE_Z = 16;

export const COLORS = {
  bg: '#2b2d31',
  gridLine: 'rgba(255,255,255,0.04)',
  groundTop: '#36393f',
  groundSide: '#2f3237',
  ore: '#a8643a',
  river: '#3a6ea5',
  rockTop: '#24262a',
  dock: '#5b4a3a',
  faceTop: '#f4f4f2',
  faceLeft: '#d6d6d2',
  faceRight: '#b9b9b4',
  outline: 'rgba(0,0,0,0.25)',
  source: '#4cc38a',
  transmission: '#f0b429',
  consumer: '#ef6f4a',
  logistics: '#4fa3e0',
  storage: '#a78bfa',
  statusOk: '#ffffff',
  statusStalled: '#ff4d4d',
  statusWarn: '#ffb020',
  statusOff: '#7a7d83',
  power: '#ffd84d',
  velocity: '#4fd1ff',
  force: '#ff7ad9',
  torque: '#b7ff4f',
  text: '#e8e8e6',
};
