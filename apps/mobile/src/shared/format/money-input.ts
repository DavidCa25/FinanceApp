import { Money } from '@nido/domain';

/** Texto tecleado («1,250.50») a dinero positivo; nulo si no es un monto válido. */
export const moneyFromInput = (text: string): Money | null => {
  const money = Money.fromPesos(Number(text.replace(/[$,\s]/g, '')));
  return money.ok && money.value.cents > 0 ? money.value : null;
};
