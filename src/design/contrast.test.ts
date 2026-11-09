import { contrastChecks, contrastRatio, parseColor } from './contrast';
import { categoryColors, palettes } from './tokens';

test('contrastRatio matches the WCAG reference values', () => {
  expect(contrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
  expect(contrastRatio([119, 119, 119], [255, 255, 255])).toBeCloseTo(4.48, 2);
  expect(parseColor('rgba(10, 20, 30, 0.5)')).toEqual([10, 20, 30, 0.5]);
});

test.each(['light', 'dark'] as const)(
  'every text/background pair in both themes meets AA (4.5:1 body, 3:1 large) — %s',
  (scheme) => {
    const failures = contrastChecks(palettes[scheme])
      .filter((c) => c.ratio < c.minimum)
      .map((c) => `${c.name}: ${c.ratio.toFixed(2)} < ${c.minimum}`);
    expect(failures).toEqual([]);
  },
);

test.each(['light', 'dark'] as const)('cores das categorias: texto legível no fundo e nos cartões — %s', (scheme) => {
  const failures: string[] = [];
  for (const [name, { ink }] of Object.entries(categoryColors[scheme])) {
    for (const bg of [palettes[scheme].bg, palettes[scheme].surface]) {
      const rgb = (color: string) => parseColor(color).slice(0, 3) as [number, number, number];
      const ratio = contrastRatio(rgb(ink), rgb(bg));
      if (ratio < 4.5) failures.push(`${name} ${ink} sobre ${bg}: ${ratio.toFixed(2)}`);
    }
  }
  expect(failures).toEqual([]);
});
