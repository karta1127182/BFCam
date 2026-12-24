export const colors = {
  background: '#0B0D12',
  surface: '#151820',
  surfaceElevated: '#20242F',
  card: '#212631',
  border: 'rgba(227,235,255,0.12)',
  borderStrong: 'rgba(227,235,255,0.21)',
  primary: '#FFD083',
  primarySoft: '#FFE4B4',
  primaryMuted: 'rgba(255,198,104,0.16)',
  text: '#F7F8F9',
  textSecondary: '#C1C8D5',
  textMuted: '#A4AFC1',
  success: '#79D8BD',
  warning: '#E8C77B',
  danger: '#E77A72',
  overlay: 'rgba(8,11,14,0.82)',
} as const;

export const radii = {small: 10, medium: 16, large: 22, xlarge: 28, pill: 999} as const;
export const spacing = {xs: 4, sm: 8, md: 12, lg: 16, xl: 24} as const;
export const typography = {
  eyebrow: {fontSize: 11, fontWeight: '800' as const, letterSpacing: 1.2},
  title: {fontSize: 18, fontWeight: '800' as const},
  body: {fontSize: 13, lineHeight: 18},
  caption: {fontSize: 12, lineHeight: 17},
} as const;
