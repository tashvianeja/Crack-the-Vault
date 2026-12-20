import { describe, expect, it } from 'vitest';
import { contrastPairs, contrastRatio, palette } from '@/config/theme';

describe('colour contrast (WCAG 2.2 AA)', () => {
  it.each(contrastPairs)('%s on %s meets %d:1', (fg, bg, min) => {
    expect(contrastRatio(palette[fg], palette[bg])).toBeGreaterThanOrEqual(min);
  });

  it('computes known ratios', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 0);
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 5);
  });
});
