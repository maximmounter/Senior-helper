export const colors = {
  ground: '#FAF7F2',
  ink: '#1A1A18',
  muted: '#55524C',
  line: '#E3DDD3',
  lineStrong: '#CFC8BC',
  soft: '#EFEAE1',
  softer: '#F4F1EB',
  white: '#FFFFFF',
  accent: '#1D4E89',
  accentSoft: '#E8EFF8',
  warn: '#A8321C',
  warnSoft: '#FBEAE5',
  ok: '#1F6B45',
  okSoft: '#E4F1E8',
};

export const fonts = {
  regular: 'AtkinsonHyperlegible_400Regular',
  bold: 'AtkinsonHyperlegible_700Bold',
};

// Big by default. Seniors can't "pinch to zoom" an app.
export const size = {
  small: 17,
  body: 21,
  large: 26,
  title: 32,
};

export const radius = { sm: 14, md: 20, lg: 26 };

// A soft, barely-there shadow so cards lift off the page without looking busy.
export const shadow = { boxShadow: '0px 2px 12px rgba(26, 26, 24, 0.07)' } as const;
