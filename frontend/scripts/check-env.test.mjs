import { describe, expect, it } from 'vitest';
import { compareEnv } from './check-env.mjs';

describe('compareEnv', () => {
  const sample = { API_URL: '', FEATURE_ON: false };

  it('accepts the same keys and types, empty values included', () => {
    expect(compareEnv(sample, { API_URL: '', FEATURE_ON: true })).toEqual({
      missing: [],
      wrongType: [],
      extra: [],
    });
  });

  it('names a missing key', () => {
    expect(compareEnv(sample, { FEATURE_ON: true }).missing).toEqual(['API_URL']);
  });

  it('names a key whose value has another type than in the sample', () => {
    expect(compareEnv(sample, { API_URL: '', FEATURE_ON: 'yes' }).wrongType).toEqual([
      'FEATURE_ON (boolean expected, string found)',
    ]);
  });

  it('reports extra keys without failing on them', () => {
    const result = compareEnv(sample, { API_URL: '', FEATURE_ON: true, OLD: '' });
    expect(result).toEqual({ missing: [], wrongType: [], extra: ['OLD'] });
  });
});
