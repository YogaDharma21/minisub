"use client"

import { useMemo } from "react"
import { useQuery } from "convex/react"
import { useAuth } from "@clerk/nextjs"
import { api } from "@/convex/_generated/api"
import { SectionHeader } from "@/components/section-nav"
import { FinanceAnalytics } from "@/components/finance-analytics"
import { Skeleton } from "@/components/ui/skeleton"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { currentMonthKey, lastMonths, monthLabel } from "@/lib/finance"
import { insightTabs } from "@/lib/navigation"

export default function StatsPage() {
  useDocumentTitle("Trends")
  const { isSignedIn } = useAuth()
  const transactions = useQuery(
    api.transactions.list,
    isSignedIn ? {} : "skip"
  )

  const { primaryCurrency, rates } = usePrimaryCurrency()
  const months = useMemo(() => lastMonths(6), [])
  const currentMonth = currentMonthKey()

  return (
    <div className="flex flex-col gap-10">
      <SectionHeader
        title="Insights"
        tabs={insightTabs}
        action={
          <span className="numeral text-[12px] text-fg-muted">
            {monthLabel(currentMonth)}
          </span>
        }
      />

      {transactions === undefined ? (
        <div className="flex flex-col gap-6">
          <Skeleton className="h-10 w-44 rounded-[6px]" />
          <Skeleton className="h-[220px] w-full rounded-[8px]" />
          <Skeleton className="h-14 w-full rounded-[6px]" />
        </div>
      ) : (
        <FinanceAnalytics
          transactions={transactions}
          months={months}
          currentMonth={currentMonth}
          primaryCurrency={primaryCurrency}
          rates={rates}
        />
      )}
    </div>
  )
}
