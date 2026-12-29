import { format } from "date-fns"
import { convertAndFormat, formatCurrencyAmount } from "@/lib/currency"
import { cn } from "@/lib/utils"

export interface Subscription {
  _id: string
  name: string
  icon: string
  color?: string
  price: number
  currency: string
  cycle: string
  category: string
  startDate: string
  nextBilling: string
  endDate?: string
  account?: string
  website?: string
  isActive?: boolean
  pendingCancel?: boolean
  isTrial?: boolean
  trialEndDate?: string
  cancelUrl?: string
  isShared?: boolean
  totalPlanPrice?: number
  totalMembers?: number
  paymentMethodId?: string
  splitMembers?: Array<{
    name: string
    shareAmount: number
    isPaid?: boolean
  }>
  priceHistory?: Array<{
    price: number
    currency: string
    changedAt: string
  }>
  receiptStorageId?: string
  receiptFileName?: string
  receiptUrl?: string | null
}

interface SubscriptionCardProps {
  sub: Subscription
  primaryCurrency?: string
  rates?: Record<string, number>
  onClick?: (id: string) => void
}

export function SubscriptionCard({
  sub,
  primaryCurrency = "IDR",
  rates,
  onClick,
}: SubscriptionCardProps) {
  const showConverted = Boolean(primaryCurrency && primaryCurrency !== sub.currency)
  const targetDate = sub.isTrial && sub.trialEndDate ? sub.trialEndDate : sub.nextBilling
  const dateLabel = targetDate ? format(new Date(targetDate), "yyyy-MM-dd") : ""
  const cycleLabel = sub.cycle.charAt(0).toUpperCase() + sub.cycle.slice(1)

  return (
    <button
      type="button"
      onClick={() => onClick?.(sub._id)}
      className={cn(
        "zen-row zen-row-hover cursor-pointer",
        sub.isActive === false && "opacity-60"
      )}
    >
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-[14px] text-[var(--fg)]">{sub.name}</span>
        <span className="mono truncate text-[12px] text-[var(--fg-subtle)]">
          {cycleLabel}
          {sub.isActive === false ? ", Canceled" : dateLabel ? `, next ${dateLabel}` : ""}
        </span>
      </span>

      <span className="mono shrink-0 whitespace-nowrap text-[13px] text-[var(--fg)]">
        {showConverted
          ? convertAndFormat(sub.price, sub.currency, primaryCurrency, rates)
          : formatCurrencyAmount(sub.price, sub.currency)}
      </span>
    </button>
  )
}
