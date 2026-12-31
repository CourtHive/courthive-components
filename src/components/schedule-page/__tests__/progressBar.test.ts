import { describe, it, expect } from 'vitest';

import { clampProgress } from '../ui/progressBar';

describe('clampProgress', () => {
  it('keeps a fraction in 0–1', () => {
    expect(clampProgress(0)).toBe(0);
    expect(clampProgress(0.42)).toBe(0.42);
    expect(clampProgress(1)).toBe(1);
  });

  it('clamps out-of-range values', () => {
    expect(clampProgress(1.7)).toBe(1);
    expect(clampProgress(-0.3)).toBe(0);
  });

  it('treats anything that is not a finite number as 0', () => {
    expect(clampProgress(Number.NaN)).toBe(0);
    expect(clampProgress(Number.POSITIVE_INFINITY)).toBe(0);
    expect(clampProgress(undefined)).toBe(0);
    expect(clampProgress('0.5')).toBe(0);
  });
});
