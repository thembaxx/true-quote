const key = "truequote.household-counts";
export function householdCounts(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const { adults, children } = value as { adults: number; children: number };
  return Number.isInteger(adults) &&
    adults >= 1 &&
    adults <= 6 &&
    Number.isInteger(children) &&
    children >= 0 &&
    children <= 10
    ? { adults, children }
    : null;
}
export function readHousehold() {
  try {
    return householdCounts(JSON.parse(localStorage.getItem(key) ?? "null"));
  } catch {
    return null;
  }
}
export function rememberHousehold(value: unknown) {
  const counts = householdCounts(value);
  if (!counts) throw Error("Invalid household");
  localStorage.setItem(key, JSON.stringify(counts));
}
export function forgetHousehold() {
  localStorage.removeItem(key);
}
