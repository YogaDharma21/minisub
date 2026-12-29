import { useMemo } from "react"
import {
  BarChart,
  Bar,
  XAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts"
import { convertCurrency, formatCurrencyAmount } from "@/lib/currency"
import {
  financeCategoryMeta,
  shortMonthLabel,
  monthKeyOf,
} from "@/lib/finance"

interface FinanceAnalyticsProps {
  transactions: Array<{
    type: string
    amount: number
    currency: string
    category: string
    date: string
  }>
  months: string[]
  currentMonth: string
  primaryCurrency?: string
  rates?: Record<string, number>
}

export function FinanceAnalytics({
  transactions,
  months,
  currentMonth,
  primaryCurrency = "IDR",
  rates,
}: FinanceAnalyticsProps) {
  const cashFlow = useMemo(() => {
    return months.map((m) => {
      let income = 0
      let expense = 0
      for (const t of transactions) {
        if (monthKeyOf(t.date) !== m) continue
        const converted = convertCurrency(t.amount, t.currency, primaryCurrency, rates)
        if (t.type === "income") income += converted
        else if (t.type === "expense") expense += converted
      }
      return {
        month: shortMonthLabel(m),
        income: Math.round(income),
        expense: Math.round(expense),
      }
    })
  }, [transactions, months, primaryCurrency, rates])

  const categoryData = useMemo(() => {
    const totals: Record<string, number> = {}
    for (const t of transactions) {
      if (t.type !== "expense") continue
      if (monthKeyOf(t.date) !== currentMonth) continue
      const converted = convertCurrency(t.amount, t.currency, primaryCurrency, rates)
      totals[t.category] = (totals[t.category] || 0) + converted
    }
    return Object.entries(totals)
      .map(([category, value]) => {
        const meta = financeCategoryMeta(category)
        return { name: meta.label, value: Math.round(value) }
      })
      .sort((a, b) => b.value - a.value)
  }, [transactions, currentMonth, primaryCurrency, rates])

  const totalSpent = categoryData.reduce((s, c) => s + c.value, 0)
  const maxCategory = Math.max(1, categoryData[0]?.value || 1)
  const hasFlow = cashFlow.some((d) => d.income > 0 || d.expense > 0)

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-1.5">
        <span className="label">Total spent</span>
        <div className="balance-lg">
          {formatCurrencyAmount(totalSpent, primaryCurrency)}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="label">Income vs expenses</h2>
        {hasFlow ? (
          <>
            <div className="h-[220px] w-full overflow-x-auto">
              <div className="h-full min-w-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cashFlow} barGap={6} barCategoryGap="34%">
                    <XAxis
                      dataKey="month"
                      axisLine={{ stroke: "rgba(255,255,255,0.08)" }}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: "#a2a5b2" }}
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(255,255,255,0.03)" }}
                      formatter={(value, name) => [
                        formatCurrencyAmount(Number(value), primaryCurrency),
                        name === "income" ? "Income" : "Expenses",
                      ]}
                      contentStyle={{
                        backgroundColor: "#1c1c26",
                        borderColor: "rgba(255,255,255,0.08)",
                        color: "#e8e8e2",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                      itemStyle={{ color: "#e8e8e2" }}
                    />
                    <Bar
                      dataKey="income"
                      fill="#93add4"
                      radius={[2, 2, 0, 0]}
                      maxBarSize={18}
                    />
                    <Bar
                      dataKey="expense"
                      fill="#506384"
                      radius={[2, 2, 0, 0]}
                      maxBarSize={18}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="flex items-center gap-5 text-[12px] text-[var(--fg-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-[3px] w-2.5 rounded-[2px] bg-[var(--signal)]" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-[3px] w-2.5 rounded-[2px] bg-[var(--pigment)]" />
                Expenses
              </span>
            </div>
          </>
        ) : (
          <p className="py-2 text-[13px] text-[var(--fg-subtle)]">
            No transactions yet
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="label">By category</h2>
        {categoryData.length === 0 ? (
          <p className="py-2 text-[13px] text-[var(--fg-subtle)]">
            No expenses this month
          </p>
        ) : (
          <div className="flex flex-col">
            {categoryData.map((cat) => {
              const width = Math.max(3, Math.round((cat.value / maxCategory) * 100))
              return (
                <div
                  key={cat.name}
                  className="zen-row flex-col items-stretch gap-2"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[14px] text-[var(--fg)]">{cat.name}</span>
                    <span className="mono whitespace-nowrap text-[13px] text-[var(--fg)]">
                      {formatCurrencyAmount(cat.value, primaryCurrency)}
                    </span>
                  </div>
                  <div className="h-[3px] w-full overflow-hidden rounded-[2px] bg-[var(--active)]">
                    <div
                      className="h-full rounded-[2px] bg-[var(--signal)]"
                      style={{ width: `${width}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
