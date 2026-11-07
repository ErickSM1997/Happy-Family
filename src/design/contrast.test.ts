import { contrastChecks, contrastRatio, parseColor } from './contrast';
import { palettes } from './tokens';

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
