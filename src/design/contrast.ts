import type { Palette } from './tokens';

type RGB = [number, number, number];
type RGBA = [number, number, number, number];

/** Lê "#RRGGBB" ou "rgba(r, g, b, a)". */
export function parseColor(color: string): RGBA {
  const value = color.trim();
  if (value.startsWith('#')) {
    const hex = value.slice(1);
    if (hex.length !== 6) throw new Error(`cor inválida: ${color}`);
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(1) as RGBA;
  }
  const match = value.match(/^rgba?\(([^)]+)\)$/);
  if (!match?.[1]) throw new Error(`cor inválida: ${color}`);
  const parts = match[1].split(',').map((p) => Number(p.trim()));
  const [r = 0, g = 0, b = 0, a = 1] = parts;
  return [r, g, b, a];
}

/** Cor resultante de `top` (com transparência) sobre `bottom` (opaca). */
export function composite(top: string, bottom: RGB): RGB {
  const [r, g, b, a] = parseColor(top);
  return [r * a + bottom[0] * (1 - a), g * a + bottom[1] * (1 - a), b * a + bottom[2] * (1 - a)];
}

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance([r, g, b]: RGB): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(foreground: RGB, background: RGB): number {
  const [hi, lo] = [luminance(foreground), luminance(background)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const opaque = (color: string): RGB => {
  const [r, g, b] = parseColor(color);
  return [r, g, b];
};

/**
 * Fundos reais onde o texto aparece: o fundo puro, o vidro sobre ele e o vidro sobre
 * o centro de cada brilho (o pior caso), além da superfície opaca.
 */
export function textBackgrounds(p: Palette): Record<string, RGB> {
  const bg = opaque(p.bg);
  const glowA = composite(p.bgGlowA, bg);
  const glowB = composite(p.bgGlowB, bg);
  return {
    bg,
    glass: composite(p.glass, bg),
    glowA,
    glowB,
    glassOnGlowA: composite(p.glass, glowA),
    glassOnGlowB: composite(p.glass, glowB),
    surface: opaque(p.surface),
  };
}

export type ContrastCheck = {
  name: string;
  ratio: number;
  minimum: number;
};

/** Todos os pares texto/fundo do tema, com o mínimo exigido (AA: 4,5 para texto comum). */
export function contrastChecks(p: Palette): ContrastCheck[] {
  const checks: ContrastCheck[] = [];
  const backgrounds = textBackgrounds(p);
  const inks: Record<string, string> = {
    text: p.text,
    textMuted: p.textMuted,
    accentInk: p.accentInk,
    danger: p.danger,
    success: p.success,
    person1Ink: p.person1Ink,
    person2Ink: p.person2Ink,
  };
  for (const [inkName, ink] of Object.entries(inks)) {
    for (const [bgName, background] of Object.entries(backgrounds)) {
      checks.push({ name: `${inkName} on ${bgName}`, ratio: contrastRatio(opaque(ink), background), minimum: 4.5 });
    }
  }
  checks.push({ name: 'onAccent on accent', ratio: contrastRatio(opaque(p.onAccent), opaque(p.accent)), minimum: 4.5 });
  checks.push({
    name: 'onAccent on accentPressed',
    ratio: contrastRatio(opaque(p.onAccent), opaque(p.accentPressed)),
    minimum: 4.5,
  });
  checks.push({ name: 'onDanger on danger', ratio: contrastRatio(opaque(p.onDanger), opaque(p.danger)), minimum: 4.5 });
  return checks;
}
