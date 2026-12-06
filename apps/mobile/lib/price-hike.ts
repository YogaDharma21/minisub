export interface PriceHistoryEntry {
  price: number
  currency: string
  changedAt: string
}

export interface PriceHikeResult {
  hasPriceHike: boolean
  priceHikeDiff: number
}

export function calculatePriceHike(
  sub:
    | {
        price: number
        currency: string
        priceHistory?: PriceHistoryEntry[]
      }
    | null
    | undefined
): PriceHikeResult {
  if (!sub) {
    return { hasPriceHike: false, priceHikeDiff: 0 }
  }

  const priceHistory = sub.priceHistory || []
  const originalPriceEntry = priceHistory[0]
  const sameCurrency =
    !sub.currency ||
    !originalPriceEntry?.currency ||
    sub.currency === originalPriceEntry.currency

  const hasPriceHike = Boolean(
    originalPriceEntry &&
      priceHistory.length > 1 &&
      originalPriceEntry.price > 0 &&
      sameCurrency &&
      sub.price > originalPriceEntry.price
  )
  const priceHikeDiff = hasPriceHike
    ? Math.round(
        ((sub.price - originalPriceEntry.price) / originalPriceEntry.price) *
          100
      )
    : 0

  return { hasPriceHike, priceHikeDiff }
}
