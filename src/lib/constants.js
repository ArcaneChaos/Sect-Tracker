export const REALMS = [
  'Connection', 'Foundation', 'Virtuoso', 'Nascent', 'Incarnation',
  'Voidbreak', 'Wholeness', 'Perfection', 'Nirvana', 'Celestial', 'Eternal'
];

export const STAGES = ['Early', 'Middle', 'Late', 'Completion', 'Eminence', 'Perfection'];

export const PATHS = ['Corporia', 'Swordia', 'Magicka', 'Ghostia', 'Literatia'];

export const PATH_COLORS = {
  Corporia: '#f59e0b',
  Swordia: '#ef4444',
  Magicka: '#8b5cf6',
  Ghostia: '#06b6d4',
  Literatia: '#10b981',
};

export function toChoices(arr) {
  return arr.map((v) => ({ name: v, value: v }));
}

export function formatBR(br) {
  if (br >= 1_000_000_000) return `${(br / 1_000_000_000).toFixed(2)}B`;
  if (br >= 1_000_000) return `${(br / 1_000_000).toFixed(2)}M`;
  if (br >= 1_000) return `${(br / 1_000).toFixed(1)}K`;
  return `${br}`;
}
