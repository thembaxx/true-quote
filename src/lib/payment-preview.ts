import type { InlineOffer } from "./inline-result";
import {
  monthlyInterestCents,
  amortizedPaymentCents,
  scheduleTotalCents,
  toCents,
  toZar,
} from "./engine/money";
import { metricValue } from "./decision-lab";
export function paymentPreview(o: InlineOffer, months: number, extra: number, rateChange: number) {
  if (
    o.category !== "credit" ||
    o.productId.endsWith("-credit-card") ||
    !Number.isInteger(months) ||
    months < 1 ||
    months > 360 ||
    !Number.isFinite(extra) ||
    extra < 0 ||
    extra > 1e8 ||
    !Number.isFinite(rateChange) ||
    Math.abs(rateChange) > 10
  )
    return null;
  const home = o.productId.endsWith("-home-loan");
  const service = metricValue(o, home ? "monthlyFeeZar" : "monthlyServiceFeeZar");
  // The baseline total must reconcile below before an excluded premium can be treated as zero.
  const cover = home ? 0 : (metricValue(o, "monthlyCreditLifeZar") ?? 0);
  const upfront = home ? 0 : metricValue(o, "initiationFeeZar");
  const repay = metricValue(o, "totalRepayableZar"),
    cost = metricValue(o, "totalCostZar"),
    rate = metricValue(o, "annualRatePct");
  if (
    service === null ||
    upfront === null ||
    repay === null ||
    cost === null ||
    rate === null ||
    rate + rateChange < 0 ||
    rate > 100
  )
    return null;
  const principal = toCents(repay) - toCents(cost);
  const fees = toCents(service) + toCents(cover);
  const base = amortizedPaymentCents(principal, rate, months) + fees;
  if (
    principal <= 0 ||
    principal > 1e10 ||
    base !== toCents(o.monthlyZar) ||
    scheduleTotalCents(principal, rate, base, months, fees) + toCents(upfront) !== toCents(repay)
  )
    return null;
  const adjusted = rate + rateChange;
  const payment = amortizedPaymentCents(principal, adjusted, months) + fees + toCents(extra);
  const schedule = [];
  let balance = principal,
    total = toCents(upfront);
  for (let month = 1; month <= months && balance > 0; month++) {
    const interest = monthlyInterestCents(balance, adjusted);
    const due = balance + interest + fees;
    const paid = month === months ? due : Math.min(payment, due);
    balance = due - paid;
    total += paid;
    schedule.push({
      month,
      paid: toZar(paid),
      interest: toZar(interest),
      principal: toZar(paid - interest - fees),
      balance: toZar(balance),
    });
  }
  if (total !== scheduleTotalCents(principal, adjusted, payment, months, fees) + toCents(upfront))
    return null;
  return {
    schedule,
    principal: toZar(principal),
    fees: toZar(fees),
    upfront,
    total: toZar(total),
    difference: toZar(total - toCents(repay)),
    rate: adjusted,
  };
}
