export const theme = {
  bg: '#F6F5F2',
  sand: '#E9E2D4',
  sage: '#DFE5DC',
  graphite: '#3A3A3C',
  graphiteSoft: '#55534E',
  warmGray: '#C9C4BB',
  surface: '#FFFFFF',
  surfaceSoft: '#ECE9E2',
  text: '#1C1C1E',
  muted: '#8A877F',
  faint: '#A09C92',
  green: '#147A49',
  greenSoft: '#E3F4EA',
  red: '#B3261E',
  redSoft: '#FDECEA',
  amber: '#8A6108',
  amberSoft: '#F5ECD4',
  radius: { card: 24, tile: 14, pill: 999, sheet: 32 },
  space: (n: number) => n * 4,
  shadow: {
    shadowColor: '#282622',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
} as const;

export const categoryColors: Record<string, { bg: string; fg: string }> = {
  Hortifruti: { bg: '#E3F4EA', fg: '#147A49' },
  Mercearia: { bg: '#F5ECD4', fg: '#8A6108' },
  'Frios e laticínios': { bg: '#E5F1FF', fg: '#0066CC' },
  Padaria: { bg: '#F6E7DD', fg: '#96421F' },
  Bebidas: { bg: '#E0EFEC', fg: '#0A5555' },
  Limpeza: { bg: '#EFE7EF', fg: '#573A58' },
  'Higiene e beleza': { bg: '#FFE9E2', fg: '#C94A2B' },
  'Casa e utilidades': { bg: '#ECE9E2', fg: '#55534E' },
  Pet: { bg: '#F1E8D8', fg: '#7A5A21' },
  Farmácia: { bg: '#FDECEA', fg: '#B3261E' },
};

export const fmtBRL = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const normalize = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
