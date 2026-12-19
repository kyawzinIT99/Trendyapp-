// Composable Non-AI Design Engine: 8 scenes × 6 palettes × 5 frames = 240+ combinations,
// plus deterministic name-seeded motion so every card feels tailored at $0 render cost.

export const SCENES = [
  {
    id: 'space',
    emoji: '🚀',
    label: { en: 'Space', my: 'အာကာသ' },
    defaultPalette: {
      sky: ['#0b1033', '#24124d', '#4b1b5f'],
      accent: '#ffd166',
      text: '#ffffff',
      soft: '#f0ebff',
      pillBg: '#ffd166',
      pillText: '#1b1340',
      panelBg: 'rgba(12, 10, 40, 0.58)',
      border: 'rgba(255, 209, 102, 0.62)',
      particles: ['#ffd166', '#ef476f', '#06d6a0', '#8ecae6', '#f4a261', '#c77dff'],
    },
  },
  {
    id: 'lanterns',
    emoji: '🏮',
    label: { en: 'Lanterns', my: 'မီးပုံးပျံ' },
    defaultPalette: {
      sky: ['#160d2e', '#3c1847', '#6e2c26'],
      accent: '#ffd166',
      text: '#fff9eb',
      soft: '#ffe8c2',
      pillBg: '#ffd166',
      pillText: '#2c1208',
      panelBg: 'rgba(34, 14, 24, 0.62)',
      border: 'rgba(255, 209, 102, 0.68)',
      particles: ['#ffd166', '#ffb703', '#fb8500', '#ff6b6b', '#ffe599'],
    },
  },
  {
    id: 'balloons',
    emoji: '🎈',
    label: { en: 'Balloons', my: 'ပူဖောင်း' },
    defaultPalette: {
      sky: ['#1a2563', '#3b2478', '#7d2063'],
      accent: '#ffe066',
      text: '#ffffff',
      soft: '#fff1f5',
      pillBg: '#ffe066',
      pillText: '#1f1647',
      panelBg: 'rgba(20, 18, 56, 0.58)',
      border: 'rgba(255, 224, 102, 0.65)',
      particles: ['#ff5c8a', '#ffd166', '#06d6a0', '#4cc9f0', '#b5179e', '#ff9f1c'],
    },
  },
  {
    id: 'blossom',
    emoji: '🌸',
    label: { en: 'Blossom', my: 'ပန်းဥယျာဉ်' },
    defaultPalette: {
      sky: ['#261436', '#4a1d48', '#782952'],
      accent: '#ffd6e0',
      text: '#fffafd',
      soft: '#ffe5ec',
      pillBg: '#ffd6e0',
      pillText: '#3a1026',
      panelBg: 'rgba(36, 13, 36, 0.60)',
      border: 'rgba(255, 214, 224, 0.68)',
      particles: ['#ffb3c6', '#ffc2d1', '#ffe5ec', '#ffd166', '#e0aaff'],
    },
  },
  {
    id: 'cake',
    emoji: '🎂',
    label: { en: 'Cake Glow', my: 'မွေးနေ့ကိတ်' },
    defaultPalette: {
      sky: ['#1e1035', '#421945', '#68213e'],
      accent: '#ffd166',
      text: '#ffffff',
      soft: '#fff0db',
      pillBg: '#ffd166',
      pillText: '#2c1125',
      panelBg: 'rgba(32, 12, 34, 0.60)',
      border: 'rgba(255, 209, 102, 0.68)',
      particles: ['#ffd166', '#ff8fa3', '#ffb3c6', '#ffe066', '#8ecae6'],
    },
  },
  {
    id: 'neon',
    emoji: '✨',
    label: { en: 'Neon Party', my: 'နီယွန်' },
    defaultPalette: {
      sky: ['#070a1f', '#151245', '#2a0f52'],
      accent: '#4ef2d2',
      text: '#ffffff',
      soft: '#d9fff8',
      pillBg: '#4ef2d2',
      pillText: '#071b24',
      panelBg: 'rgba(8, 12, 34, 0.64)',
      border: 'rgba(78, 242, 210, 0.68)',
      particles: ['#4ef2d2', '#ff4ecd', '#ffe66d', '#38bdf8', '#c084fc'],
    },
  },
  {
    id: 'ocean',
    emoji: '🐚',
    label: { en: 'Ocean Pearl', my: 'ပင်လယ်' },
    defaultPalette: {
      sky: ['#061d3b', '#0c3b61', '#145a73'],
      accent: '#9ef0f0',
      text: '#ffffff',
      soft: '#dffaff',
      pillBg: '#9ef0f0',
      pillText: '#06263a',
      panelBg: 'rgba(6, 28, 52, 0.60)',
      border: 'rgba(158, 240, 240, 0.65)',
      particles: ['#9ef0f0', '#ffd6e0', '#caf0f8', '#ffd166', '#80ffdb'],
    },
  },
  {
    id: 'fireworks',
    emoji: '🎆',
    label: { en: 'Fireworks', my: 'မီးရှူးမီးပန်း' },
    defaultPalette: {
      sky: ['#06081a', '#11163b', '#23164d'],
      accent: '#ffd166',
      text: '#ffffff',
      soft: '#eef2ff',
      pillBg: '#ffd166',
      pillText: '#141132',
      panelBg: 'rgba(10, 12, 36, 0.62)',
      border: 'rgba(255, 209, 102, 0.65)',
      particles: ['#ffd166', '#ff5d8f', '#06d6a0', '#38bdf8', '#f97316', '#e879f9'],
    },
  },
  {
    id: 'pastel-clouds',
    emoji: '☁️',
    label: { en: 'Pastel Dream', my: 'တိမ်ရောင်စုံ' },
    defaultPalette: {
      sky: ['#3b2f6b', '#6d4c8f', '#b56e91'],
      accent: '#ffe8a3',
      text: '#ffffff',
      soft: '#fff6fa',
      pillBg: '#ffe8a3',
      pillText: '#31204f',
      panelBg: 'rgba(46, 28, 72, 0.56)',
      border: 'rgba(255, 232, 163, 0.68)',
      particles: ['#ffe8a3', '#ffb3d9', '#a0f0ed', '#d8bbff', '#ffffff'],
    },
  },
  {
    id: 'golden-aurora',
    emoji: '🌌',
    label: { en: 'Aurora VIP', my: 'ရောင်နီ နဂါးငွေ့' },
    defaultPalette: {
      sky: ['#041326', '#0a2d47', '#134e4a'],
      accent: '#6ee7b7',
      text: '#f8fafc',
      soft: '#d1fae5',
      pillBg: '#ffd166',
      pillText: '#081b26',
      panelBg: 'rgba(4, 24, 38, 0.62)',
      border: 'rgba(110, 231, 183, 0.68)',
      particles: ['#6ee7b7', '#38bdf8', '#c084fc', '#ffd166', '#ffffff'],
    },
  },
];

export const PALETTES = [
  { id: 'auto', label: 'Theme', swatch: ['#6366f1', '#ffd166'], colors: null },
  {
    id: 'royal-gold',
    label: 'Gold',
    swatch: ['#3b1d5e', '#ffd166'],
    colors: {
      sky: ['#140a29', '#2b134a', '#4f1e4c'],
      accent: '#ffd166',
      text: '#fffdf7',
      soft: '#fff1d0',
      pillBg: '#ffd166',
      pillText: '#261206',
      panelBg: 'rgba(24, 10, 38, 0.62)',
      border: 'rgba(255, 209, 102, 0.72)',
      particles: ['#ffd166', '#ffb703', '#ffe599', '#f4a261', '#ffffff'],
    },
  },
  {
    id: 'rose-blush',
    label: 'Rose',
    swatch: ['#691944', '#ffb3c6'],
    colors: {
      sky: ['#260d29', '#521540', '#7a224d'],
      accent: '#ffc2d4',
      text: '#ffffff',
      soft: '#ffe5ee',
      pillBg: '#ffc2d4',
      pillText: '#380922',
      panelBg: 'rgba(40, 10, 34, 0.60)',
      border: 'rgba(255, 194, 212, 0.72)',
      particles: ['#ffb3c6', '#ffd166', '#ff8fab', '#e0aaff', '#ffe5ec'],
    },
  },
  {
    id: 'emerald-jade',
    label: 'Jade',
    swatch: ['#064e3b', '#6ee7b7'],
    colors: {
      sky: ['#05211c', '#0b3d33', '#135748'],
      accent: '#7ef7c9',
      text: '#ffffff',
      soft: '#d1fae5',
      pillBg: '#7ef7c9',
      pillText: '#04261c',
      panelBg: 'rgba(4, 30, 24, 0.62)',
      border: 'rgba(126, 247, 201, 0.68)',
      particles: ['#7ef7c9', '#ffd166', '#a7f3d0', '#38bdf8', '#fde68a'],
    },
  },
  {
    id: 'ocean-sky',
    label: 'Sky',
    swatch: ['#0c2d6b', '#7dd3fc'],
    colors: {
      sky: ['#08193d', '#11306b', '#1b4b8a'],
      accent: '#7dd3fc',
      text: '#ffffff',
      soft: '#e0f2fe',
      pillBg: '#7dd3fc',
      pillText: '#08224a',
      panelBg: 'rgba(8, 22, 54, 0.60)',
      border: 'rgba(125, 211, 252, 0.68)',
      particles: ['#7dd3fc', '#ffd166', '#a5f3fc', '#c77dff', '#ffffff'],
    },
  },
  {
    id: 'sunset-coral',
    label: 'Coral',
    swatch: ['#591738', '#ff9f68'],
    colors: {
      sky: ['#260d29', '#591837', '#8a2b34'],
      accent: '#ffb677',
      text: '#fffaf5',
      soft: '#ffe6d4',
      pillBg: '#ffb677',
      pillText: '#381106',
      panelBg: 'rgba(38, 12, 24, 0.60)',
      border: 'rgba(255, 182, 119, 0.70)',
      particles: ['#ffb677', '#ffd166', '#ff6b6b', '#ffc2d1', '#fff3b0'],
    },
  },
];

export const FRAMES = [
  { id: 'classic', label: 'Classic' },
  { id: 'ornate', label: 'Ornate' },
  { id: 'scallop', label: 'Festive' },
  { id: 'ribbon', label: 'Ribbon' },
  { id: 'minimal', label: 'Minimal' },
];

export function hashSeed(text) {
  let h = 0x811c9dc5;
  const s = String(text || 'trendy');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) || 20261211;
}

export function resolveStyle({ sceneId, paletteId, frameId } = {}) {
  const scene = SCENES.find((s) => s.id === sceneId) || SCENES[0];
  const palette = PALETTES.find((p) => p.id === paletteId) || PALETTES[0];
  const frame = FRAMES.find((f) => f.id === frameId) || FRAMES[0];
  return {
    scene,
    palette,
    frame,
    colors: palette.colors || scene.defaultPalette,
  };
}
