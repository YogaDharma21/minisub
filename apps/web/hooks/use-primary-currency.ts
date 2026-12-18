"use client"

import { useState, useEffect, useCallback } from "react"
import { useQuery, useMutation } from "convex/react"
import { useAuth } from "@clerk/nextjs"
import { api } from "@/convex/_generated/api"
import {
  fallbackRates,
  fetchExchangeRates,
  getStoredExchangeRates,
  setExchangeRatesCache,
} from "@/lib/currency"

const STORAGE_KEY = "minisub_primary_currency"
const CURRENCY_CHANGE_EVENT = "minisub_currency_changed"

export function usePrimaryCurrency() {
  const { isSignedIn } = useAuth()
  const userSettings = useQuery(api.userSettings.get, isSignedIn ? {} : "skip")
  const updateSettings = useMutation(api.userSettings.update)
  const convexRatesDoc = useQuery(
    api.exchangeRates.getLatest,
    isSignedIn ? { baseCurrency: "USD" } : "skip"
  )

  const [localCurrency, setLocalCurrency] = useState<string | null>(null)
  const [fetchedRates, setFetchedRates] = useState<Record<string, number>>(() => getStoredExchangeRates())
  const [fetchedRatesLoaded, setFetchedRatesLoaded] = useState(() => {
    const local = getStoredExchangeRates()
    return Boolean(local && Object.keys(local).length > 2)
  })

  // Trigger initial fallback fetch
  useEffect(() => {
    fetchExchangeRates().then((loadedRates) => {
      setFetchedRates(loadedRates)
      setFetchedRatesLoaded(true)
    })
  }, [])

  // Reactive sync when Convex exchangeRates cache updates
  useEffect(() => {
    if (convexRatesDoc?.rates) {
      setExchangeRatesCache(convexRatesDoc.rates, convexRatesDoc.updatedAt)
    }
  }, [convexRatesDoc])

  const rates = convexRatesDoc?.rates
    ? { ...fallbackRates, ...convexRatesDoc.rates }
    : fetchedRates

  const ratesLoaded = Boolean(convexRatesDoc?.rates) || fetchedRatesLoaded

  // Listen to cross-component and cross-tab currency changes
  useEffect(() => {
    const handleLocalChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ currency: string }>
      if (customEvent.detail?.currency) {
        setLocalCurrency(customEvent.detail.currency)
      }
    }

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        setLocalCurrency(e.newValue)
      }
    }

    window.addEventListener(CURRENCY_CHANGE_EVENT, handleLocalChange)
    window.addEventListener("storage", handleStorageChange)

    return () => {
      window.removeEventListener(CURRENCY_CHANGE_EVENT, handleLocalChange)
      window.removeEventListener("storage", handleStorageChange)
    }
  }, [])

  // Resolve active currency:
  // 1. localCurrency (if user explicitly selected during session or received event)
  // 2. userSettings?.primaryCurrency (from Convex database)
  // 3. localStorage (persisted browser preference)
  // 4. Default "IDR"
  let storedCurrency: string | null = null
  if (typeof window !== "undefined") {
    try {
      storedCurrency = localStorage.getItem(STORAGE_KEY)
    } catch {
      // ignore storage access errors
    }
  }

  const primaryCurrency =
    localCurrency || userSettings?.primaryCurrency || storedCurrency || "IDR"

  const setPrimaryCurrency = useCallback(
    async (newCurrency: string) => {
      if (!newCurrency) return
      setLocalCurrency(newCurrency)

      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(STORAGE_KEY, newCurrency)
        } catch {
          // ignore storage access errors
        }
        window.dispatchEvent(
          new CustomEvent(CURRENCY_CHANGE_EVENT, { detail: { currency: newCurrency } })
        )
      }

      if (isSignedIn) {
        try {
          await updateSettings({ primaryCurrency: newCurrency })
        } catch (err) {
          console.warn("Could not persist primary currency to Convex backend:", err)
        }
      }
    },
    [isSignedIn, updateSettings]
  )

  return {
    primaryCurrency,
    setPrimaryCurrency,
    rates,
    ratesLoaded,
  }
}
