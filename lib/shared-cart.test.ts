import { describe, expect, it } from 'vitest';
import { decodeSharedCart, encodeSharedCart } from './shared-cart';

describe('shared cart link encoding', () => {
  it('round-trips products and offers', () => {
    const entries = [
      { p: 'abc123', q: 2 },
      { p: 'product1', q: 3, o: 'offer9' },
    ];
    const decoded = decodeSharedCart(encodeSharedCart(entries));
    expect(decoded).toEqual(entries);
  });

  it('clamps quantities and drops invalid entries', () => {
    const decoded = decodeSharedCart(
      encodeSharedCart([{ p: 'abc', q: 999 }, { p: '', q: 1 }, { p: 'x', q: -2 }] as any)
    );
    expect(decoded).toEqual([{ p: 'abc', q: 99 }, { p: 'x', q: 1 }]);
  });

  it('returns null for invalid tokens', () => {
    expect(decodeSharedCart('not-valid')).toBeNull();
    expect(decodeSharedCart('')).toBeNull();
  });
});
