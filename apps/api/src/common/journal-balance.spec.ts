import { assertBalanced, totals } from './journal-balance';

describe('journal-balance', () => {
  it('accepts a balanced two-line entry', () => {
    expect(() =>
      assertBalanced([
        { side: 'DEBIT', amount: '100.00' },
        { side: 'CREDIT', amount: '100.00' },
      ]),
    ).not.toThrow();
  });

  it('rejects an unbalanced entry', () => {
    expect(() =>
      assertBalanced([
        { side: 'DEBIT', amount: '100.00' },
        { side: 'CREDIT', amount: '90.00' },
      ]),
    ).toThrow(/Unbalanced/);
  });

  it('rejects a zero-amount entry', () => {
    expect(() =>
      assertBalanced([
        { side: 'DEBIT', amount: '0' },
        { side: 'CREDIT', amount: '0' },
      ]),
    ).toThrow(/greater than zero/);
  });

  it('sums mixed lines', () => {
    const result = totals([
      { side: 'DEBIT', amount: 60 },
      { side: 'DEBIT', amount: 40 },
      { side: 'CREDIT', amount: 100 },
    ]);
    expect(result.debit.toFixed(2)).toBe('100.00');
    expect(result.credit.toFixed(2)).toBe('100.00');
  });
});
