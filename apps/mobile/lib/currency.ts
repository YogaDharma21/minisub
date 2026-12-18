import AsyncStorage from "@react-native-async-storage/async-storage"
import { getSymbol } from "@/constants/currencies"

// Fallback rates relative to USD (1 USD = X target currency)
export const fallbackRates: Record<string, number> = {
  USD: 1,
  IDR: 16200.0,
}

let cachedRates: Record<string, number> = { ...fallbackRates }
let lastFetchTime = 0

export async function getStoredExchangeRates(): Promise<Record<string, number>> {
  try {
    const cached = await AsyncStorage.getItem("minisub_exchange_rates")
    if (cached) {
      const parsed = JSON.parse(cached)
      if (parsed.rates) {
        cachedRates = { ...fallbackRates, ...parsed.rates }
        lastFetchTime = parsed.timestamp || 0
        return cachedRates
      }
    }
  } catch {
    // Ignore AsyncStorage read errors
  }
  return cachedRates
}

export async function setExchangeRatesCache(
  rates: Record<string, number>,
  timestamp: number = Date.now()
): Promise<Record<string, number>> {
  cachedRates = { ...fallbackRates, ...rates }
  lastFetchTime = timestamp
  try {
    await AsyncStorage.setItem(
      "minisub_exchange_rates",
      JSON.stringify({ rates: cachedRates, timestamp: lastFetchTime })
    )
  } catch {
    // Ignore AsyncStorage write errors
  }
  return cachedRates
}

export async function fetchExchangeRates(): Promise<Record<string, number>> {
  try {
    const cached = await AsyncStorage.getItem("minisub_exchange_rates")
    if (cached) {
      const parsed = JSON.parse(cached)
      if (Date.now() - parsed.timestamp < 12 * 60 * 60 * 1000 && parsed.rates) {
        cachedRates = { ...fallbackRates, ...parsed.rates }
        lastFetchTime = parsed.timestamp
        return cachedRates
      }
    }
  } catch {
    // Ignore AsyncStorage read errors
  }

  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD")
    if (res.ok) {
      const data = await res.json()
      if (data && data.rates) {
        cachedRates = { ...fallbackRates, ...data.rates }
        lastFetchTime = Date.now()
        await AsyncStorage.setItem(
          "minisub_exchange_rates",
          JSON.stringify({ rates: cachedRates, timestamp: lastFetchTime })
        )
        return cachedRates
      }
    }
  } catch {
    // Try secondary endpoint
  }

  try {
    const res = await fetch("https://api.exchangerate-api.com/v4/latest/USD")
    if (res.ok) {
      const data = await res.json()
      if (data && data.rates) {
        cachedRates = { ...fallbackRates, ...data.rates }
        lastFetchTime = Date.now()
        await AsyncStorage.setItem(
          "minisub_exchange_rates",
          JSON.stringify({ rates: cachedRates, timestamp: lastFetchTime })
        )
        return cachedRates
      }
    }
  } catch {
    // Fallback to static rates
  }

  return cachedRates
}

export function getExchangeRates(): Record<string, number> {
  return cachedRates
}

export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  rates: Record<string, number> = cachedRates
): number {
  if (!amount || isNaN(amount)) return 0
  const from = (fromCurrency || "USD").toUpperCase()
  const to = (toCurrency || "IDR").toUpperCase()

  if (from === to) return amount

  const fromRate = rates[from] || fallbackRates[from] || 1
  const toRate = rates[to] || fallbackRates[to] || 1

  // Convert to USD first, then to target currency
  const amountInUSD = amount / fromRate
  return amountInUSD * toRate
}

export function formatCurrencyAmount(
  amount: number,
  currency: string
): string {
  const symbol = getSymbol(currency)
  const curr = (currency || "USD").toUpperCase()

  if (curr === "IDR" || curr === "VND" || curr === "KRW" || curr === "JPY") {
    // Whole number style formatting for currencies like IDR / JPY
    return `${symbol}${Math.round(amount).toLocaleString("id-ID")}`
  }

  return `${symbol}${amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function convertAndFormat(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  rates: Record<string, number> = cachedRates
): string {
  const converted = convertCurrency(amount, fromCurrency, toCurrency, rates)
  return formatCurrencyAmount(converted, toCurrency)
}

export function formatCycleLabel(cycle?: string): string {
  const c = (cycle || "").toLowerCase()
  if (c === "monthly" || c === "month") return "per month"
  if (c === "yearly" || c === "year") return "per year"
  if (c === "weekly" || c === "week") return "per week"
  if (c === "daily" || c === "day") return "per day"
  if (c === "quarterly") return "per quarter"
  if (c === "semi-annual") return "per 6 mo"
  if (c === "none" || !c) return "one-time"
  return `per ${c}`
}

