import { useMemo } from "react"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { convertCurrency, formatCurrencyAmount } from "@/lib/currency"

interface TransactionCalendarProps {
  transactions: Array<{
    _id: string
    type: string
    amount: number
    currency: string
    category: string
    date: string
    note?: string
    icon?: string
    color?: string
  }>
  onViewAll?: () => void
}

export function TransactionCalendar({ transactions, onViewAll }: TransactionCalendarProps) {
  const { primaryCurrency, rates } = usePrimaryCurrency()

  const dailyTotals = useMemo(() => {
    const now = new Date()
    const days: Array<{
      date: string
      label: string
      income: number
      expense: number
      count: number
    }> = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
      const items = transactions.filter((t) => t.date === key)
      let income = 0
      let expense = 0
      for (const t of items) {
        const converted = convertCurrency(t.amount, t.currency, primaryCurrency, rates)
        if (t.type === "income") income += converted
        else if (t.type === "expense") expense += converted
      }
      days.push({
        date: key,
        label: key,
        income,
        expense,
        count: items.length,
      })
    }
    return days
  }, [transactions, primaryCurrency, rates])

  const maxFlow = Math.max(1, ...dailyTotals.map((d) => d.income + d.expense))

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="label">Last 7 days</h2>
        {onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="cursor-pointer text-[12px] text-[var(--fg-muted)] hover:text-[var(--fg)]"
          >
            Ledger
          </button>
        )}
      </div>

      <div className="flex flex-col">
        {dailyTotals.map((d) => (
          <div key={d.date} className="zen-row-compact flex-col items-stretch gap-2">
            <div className="flex items-center justify-between gap-3 text-[12px]">
              <span className="mono text-[var(--fg-muted)]">{d.label}</span>
              <span className="mono flex gap-3 text-[var(--fg-subtle)]">
                {d.count === 0 ? (
                  <span>None</span>
                ) : (
                  <>
                    <span className="text-[var(--ok)]">
                      In {formatCurrencyAmount(d.income, primaryCurrency)}
                    </span>
                    <span className="text-[var(--fg)]">
                      Out {formatCurrencyAmount(d.expense, primaryCurrency)}
                    </span>
                  </>
                )}
              </span>
            </div>
            <div className="flex h-[3px] gap-0.5 overflow-hidden rounded-[2px] bg-[var(--active)]">
              <div
                className="h-full bg-[var(--signal)]"
                style={{ width: `${((d.income / maxFlow) * 100).toFixed(1)}%` }}
              />
              <div
                className="h-full bg-[var(--pigment)]"
                style={{ width: `${((d.expense / maxFlow) * 100).toFixed(1)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
