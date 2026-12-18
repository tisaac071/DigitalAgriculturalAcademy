export function formatPrice(priceCents: number, currency = "UGX") {
  if (priceCents === 0) return "Free";
  return new Intl.NumberFormat("en-UG", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(priceCents / 100);
}

type ExchangeRateResponse = {
  result: string;
  rates: Record<string, unknown>;
};

function isExchangeRateResponse(value: unknown): value is ExchangeRateResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "result" in value &&
    value.result === "success" &&
    "rates" in value &&
    typeof value.rates === "object" &&
    value.rates !== null
  );
}

export async function formatCoursePrice(priceCents: number, currency = "UGX") {
  const primaryPrice = formatPrice(priceCents, currency);
  const code = currency.toUpperCase();
  if (priceCents === 0 || code === "USD") return primaryPrice;

  try {
    const response = await fetch("https://open.er-api.com/v6/latest/USD", {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw new Error(`Exchange-rate service returned ${response.status}`);
    const payload: unknown = await response.json();
    if (!isExchangeRateResponse(payload)) throw new Error("Exchange-rate service returned an invalid response");
    const currencyPerUsd = payload.rates[code];
    if (typeof currencyPerUsd !== "number" || !Number.isFinite(currencyPerUsd) || currencyPerUsd <= 0) {
      throw new Error(`Exchange rate unavailable for ${code}`);
    }

    const usdEquivalent = (priceCents / 100) / currencyPerUsd;
    const formattedUsd = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      currencyDisplay: "code",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(usdEquivalent);
    return `${primaryPrice} (≈ ${formattedUsd})`;
  } catch (error) {
    console.error("Could not retrieve the course-price USD exchange rate.", error);
    return `${primaryPrice} (USD equivalent unavailable)`;
  }
}

export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (!hours) return `${remainder} min`;
  return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
}
