import {
  amortizedPaymentCents,
  monthlyInterestCents,
  MAX_SCHEDULE_MONTHS,
  toZar,
  type BalancePoint,
} from "./money";

type Agreement = {
  principal: number;
  rate: number;
  months: number;
  service: number;
  initiation: number;
  financeFee: boolean;
  life: { kind: "balance" | "fixed"; cents: number };
};

/** All money in cents. A balance premium is cents per R1,000 of opening
 * principal, rounded separately each period. The last payment clears residue. */
export function loanSchedule(a: Agreement) {
  if (
    !Number.isInteger(a.months) ||
    a.months < 1 ||
    a.months > MAX_SCHEDULE_MONTHS ||
    !Number.isFinite(a.rate) ||
    a.rate < 0 ||
    a.rate > 100 ||
    a.principal <= 0 ||
    ![a.principal, a.initiation, a.service, a.life.cents].every(
      (x) => Number.isSafeInteger(x) && x >= 0 && x <= 1e10,
    )
  )
    throw Error("Check the agreement amounts, rate and term.");
  const financed = a.principal + (a.financeFee ? a.initiation : 0);
  const upfront = a.financeFee ? 0 : a.initiation;
  const payment = amortizedPaymentCents(financed, a.rate, a.months);
  let balance = financed,
    total = upfront,
    firstYear = upfront,
    interest = 0,
    serviceTotal = 0,
    cover = 0,
    first = 0,
    last = 0,
    firstCover = 0;
  const trend: BalancePoint[] = [{ label: "Month 0", balanceZar: toZar(balance) }];
  const step = Math.ceil(a.months / 8);
  for (let month = 1; month <= a.months; month++) {
    const charge = monthlyInterestCents(balance, a.rate);
    const premium =
      a.life.kind === "fixed"
        ? a.life.cents
        : Number((BigInt(balance) * BigInt(a.life.cents) + 50000n) / 100000n);
    const instalment = month === a.months ? balance + charge : Math.min(payment, balance + charge);
    balance += charge - instalment;
    last = instalment + premium + a.service;
    if (month === 1) {
      first = last;
      firstCover = premium;
    }
    interest += charge;
    serviceTotal += a.service;
    cover += premium;
    total += last;
    if (month <= 12) firstYear += last;
    if (month % step === 0 || balance === 0)
      trend.push({ label: "Month " + month, balanceZar: toZar(balance) });
    if (balance === 0) break;
  }
  return {
    payment,
    first,
    last,
    firstCover,
    total,
    interest,
    cover,
    serviceTotal,
    firstYear,
    trend,
    financed,
    upfront,
  };
}
