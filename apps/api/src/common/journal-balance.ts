import { assertNever } from './assert-never';

export type BalanceSide = 'DEBIT' | 'CREDIT';

export type BalanceLine = {
  side: BalanceSide;
  amount: string | number;
};

function toCents(value: string | number): number {
  return Math.round(Number(value) * 100);
}

export function totals(lines: BalanceLine[]): { debit: number; credit: number } {
  let debit = 0;
  let credit = 0;
  for (const line of lines) {
    const cents = toCents(line.amount);
    switch (line.side) {
      case 'DEBIT':
        debit += cents;
        break;
      case 'CREDIT':
        credit += cents;
        break;
      default:
        assertNever(line.side);
    }
  }
  return { debit: debit / 100, credit: credit / 100 };
}

export class UnbalancedJournalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnbalancedJournalError';
  }
}

export function assertBalanced(lines: BalanceLine[]): void {
  if (lines.length < 2) {
    throw new UnbalancedJournalError('Journal must have at least two lines');
  }
  const { debit, credit } = totals(lines);
  if (Math.round(debit * 100) !== Math.round(credit * 100)) {
    throw new UnbalancedJournalError(
      `Unbalanced journal: debit ${debit.toFixed(2)} != credit ${credit.toFixed(2)}`,
    );
  }
  if (debit <= 0) {
    throw new UnbalancedJournalError('Journal amount must be greater than zero');
  }
}
