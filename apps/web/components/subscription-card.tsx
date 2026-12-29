"use client"

import Link from "next/link"
import { format, differenceInDays } from "date-fns"
import { convertAndFormat, formatCurrencyAmount } from "@/lib/currency"
import { cn } from "@/lib/utils"

interface Subscription {
  _id: string
  name: string
  icon: string
  color?: string
  price: number
  currency: string
  cycle: string
  category: string
  nextBilling: string
  endDate?: string
  account?: string
  website?: string
  isActive: boolean
  isTrial?: boolean
  trialEndDate?: string
  cancelUrl?: string
  isShared?: boolean
  totalPlanPrice?: number
  totalMembers?: number
  pendingCancel?: boolean
  priceHistory?: Array<{
    price: number
    currency: string
    changedAt: string
  }>
}

interface SubscriptionCardProps {
  sub: Subscription
  primaryCurrency?: string
  rates?: Record<string, number>
}

export function SubscriptionCard({
  sub,
  primaryCurrency = "IDR",
  rates,
}: SubscriptionCardProps) {
  const isTrial = !!sub.isTrial
  const showConverted = primaryCurrency && primaryCurrency !== sub.currency

  let trialDaysLeft: number | null = null
  if (isTrial && sub.trialEndDate) {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tEnd = new Date(sub.trialEndDate)
    tEnd.setHours(0, 0, 0, 0)
    trialDaysLeft = Math.max(0, differenceInDays(tEnd, today))
  }

  const cycleLabel = sub.cycle
    ? sub.cycle.charAt(0).toUpperCase() + sub.cycle.slice(1)
    : "Monthly"

  const dateLabel = !sub.isActive
    ? "Canceled"
    : isTrial && sub.trialEndDate
      ? trialDaysLeft !== null && trialDaysLeft === 0
        ? `trial ended ${format(new Date(sub.trialEndDate), "MMM d")}`
        : `trial ends ${format(new Date(sub.trialEndDate), "MMM d")}`
      : `next ${format(new Date(sub.nextBilling), "yyyy-MM-dd")}`

  return (
    <Link
      href={`/subscriptions/${sub._id}`}
      className={cn(
        "zen-row zen-row-click",
        !sub.isActive && "opacity-65"
      )}
    >
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-[14px] text-fg">{sub.name}</span>
        <span className="numeral truncate text-[12px] text-fg-subtle">
          {cycleLabel}, {dateLabel}
        </span>
      </span>

      <span className="shrink-0 text-right">
        <span className="numeral whitespace-nowrap text-[13px] text-fg">
          {showConverted
            ? convertAndFormat(sub.price, sub.currency, primaryCurrency, rates)
            : formatCurrencyAmount(sub.price, sub.currency)}
        </span>
        {showConverted && (
          <span className="numeral block text-[11px] text-fg-subtle">
            {formatCurrencyAmount(sub.price, sub.currency)}
          </span>
        )}
      </span>
    </Link>
  )
}
