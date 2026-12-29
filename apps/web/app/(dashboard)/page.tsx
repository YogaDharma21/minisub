"use client"

import { useMemo } from "react"
import Link from "next/link"
import { useQuery } from "convex/react"
import { useAuth } from "@clerk/nextjs"
import { api } from "@/convex/_generated/api"
import { Skeleton } from "@/components/ui/skeleton"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { convertCurrency, formatCurrencyAmount } from "@/lib/currency"
import { currentMonthKey, financeCategoryMeta, monthLabel } from "@/lib/finance"
import { cn } from "@/lib/utils"

export default function HomePage() {
  useDocumentTitle("Home")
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
    return { income, expense, kept: income - expense }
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
      .filter((s) => s.isActive)
      .reduce((sum, s) => {
        const cycle = (s.cycle || "monthly").toLowerCase()
        let nativeMonthly = s.price
        if (cycle === "quarterly") nativeMonthly = s.price / 3
        else if (cycle === "semi-annual") nativeMonthly = s.price / 6
        else if (cycle === "yearly") nativeMonthly = s.price / 12
        else if (cycle === "weekly") nativeMonthly = s.price * 4.33
        else if (cycle === "daily") nativeMonthly = s.price * 30
        else if (cycle === "none") nativeMonthly = 0
        return sum + convertCurrency(nativeMonthly, s.currency, primaryCurrency, rates)
      }, 0)
  }, [subscriptions, primaryCurrency, rates])

  const comingUp = useMemo(() => {
    return (subscriptions || [])
      .filter((s) => s.isActive)
      .map((s) => ({
        ...s,
        dueDate: s.isTrial && s.trialEndDate ? s.trialEndDate : s.nextBilling,
      }))
      .filter((s) => !!s.dueDate)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 3)
  }, [subscriptions])

  const recentTransactions = useMemo(() => {
    return [...(transactions || [])]
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
      .slice(0, 4)
  }, [transactions])

  const budgetCap = userSettings?.monthlyBudgetCap
  const monthlySpend = stats.expense + subscriptionMonthly
  const capPct =
    budgetCap && budgetCap > 0
      ? Math.min(100, Math.round((monthlySpend / budgetCap) * 100))
      : 0
  const nextBill = comingUp[0] ?? null

  const loading =
    accounts === undefined ||
    transactions === undefined ||
    userSettings === undefined ||
    subscriptions === undefined

  return (
    <div className="flex flex-col gap-12">
      {/* Net worth headline */}
      <section className="flex flex-col gap-2.5">
        <p className="label">{monthLabel(month)}</p>
        {loading ? (
          <Skeleton className="h-12 w-64 rounded-[8px]" />
        ) : (
          <p className="display-number text-[clamp(36px,5vw,56px)] text-fg">
            {formatCurrencyAmount(netWorth, primaryCurrency)}
          </p>
        )}
        <div className="numeral flex flex-wrap gap-x-5 gap-y-1.5 text-[12px] text-fg-muted">
          <span className="text-ok">
            In {formatCurrencyAmount(stats.income, primaryCurrency)}
          </span>
          <span>
            Out {formatCurrencyAmount(stats.expense, primaryCurrency)}
          </span>
          <span>
            Kept {formatCurrencyAmount(stats.kept, primaryCurrency)}
          </span>
        </div>
      </section>

      {/* Single flat #506384 focal slab */}
      <section className="focal-strip">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <span className="text-[12px] text-pigment-muted">
            {budgetCap && budgetCap > 0 ? "Monthly cap" : "Recurring monthly"}
          </span>
          {loading ? (
            <Skeleton className="h-4 w-32 rounded-[6px] bg-pigment-fg/20" />
          ) : budgetCap && budgetCap > 0 ? (
            <span className="numeral text-[13px] text-pigment-fg">
              {formatCurrencyAmount(monthlySpend, primaryCurrency)} of{" "}
              {formatCurrencyAmount(budgetCap, primaryCurrency)}
            </span>
          ) : (
            <Link
              href="/budgets"
              className="numeral text-[13px] text-pigment-fg transition-opacity hover:opacity-80"
            >
              {formatCurrencyAmount(subscriptionMonthly, primaryCurrency)}
            </Link>
          )}
        </div>

        <div className="h-1 w-full overflow-hidden rounded-[2px] bg-pigment-fg/22">
          <div
            className="h-full rounded-[2px] bg-pigment-fg transition-all duration-150"
            style={{ width: `${budgetCap && budgetCap > 0 ? capPct : 0}%` }}
          />
        </div>

        {nextBill ? (
          <Link
            href={`/subscriptions/${nextBill._id}`}
            className="numeral flex w-full items-center justify-between gap-3 text-[12px] text-pigment-fg transition-opacity hover:opacity-80"
          >
            <span className="truncate">Next due {nextBill.name}</span>
            <span className="shrink-0 whitespace-nowrap">{nextBill.dueDate}</span>
          </Link>
        ) : (
          <Link
            href="/subscriptions"
            className="text-[12px] text-pigment-muted transition-colors hover:text-pigment-fg"
          >
            {budgetCap && budgetCap > 0 ? "View bills" : "Set monthly cap in Budgets"}
          </Link>
        )}
      </section>

      {/* Two open borderless hairline columns */}
      <div className="grid grid-cols-1 gap-x-12 gap-y-10 md:grid-cols-2">
        <section className="flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="label">Coming up</h2>
            <Link
              href="/subscriptions"
              className="text-[12px] text-fg-muted transition-colors hover:text-fg"
            >
              All
            </Link>
          </div>

          {subscriptions === undefined ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-12 w-full rounded-[6px]" />
              <Skeleton className="h-12 w-full rounded-[6px]" />
            </div>
          ) : comingUp.length === 0 ? (
            <p className="py-3 text-[13px] text-fg-subtle">No upcoming bills.</p>
          ) : (
            <div className="flex flex-col">
              {comingUp.map((s) => (
                <Link
                  key={s._id}
                  href={`/subscriptions/${s._id}`}
                  className="zen-row zen-row-click"
                >
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-[14px] text-fg">{s.name}</span>
                    <span className="numeral text-[12px] text-fg-subtle">
                      {s.dueDate}
                    </span>
                  </span>
                  <span className="numeral shrink-0 whitespace-nowrap text-[13px] text-fg">
                    {formatCurrencyAmount(
                      convertCurrency(s.price, s.currency, primaryCurrency, rates),
                      primaryCurrency
                    )}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="label">Recent</h2>
            <Link
              href="/transactions"
              className="text-[12px] text-fg-muted transition-colors hover:text-fg"
            >
              Ledger
            </Link>
          </div>

          {transactions === undefined ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-12 w-full rounded-[6px]" />
              <Skeleton className="h-12 w-full rounded-[6px]" />
            </div>
          ) : recentTransactions.length === 0 ? (
            <p className="py-3 text-[13px] text-fg-subtle">
              No transactions this month.
            </p>
          ) : (
            <div className="flex flex-col">
              {recentTransactions.map((t) => {
                const meta = financeCategoryMeta(t.category)
                const isIncome = t.type === "income"
                const isTransfer = t.type === "transfer"
                const converted = convertCurrency(
                  t.amount,
                  t.currency,
                  primaryCurrency,
                  rates
                )
                return (
                  <Link
                    key={t._id}
                    href="/transactions"
                    className="zen-row zen-row-click"
                  >
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate text-[14px] text-fg">
                        {t.note || meta.label}
                      </span>
                      <span className="numeral text-[12px] text-fg-subtle">
                        {t.date}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "numeral shrink-0 whitespace-nowrap text-[13px]",
                        isIncome
                          ? "text-ok"
                          : isTransfer
                            ? "text-fg-muted"
                            : "text-fg"
                      )}
                    >
                      {isIncome ? "+" : isTransfer ? "" : "-"}
                      {formatCurrencyAmount(converted, primaryCurrency)}
                    </span>
                  </Link>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
