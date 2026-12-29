import { useState, useMemo } from "react"
import { useQuery } from "convex/react"
import { useAuth } from "@clerk/clerk-react"
import { api } from "@/convex/_generated/api"
import { Input } from "@/components/ui/input"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { convertCurrency, formatCurrencyAmount } from "@/lib/currency"
import { differenceInDays } from "date-fns"

export type StatusFilter = "active" | "due_soon" | "trial" | "canceled" | "all"

interface SubscriptionsViewProps {
  onSelectSubscription: (id: string) => void
  onNavigate?: (view: string) => void
  onAddSubscription?: () => void
}

export function SubscriptionsView({
  onSelectSubscription,
  onNavigate,
  onAddSubscription,
}: SubscriptionsViewProps) {
  const { isSignedIn } = useAuth()
  const { primaryCurrency, rates } = usePrimaryCurrency()
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active")
  const [searchQuery, setSearchQuery] = useState("")

  const subscriptions = useQuery(
    api.subscriptions.list,
    isSignedIn ? {} : "skip"
  )
  const userSettings = useQuery(
    api.userSettings.get,
    isSignedIn ? {} : "skip"
  )

  const activeSubs = useMemo(() => {
    if (!subscriptions) return []
    return subscriptions.filter((s) => s.isActive !== false)
  }, [subscriptions])

  const { totalMonthly, totalYearly } = useMemo(() => {
    if (!activeSubs.length) {
      return { totalMonthly: 0, totalYearly: 0 }
    }

    let monthlySum = 0
    activeSubs.forEach((sub) => {
      const cycle = (sub.cycle || "monthly").toLowerCase()
      let nativeMonthly = sub.price
      if (cycle === "quarterly") nativeMonthly = sub.price / 3
      else if (cycle === "semi-annual") nativeMonthly = sub.price / 6
      else if (cycle === "yearly") nativeMonthly = sub.price / 12
      else if (cycle === "weekly") nativeMonthly = sub.price * 4.33
      else if (cycle === "daily") nativeMonthly = sub.price * 30
      else if (cycle === "none") nativeMonthly = 0

      monthlySum += convertCurrency(nativeMonthly, sub.currency, primaryCurrency, rates)
    })

    return {
      totalMonthly: monthlySum,
      totalYearly: monthlySum * 12,
    }
  }, [activeSubs, primaryCurrency, rates])

  const monthlyBudgetCap = userSettings?.monthlyBudgetCap
  const budgetPercentage =
    monthlyBudgetCap && monthlyBudgetCap > 0
      ? Math.min(100, Math.round((totalMonthly / monthlyBudgetCap) * 100))
      : null

  const filteredSubs = useMemo(() => {
    if (!subscriptions) return []
    let list = [...subscriptions]
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    if (statusFilter === "active") {
      list = list.filter((s) => s.isActive !== false)
    } else if (statusFilter === "due_soon") {
      list = list.filter((s) => {
        if (s.isActive === false) return false
        const dateStr = s.isTrial && s.trialEndDate ? s.trialEndDate : s.nextBilling
        if (!dateStr) return false
        const targetDate = new Date(dateStr)
        targetDate.setHours(0, 0, 0, 0)
        const diffDays = differenceInDays(targetDate, today)
        return diffDays >= 0 && diffDays <= 7
      })
    } else if (statusFilter === "trial") {
      list = list.filter((s) => s.isActive !== false && !!s.isTrial)
    } else if (statusFilter === "canceled") {
      list = list.filter((s) => s.isActive === false)
    }

    const q = searchQuery.toLowerCase().trim()
    if (q) {
      list = list.filter((s) => {
        return (
          s.name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          (s.account ? s.account.toLowerCase().includes(q) : false)
        )
      })
    }

    return list.sort((a, b) => {
      const dateA = new Date(a.isTrial && a.trialEndDate ? a.trialEndDate : a.nextBilling || "9999-12-31").getTime()
      const dateB = new Date(b.isTrial && b.trialEndDate ? b.trialEndDate : b.nextBilling || "9999-12-31").getTime()
      return (isNaN(dateA) ? 0 : dateA) - (isNaN(dateB) ? 0 : dateB)
    })
  }, [subscriptions, statusFilter, searchQuery])

  const statuses: Array<{ id: StatusFilter; label: string }> = [
    { id: "active", label: "Active" },
    { id: "due_soon", label: "Due soon" },
    { id: "trial", label: "Trials" },
    { id: "canceled", label: "Canceled" },
    { id: "all", label: "All" },
  ]

  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-col gap-8 pb-16">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-5">
          <h1 className="page-title">Bills</h1>
          <div className="flex items-center gap-4">
            <button
              type="button"
              className="inline-tab"
              aria-current="true"
              onClick={() => onNavigate?.("subscriptions")}
            >
              List
            </button>
            {onNavigate && (
              <button
                type="button"
                className="inline-tab"
                onClick={() => onNavigate("calendar")}
              >
                Calendar
              </button>
            )}
          </div>
        </div>

        {onAddSubscription && (
          <button
            type="button"
            onClick={onAddSubscription}
            className="cursor-pointer text-[12px] text-[var(--fg-muted)] transition-colors hover:text-[var(--fg)]"
          >
            Add bill
          </button>
        )}
      </div>

      <section className="focal-slab flex flex-col gap-3.5 px-5 py-5">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <div className="text-[12px] text-[var(--pigment-muted)]">Monthly</div>
            <div className="mono text-[28px] font-normal leading-tight tracking-[-0.02em] text-[var(--pigment-fg)]">
              {formatCurrencyAmount(totalMonthly, primaryCurrency)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[12px] text-[var(--pigment-muted)]">Yearly</div>
            <div className="mono text-[16px] text-[var(--pigment-fg)]">
              {formatCurrencyAmount(totalYearly, primaryCurrency)}
            </div>
          </div>
        </div>

        {budgetPercentage !== null && monthlyBudgetCap && (
          <div className="flex flex-col gap-2">
            <div className="h-[4px] w-full overflow-hidden rounded-[2px] bg-[#f2f4f8]/22">
              <div
                className="h-full rounded-[2px] bg-[var(--pigment-fg)] transition-all duration-150"
                style={{ width: `${budgetPercentage}%` }}
              />
            </div>
            <div className="mono flex items-center justify-between text-[12px] text-[var(--pigment-muted)]">
              <span>Cap {formatCurrencyAmount(monthlyBudgetCap, primaryCurrency)}</span>
              <span>{budgetPercentage}%</span>
            </div>
          </div>
        )}
      </section>

      <div className="flex flex-col gap-4">
        <Input
          placeholder="Search bills"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          aria-label="Search bills"
        />

        <div className="flex flex-wrap items-center gap-4">
          {statuses.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              aria-pressed={statusFilter === st.id}
              className="inline-tab"
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {subscriptions === undefined ? (
        <div className="flex flex-col gap-2">
          <div className="h-14 animate-pulse rounded-[6px] bg-[var(--surface)]" />
          <div className="h-14 animate-pulse rounded-[6px] bg-[var(--surface)]" />
        </div>
      ) : filteredSubs.length === 0 ? (
        <p className="py-6 text-[13px] text-[var(--fg-subtle)]">
          No bills in this view
        </p>
      ) : (
        <div className="flex flex-col">
          {filteredSubs.map((sub) => {
            const cycleLabel = sub.cycle.charAt(0).toUpperCase() + sub.cycle.slice(1)
            const nextDate = sub.isTrial && sub.trialEndDate ? sub.trialEndDate : sub.nextBilling
            const statusText = sub.isActive === false ? "Canceled" : `next ${nextDate}`
            return (
              <button
                key={sub._id}
                type="button"
                onClick={() => onSelectSubscription(sub._id)}
                className="zen-row zen-row-hover cursor-pointer"
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-[14px] text-[var(--fg)]">
                    {sub.name}
                  </span>
                  <span className="mono truncate text-[12px] text-[var(--fg-subtle)]">
                    {cycleLabel}, {statusText}
                  </span>
                </span>
                <span className="mono shrink-0 whitespace-nowrap text-[13px] text-[var(--fg)]">
                  {formatCurrencyAmount(
                    convertCurrency(sub.price, sub.currency, primaryCurrency, rates),
                    primaryCurrency
                  )}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
