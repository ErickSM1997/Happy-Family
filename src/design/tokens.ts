/**
 * Identidade visual — "duas luzes".
 * Cada pessoa do casal é uma luz quente com a própria cor (mel e amora). No escuro, os dois
 * brilhos do fundo são as duas pessoas; o coral de destaque é a cor em que as duas se misturam.
 */

export type ColorScheme = 'light' | 'dark';

export type Palette = {
  /** Fundo da tela. */
  bg: string;
  /** Brilhos do fundo: a luz da pessoa 1 e a da pessoa 2. */
  bgGlowA: string;
  bgGlowB: string;
  /** Cartões de vidro: preenchimento translúcido, borda clara de 1 px e reflexo no topo. */
  glass: string;
  glassBorder: string;
  glassHighlight: string;
  /** Superfície opaca (campos, folhas). */
  surface: string;
  surfaceBorder: string;
  text: string;
  textMuted: string;
  /** Destaque (preenchimento de botões) e o texto que vai sobre ele. */
  accent: string;
  accentPressed: string;
  onAccent: string;
  /** Destaque usado como texto ou ícone sobre o fundo. */
  accentInk: string;
  danger: string;
  onDanger: string;
  success: string;
  /** Cor de cada pessoa (preenchimentos) e a versão legível como texto. */
  person1: string;
  person2: string;
  person1Ink: string;
  person2Ink: string;
  separator: string;
  overlay: string;
  skeleton: string;
  focus: string;
};

export const palettes: Record<ColorScheme, Palette> = {
  dark: {
    bg: '#16100D',
    bgGlowA: 'rgba(244, 182, 81, 0.24)',
    bgGlowB: 'rgba(242, 141, 170, 0.22)',
    glass: 'rgba(255, 236, 222, 0.07)',
    glassBorder: 'rgba(255, 236, 222, 0.14)',
    glassHighlight: 'rgba(255, 244, 236, 0.10)',
    surface: '#221915',
    surfaceBorder: 'rgba(255, 236, 222, 0.16)',
    text: '#FBEFE5',
    textMuted: '#D0BBAD',
    accent: '#FF8C70',
    accentPressed: '#F27859',
    onAccent: '#2A130B',
    accentInk: '#FFAD97',
    danger: '#FFA69E',
    onDanger: '#2A0D0A',
    success: '#8FD9AB',
    person1: '#F4B651',
    person2: '#F28DAA',
    person1Ink: '#F6C26F',
    person2Ink: '#F8AAC1',
    separator: 'rgba(255, 236, 222, 0.10)',
    overlay: 'rgba(10, 6, 4, 0.60)',
    skeleton: 'rgba(255, 236, 222, 0.08)',
    focus: '#FFD3C4',
  },
  light: {
    bg: '#FBF3EA',
    bgGlowA: 'rgba(240, 166, 60, 0.26)',
    bgGlowB: 'rgba(231, 119, 154, 0.22)',
    glass: 'rgba(255, 255, 255, 0.62)',
    glassBorder: 'rgba(255, 255, 255, 0.90)',
    glassHighlight: 'rgba(255, 255, 255, 0.50)',
    surface: '#FFFAF5',
    surfaceBorder: 'rgba(91, 58, 40, 0.14)',
    text: '#2B1A14',
    textMuted: '#6B5144',
    accent: '#F27B5E',
    accentPressed: '#E46A4C',
    onAccent: '#2B1209',
    accentInk: '#9C3B24',
    danger: '#B42318',
    onDanger: '#FFFFFF',
    success: '#22703F',
    person1: '#E9962B',
    person2: '#DD6B90',
    person1Ink: '#8C5600',
    person2Ink: '#A3375E',
    separator: 'rgba(91, 58, 40, 0.10)',
    overlay: 'rgba(43, 26, 20, 0.35)',
    skeleton: 'rgba(91, 58, 40, 0.08)',
    focus: '#9C3B24',
  },
};

/** Fontes livres: Fraunces (serifada calorosa) nos títulos e números; Source Sans 3 no texto. */
export const fontFamilies = {
  serif: 'Fraunces_600SemiBold',
  serifRegular: 'Fraunces_400Regular',
  sans: 'SourceSans3_400Regular',
  sansSemibold: 'SourceSans3_600SemiBold',
  sansBold: 'SourceSans3_700Bold',
} as const;

export type TypeStyle = {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
};

/** Escala tipográfica: corpo em 17 pt; títulos na serifada, entrelinha mais justa. */
export const typeScale = {
  hero: { fontFamily: fontFamilies.serif, fontSize: 64, lineHeight: 70, letterSpacing: -1 },
  display: { fontFamily: fontFamilies.serif, fontSize: 40, lineHeight: 46, letterSpacing: -0.5 },
  title1: { fontFamily: fontFamilies.serif, fontSize: 30, lineHeight: 36, letterSpacing: -0.3 },
  title2: { fontFamily: fontFamilies.serif, fontSize: 24, lineHeight: 30 },
  title3: { fontFamily: fontFamilies.serif, fontSize: 21, lineHeight: 26 },
  headline: { fontFamily: fontFamilies.sansSemibold, fontSize: 17, lineHeight: 24 },
  body: { fontFamily: fontFamilies.sans, fontSize: 17, lineHeight: 25 },
  callout: { fontFamily: fontFamilies.sans, fontSize: 16, lineHeight: 23 },
  subhead: { fontFamily: fontFamilies.sans, fontSize: 15, lineHeight: 21 },
  footnote: { fontFamily: fontFamilies.sans, fontSize: 14, lineHeight: 19 },
  caption: { fontFamily: fontFamilies.sans, fontSize: 13, lineHeight: 17 },
  button: { fontFamily: fontFamilies.sansSemibold, fontSize: 17, lineHeight: 22 },
} satisfies Record<string, TypeStyle>;

export type TypeVariant = keyof typeof typeScale;

/** Variantes grandes o bastante para contraste 3:1 (WCAG: 18 pt, ou 14 pt em negrito). */
export const LARGE_TEXT_VARIANTS: readonly TypeVariant[] = ['hero', 'display', 'title1', 'title2', 'title3'];

export const space = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
  /** Margem lateral das telas. */
  gutter: 20,
} as const;

/** Hierarquia de cantos: folhas > cartões > linhas > campos; botões em pílula. */
export const radius = {
  field: 16,
  row: 20,
  card: 24,
  sheet: 28,
  pill: 999,
} as const;

export const shadows: Record<ColorScheme, { card: string; raised: string }> = {
  dark: {
    card: '0px 12px 32px rgba(0, 0, 0, 0.45)',
    raised: '0px 18px 40px rgba(0, 0, 0, 0.55)',
  },
  light: {
    card: '0px 10px 30px rgba(122, 74, 42, 0.12)',
    raised: '0px 16px 40px rgba(122, 74, 42, 0.18)',
  },
};

/** Alvo de toque mínimo (pt). */
export const MIN_TOUCH = 44;

export const sizes = {
  buttonHeight: 54,
  fieldHeight: 54,
  rowHeight: 60,
  iconButton: 44,
  icon: 22,
} as const;

export type CategoryColorKey = 'coral' | 'amber' | 'rose' | 'plum' | 'sky' | 'teal' | 'olive' | 'slate';

/** Cores das categorias da agenda (e dos desejos): `fill` em pontos e barras, `ink` em texto. */
export const categoryColors: Record<ColorScheme, Record<CategoryColorKey, { fill: string; ink: string }>> = {
  dark: {
    coral: { fill: '#FF8C70', ink: '#FFAD97' },
    amber: { fill: '#F4B651', ink: '#F6C26F' },
    rose: { fill: '#F28DAA', ink: '#F8AAC1' },
    plum: { fill: '#C49BE8', ink: '#D3B4F0' },
    sky: { fill: '#7FB8F0', ink: '#9DCAF5' },
    teal: { fill: '#5CC8B4', ink: '#7DD6C5' },
    olive: { fill: '#B5C46A', ink: '#C6D28A' },
    slate: { fill: '#A9B4C2', ink: '#BFC8D3' },
  },
  light: {
    coral: { fill: '#E8694B', ink: '#A9402A' },
    amber: { fill: '#D9902A', ink: '#8C5600' },
    rose: { fill: '#D45C84', ink: '#A3375E' },
    plum: { fill: '#9B6BC8', ink: '#6F3FA0' },
    sky: { fill: '#3D8FD6', ink: '#1F5F9E' },
    teal: { fill: '#2A9C88', ink: '#1B6E5F' },
    olive: { fill: '#7F8F2E', ink: '#556018' },
    slate: { fill: '#6E7B8C', ink: '#4A5563' },
  },
};
