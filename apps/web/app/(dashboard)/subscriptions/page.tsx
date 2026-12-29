"use client"

import { useState, useMemo } from "react"
import { useQuery } from "convex/react"
import { useAuth } from "@clerk/nextjs"
import { api } from "@/convex/_generated/api"
import { SectionHeader } from "@/components/section-nav"
import { SubscriptionCard } from "@/components/subscription-card"
import { Skeleton } from "@/components/ui/skeleton"
import { Input } from "@/components/ui/input"
import { convertCurrency, formatCurrencyAmount } from "@/lib/currency"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { openAddSubscriptionSheet } from "@/lib/add-subscription-event"
import { differenceInDays } from "date-fns"
import { cn } from "@/lib/utils"
import { subscriptionTabs } from "@/lib/navigation"

export type StatusFilter = "active" | "due_soon" | "trial" | "canceled" | "all"

export default function SubscriptionsPage() {
  useDocumentTitle("Bills")
  const { isSignedIn } = useAuth()
  const subscriptions = useQuery(
    api.subscriptions.list,
    isSignedIn ? {} : "skip"
  )

  const { primaryCurrency, rates } = usePrimaryCurrency()
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active")
  const [searchQuery, setSearchQuery] = useState("")

  const { monthlyTotalConverted, yearlyTotalConverted } = useMemo(() => {
    if (!subscriptions) {
      return { monthlyTotalConverted: 0, yearlyTotalConverted: 0 }
    }

    const activeSubs = subscriptions.filter((s) => s.isActive)
    const monthlyTotal = activeSubs.reduce((sum, s) => {
      const cycle = (s.cycle || "monthly").toLowerCase()
      let nativeMonthly = s.price
      if (cycle === "quarterly") nativeMonthly = s.price / 3
      else if (cycle === "semi-annual") nativeMonthly = s.price / 6
      else if (cycle === "yearly") nativeMonthly = s.price / 12
      else if (cycle === "weekly") nativeMonthly = s.price * 4.33
      else if (cycle === "daily") nativeMonthly = s.price * 30
      else if (cycle === "none") nativeMonthly = 0

      return (
        sum + convertCurrency(nativeMonthly, s.currency, primaryCurrency, rates)
      )
    }, 0)

    return {
      monthlyTotalConverted: monthlyTotal,
      yearlyTotalConverted: monthlyTotal * 12,
    }
  }, [subscriptions, primaryCurrency, rates])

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
        const dateStr =
          s.isTrial && s.trialEndDate ? s.trialEndDate : s.nextBilling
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

    const q = searchQuery.trim().toLowerCase()
    if (q) {
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          (s.account ? s.account.toLowerCase().includes(q) : false)
      )
    }

    return list.sort((a, b) => {
      const dateA = new Date(
        a.isTrial && a.trialEndDate
          ? a.trialEndDate
          : a.nextBilling || "9999-12-31"
      ).getTime()
      const dateB = new Date(
        b.isTrial && b.trialEndDate
          ? b.trialEndDate
          : b.nextBilling || "9999-12-31"
      ).getTime()
      return (isNaN(dateA) ? 0 : dateA) - (isNaN(dateB) ? 0 : dateB)
    })
  }, [subscriptions, statusFilter, searchQuery])

  const tabs: Array<{ key: StatusFilter; label: string }> = [
    { key: "active", label: "Active" },
    { key: "due_soon", label: "Due soon" },
    { key: "trial", label: "Trials" },
    { key: "canceled", label: "Canceled" },
    { key: "all", label: "All" },
  ]

  return (
    <div className="flex flex-col gap-8">
      <SectionHeader
        title="Bills"
        tabs={subscriptionTabs}
        action={
          <button
            type="button"
            onClick={openAddSubscriptionSheet}
            className="text-[12px] text-fg-muted transition-colors hover:text-fg"
          >
            Add bill
          </button>
        }
      />

      {/* Single flat #506384 focal slab */}
      <section className="focal-strip">
        {subscriptions === undefined ? (
          <Skeleton className="h-12 w-48 rounded-[6px] bg-pigment-fg/20" />
        ) : (
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <p className="text-[12px] text-pigment-muted">Monthly</p>
              <p className="numeral mt-1 text-[28px] font-normal leading-[1.1] tracking-[-0.02em] text-pigment-fg">
                {formatCurrencyAmount(monthlyTotalConverted, primaryCurrency)}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-[12px] text-pigment-muted">Yearly</p>
              <p className="numeral mt-1 text-[16px] text-pigment-fg">
                {formatCurrencyAmount(yearlyTotalConverted, primaryCurrency)}
              </p>
            </div>
          </div>
        )}
      </section>

      <div className="flex flex-col gap-4">
        <Input
          type="text"
          placeholder="Search bills"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          aria-label="Search bills"
          className="min-h-[38px] border-0 bg-bg-well text-[13px] text-fg placeholder:text-fg-subtle"
        />

        <div className="flex flex-wrap items-center gap-4">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              aria-pressed={statusFilter === tab.key}
              className={cn(
                "inline-flex min-h-[28px] items-center whitespace-nowrap border-b pb-0.5 text-[13px] transition-colors",
                statusFilter === tab.key
                  ? "border-fg font-medium text-fg"
                  : "border-transparent text-fg-subtle hover:text-fg"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {subscriptions === undefined ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-14 w-full rounded-[6px]" />
          <Skeleton className="h-14 w-full rounded-[6px]" />
          <Skeleton className="h-14 w-full rounded-[6px]" />
        </div>
      ) : filteredSubs.length === 0 ? (
        <p className="py-6 text-[13px] text-fg-subtle">No bills in this view.</p>
      ) : (
        <div className="flex flex-col">
          {filteredSubs.map((sub) => (
            <SubscriptionCard
              key={sub._id}
              sub={sub}
              primaryCurrency={primaryCurrency}
              rates={rates}
            />
          ))}
        </div>
      )}
    </div>
  )
}
