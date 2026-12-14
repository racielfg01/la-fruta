import { describe, it, expect } from 'vitest';
import { currencySavingForItems, cupSaving, productSavingCup, formatCupAmount } from './usd-saving';

describe('currencySavingForItems', () => {
  it('calcula ahorro por descuento de moneda sobre precio con margen', () => {
    // base 1000, margen 20% => 1200 CUP; USD descuento 6% => 1128
    const r = currencySavingForItems(
      [{ basePriceCup: 1000, quantity: 1, marginPct: 20 }],
      { fromDiscountPercent: 0, toDiscountPercent: 6 }
    );
    expect(r.totalWithMarginCup).toBe(1200);
    expect(r.totalWithoutMarginCup).toBe(1128);
    expect(r.savingCup).toBe(72);
    expect(r.savingPct).toBe(6);
  });

  it('sin descuento no hay ahorro', () => {
    const r = currencySavingForItems(
      [{ basePriceCup: 1000, quantity: 1, marginPct: 20 }],
      { fromDiscountPercent: 0, toDiscountPercent: 0 }
    );
    expect(r.totalWithMarginCup).toBe(1200);
    expect(r.totalWithoutMarginCup).toBe(1200);
    expect(r.savingCup).toBe(0);
    expect(r.savingPct).toBe(0);
  });

  it('el envio no lleva descuento y no forma parte del ahorro', () => {
    const r = currencySavingForItems(
      [{ basePriceCup: 1000, quantity: 1, marginPct: 20 }],
      { deliveryFeeCup: 300, fromDiscountPercent: 0, toDiscountPercent: 6 }
    );
    expect(r.totalWithMarginCup).toBe(1500);
    expect(r.totalWithoutMarginCup).toBe(1428);
    expect(r.savingCup).toBe(72);
  });

  it('suma productos con margenes distintos', () => {
    const r = currencySavingForItems(
      [
        { basePriceCup: 1000, quantity: 2, marginPct: 20 }, // 2400 CUP, 6% => 2256
        { basePriceCup: 500, quantity: 1, marginPct: 0 },    // 500 CUP, 6% => 470
      ],
      { fromDiscountPercent: 0, toDiscountPercent: 6 }
    );
    expect(r.totalWithMarginCup).toBe(2900);
    expect(r.totalWithoutMarginCup).toBe(2726);
    expect(r.savingCup).toBe(174);
  });

  it('no rompe con valores negativos o NaN', () => {
    const r = currencySavingForItems(
      [{ basePriceCup: -100, quantity: 1, marginPct: -20 }],
      { deliveryFeeCup: NaN, fromDiscountPercent: NaN, toDiscountPercent: 200 }
    );
    expect(r.totalWithMarginCup).toBe(0);
    expect(r.totalWithoutMarginCup).toBe(0);
    expect(r.savingCup).toBe(0);
  });
});

describe('cupSaving', () => {
  it('conveniencia para un subtotal', () => {
    const r = cupSaving({ itemsSubtotalCup: 1000, marginPct: 20, fromDiscountPercent: 0, toDiscountPercent: 10 });
    expect(r.totalWithMarginCup).toBe(1200);
    expect(r.totalWithoutMarginCup).toBe(1080);
    expect(r.savingCup).toBe(120);
  });
});

describe('productSavingCup', () => {
  it('devuelve la diferencia por descuento de moneda', () => {
    expect(productSavingCup(1000, 20, 6)).toBe(72);
    expect(productSavingCup(1000, 20, 0)).toBe(0);
  });
});

describe('formatCupAmount', () => {
  it('agrupa miles con espacio y redondea', () => {
    expect(formatCupAmount(1250.4)).toBe('1 250 CUP');
    expect(formatCupAmount(999)).toBe('999 CUP');
    expect(formatCupAmount(125000)).toBe('125 000 CUP');
  });

  it('redondea a entero', () => {
    expect(formatCupAmount(89.6)).toBe('90 CUP');
  });
});
