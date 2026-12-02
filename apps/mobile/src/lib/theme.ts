// Visual esportivo e sóbrio, para corredores adultos: tinta escura, um laranja de destaque, mapa neutro.
export const theme = {
  bg: '#F3F4F6',
  surface: '#FFFFFF',
  surfaceAlt: '#ECEEF1',
  border: '#E3E5E9',
  text: '#14171C',
  textDim: '#5F6672',
  /** ações principais (botão escuro) */
  accent: '#14171C',
  accentSoft: '#ECEEF1',
  accentText: '#FFFFFF',
  /** laranja: correr, XP, conquista, destaque */
  run: '#FF5A1F',
  runDeep: '#D9420D',
  runSoft: '#FFF0EA',
  xp: '#FF5A1F',
  xpDeep: '#D9420D',
  xpSoft: '#FFE2D6',
  ok: '#13A05A',
  okSoft: '#E3F4EA',
  danger: '#D93636',
  warning: '#B26A00',
  info: '#2563EB',
  /** cabeçalhos escuros (perfil, resumo de conquista) */
  ink: '#14171C',
  shadow: '#14171C',
  radius: 14,
};

export const font = {
  /** números grandes e títulos em caixa alta */
  display: 'BarlowCondensed_700Bold',
  displayMedium: 'BarlowCondensed_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodyBold: 'Inter_600SemiBold',
  bodyBlack: 'Inter_700Bold',
};

/** Sem sombras: o visual usa bordas finas. Mantido para elementos que flutuam sobre o mapa. */
export const lift = (h = 6) => ({
  shadowColor: theme.shadow,
  shadowOpacity: 0.08,
  shadowRadius: h,
  shadowOffset: { width: 0, height: 1 },
  elevation: Math.max(1, Math.round(h / 3)),
});

// Mapa vetorial gratuito em tons neutros (OpenStreetMap via OpenFreeMap, sem chave de API).
export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/positron';
