import { describe, expect, it } from 'vitest';
import { formatOvers, getRunsBucket, scorePredictionBucket } from '@krikbuzz/shared';

describe('Frontend shared cricket helpers', () => {
  it('formats overs accurately', () => {
    expect(formatOvers(27)).toBe('4.3');
  });

  it('scores predictions consistently', () => {
    expect(scorePredictionBucket('6-10', getRunsBucket(8))).toBe(10);
    expect(scorePredictionBucket('6-10', getRunsBucket(15))).toBe(3);
    expect(scorePredictionBucket('0-5', getRunsBucket(15))).toBe(0);
  });
});
