import { Prisma } from '../generated/prisma/client';

export type MoneyInput = Prisma.Decimal | number | string;

export function dec(value: MoneyInput = 0): Prisma.Decimal {
  return new Prisma.Decimal(value);
}

export function money(value: MoneyInput): string {
  return dec(value).toFixed(2);
}

export function qty(value: MoneyInput): string {
  return dec(value).toFixed(4);
}

export function sum(values: MoneyInput[]): Prisma.Decimal {
  return values.reduce<Prisma.Decimal>((acc, v) => acc.add(dec(v)), dec(0));
}
