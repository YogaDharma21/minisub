import { useMemo } from "react"
import { useQuery } from "convex/react"
import { useAuth } from "@clerk/clerk-react"
import { api } from "@/convex/_generated/api"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { convertCurrency, formatCurrencyAmount } from "@/lib/currency"
import { currentMonthKey, monthLabel, financeCategoryMeta } from "@/lib/finance"
import { cn } from "@/lib/utils"

interface FinanceDashboardViewProps {
  onNavigate: (view: string, subId?: string) => void
  onSelectSubscription?: (id: string) => void
}

function shortDate(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  })
}

function monthlyAmount(price: number, cycle?: string) {
  const c = (cycle || "monthly").toLowerCase()
  if (c === "quarterly") return price / 3
  if (c === "semi-annual") return price / 6
  if (c === "yearly") return price / 12
  if (c === "weekly") return price * 4.33
  if (c === "daily") return price * 30
  if (c === "none") return 0
  return price
}

export function FinanceDashboardView({
  onNavigate,
  onSelectSubscription,
}: FinanceDashboardViewProps) {
  const { isSignedIn } = useAuth()
  const month = currentMonthKey()

  const accounts = useQuery(api.accounts.list, isSignedIn ? {} : "skip")
  const transactions = useQuery(
    api.transactions.list,
    isSignedIn ? { month } : "skip"
  )
  const subscriptions = useQuery(api.subscriptions.list, isSignedIn ? {} : "skip")
  const userSettings = useQuery(api.userSettings.get, isSignedIn ? {} : "skip")

  const { primaryCurrency, rates } = usePrimaryCurrency()

  const stats = useMemo(() => {
    let income = 0
    let expense = 0
    for (const t of transactions || []) {
      const converted = convertCurrency(t.amount, t.currency, primaryCurrency, rates)
      if (t.type === "income") income += converted
      else if (t.type === "expense") expense += converted
    }
    return { income, expense, net: income - expense }
  }, [transactions, primaryCurrency, rates])

  const netWorth = useMemo(() => {
    if (!accounts) return 0
    return accounts.reduce(
      (sum, a) => sum + convertCurrency(a.balance, a.currency, primaryCurrency, rates),
      0
    )
  }, [accounts, primaryCurrency, rates])

  const subscriptionMonthly = useMemo(() => {
    if (!subscriptions) return 0
    return subscriptions
      .filter((s) => s.isActive !== false)
      .reduce(
        (sum, s) =>
          sum +
          convertCurrency(
            monthlyAmount(s.price, s.cycle),
            s.currency,
            primaryCurrency,
            rates
          ),
        0
      )
  }, [subscriptions, primaryCurrency, rates])

  const comingUp = useMemo(() => {
    const active = (subscriptions || []).filter((s) => s.isActive !== false)
    const items: Array<{ sub: (typeof active)[number]; dueDate: string }> = []
    for (const sub of active) {
      const dueDate = sub.isTrial && sub.trialEndDate ? sub.trialEndDate : sub.nextBilling
      if (dueDate) items.push({ sub, dueDate })
    }
    return items.sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 3)
  }, [subscriptions])

  const recentTransactions = useMemo(() => {
    return [...(transactions || [])]
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
      .slice(0, 4)
  }, [transactions])

  const budgetCap = userSettings?.monthlyBudgetCap
  const capTotal = budgetCap && budgetCap > 0 ? budgetCap : Math.max(stats.expense + subscriptionMonthly, 1)
  const capUsed = budgetCap && budgetCap > 0 ? stats.expense + subscriptionMonthly : subscriptionMonthly
  const capPct = budgetCap && budgetCap > 0
    ? Math.min(100, Math.round((capUsed / budgetCap) * 100))
    : Math.min(100, Math.round((subscriptionMonthly / capTotal) * 100))

  const nextBill = comingUp[0]
  const loading =
    accounts === undefined ||
    transactions === undefined ||
    userSettings === undefined

  const openBill = (id: string) => {
    if (onSelectSubscription) {
      onSelectSubscription(id)
    } else {
      onNavigate("detail", id)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-col gap-12 pb-16">
      <section className="flex flex-col gap-2.5">
        <p className="label">{monthLabel(month)}</p>
        {loading ? (
          <div className="h-12 w-56 animate-pulse rounded-[6px] bg-[var(--surface)]" />
        ) : (
          <h1 className="balance-xl">
            {formatCurrencyAmount(netWorth, primaryCurrency)}
          </h1>
        )}
        <div className="mono flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[var(--fg-muted)]">
          <span className="text-[var(--ok)]">
            In {formatCurrencyAmount(stats.income, primaryCurrency)}
          </span>
          <span>Out {formatCurrencyAmount(stats.expense, primaryCurrency)}</span>
          <span>Kept {formatCurrencyAmount(stats.net, primaryCurrency)}</span>
        </div>
      </section>

      <section className="focal-slab flex flex-col gap-3.5 px-5 py-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <span className="text-[12px] text-[var(--pigment-muted)]">
            {budgetCap && budgetCap > 0 ? "Monthly cap" : "Recurring monthly"}
          </span>
          <span className="mono text-[13px] text-[var(--pigment-fg)]">
            {budgetCap && budgetCap > 0
              ? `${formatCurrencyAmount(capUsed, primaryCurrency)} of ${formatCurrencyAmount(budgetCap, primaryCurrency)}`
              : formatCurrencyAmount(subscriptionMonthly, primaryCurrency)}
          </span>
        </div>

        <div className="h-[4px] w-full overflow-hidden rounded-[2px] bg-[#f2f4f8]/22">
          <div
            className="h-full rounded-[2px] bg-[var(--pigment-fg)] transition-all duration-150"
            style={{ width: `${capPct}%` }}
          />
        </div>

        {nextBill ? (
          <button
            type="button"
            onClick={() => openBill(nextBill.sub._id)}
            className="mono flex w-full cursor-pointer items-center justify-between gap-3 text-left text-[12px] text-[var(--pigment-fg)] hover:opacity-85"
          >
            <span className="truncate">Next due {nextBill.sub.name}</span>
            <span className="shrink-0 whitespace-nowrap">{nextBill.dueDate}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate(budgetCap ? "subscriptions" : "budgets")}
            className="w-fit cursor-pointer text-[12px] text-[var(--pigment-fg)] hover:opacity-85"
          >
            {budgetCap ? "View bills" : "Set monthly cap"}
          </button>
        )}
      </section>

      <div className="grid grid-cols-1 gap-10 md:grid-cols-2 md:gap-12">
        <section className="flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="label">Coming up</h2>
            <button
              type="button"
              onClick={() => onNavigate("subscriptions")}
              className="cursor-pointer text-[12px] text-[var(--fg-muted)] transition-colors hover:text-[var(--fg)]"
            >
              All
            </button>
          </div>

          {comingUp.length === 0 ? (
            <p className="py-3 text-[13px] text-[var(--fg-subtle)]">
              No upcoming bills
            </p>
          ) : (
            <div className="flex flex-col">
              {comingUp.map(({ sub, dueDate }) => (
                <button
                  key={sub._id}
                  type="button"
                  onClick={() => openBill(sub._id)}
                  className="zen-row zen-row-hover cursor-pointer"
                >
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-[14px] text-[var(--fg)]">
                      {sub.name}
                    </span>
                    <span className="mono text-[12px] text-[var(--fg-subtle)]">
                      {dueDate}
                    </span>
                  </span>
                  <span className="mono shrink-0 whitespace-nowrap text-[13px] text-[var(--fg)]">
                    {formatCurrencyAmount(
                      convertCurrency(sub.price, sub.currency, primaryCurrency, rates),
                      primaryCurrency
                    )}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="label">Recent</h2>
            <button
              type="button"
              onClick={() => onNavigate("transactions")}
              className="cursor-pointer text-[12px] text-[var(--fg-muted)] transition-colors hover:text-[var(--fg)]"
            >
              Ledger
            </button>
          </div>

          {transactions === undefined ? (
            <div className="flex flex-col gap-2 py-2">
              <div className="h-12 w-full animate-pulse rounded-[6px] bg-[var(--surface)]" />
              <div className="h-12 w-full animate-pulse rounded-[6px] bg-[var(--surface)]" />
            </div>
          ) : recentTransactions.length === 0 ? (
            <p className="py-3 text-[13px] text-[var(--fg-subtle)]">
              No recent entries
            </p>
          ) : (
            <div className="flex flex-col">
              {recentTransactions.map((t) => {
                const meta = financeCategoryMeta(t.category)
                const isIncome = t.type === "income"
                const isTransfer = t.type === "transfer"
                return (
                  <button
                    key={t._id}
                    type="button"
                    onClick={() => onNavigate("transactions")}
                    className="zen-row zen-row-hover cursor-pointer"
                  >
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate text-[14px] text-[var(--fg)]">
                        {t.note || meta.label}
                      </span>
                      <span className="mono text-[12px] text-[var(--fg-subtle)]">
                        {shortDate(t.date)}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "mono shrink-0 whitespace-nowrap text-[13px]",
                        isIncome
                          ? "text-[var(--ok)]"
                          : isTransfer
                            ? "text-[var(--fg-muted)]"
                            : "text-[var(--fg)]"
                      )}
                    >
                      {isIncome ? "+" : isTransfer ? "" : "-"}
                      {formatCurrencyAmount(
                        convertCurrency(t.amount, t.currency, primaryCurrency, rates),
                        primaryCurrency
                      )}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
