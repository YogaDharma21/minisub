"use client"

import { useState } from "react"
import Link from "next/link"
import { Id } from "@/convex/_generated/dataModel"
import { convertAndFormat } from "@/lib/currency"
import { findUpcomingReminders, ReminderItem } from "@/lib/notifications"
import {
  RecordPaymentDialog,
  RecordPaymentTarget,
} from "@/components/record-payment-dialog"

interface UpcomingRemindersProps {
  subscriptions: Array<{
    _id: string
    name: string
    icon: string
    color?: string
    price: number
    currency: string
    cycle: string
    nextBilling: string
    isTrial?: boolean
    trialEndDate?: string
    cancelUrl?: string
    isActive: boolean
    accountId?: Id<"accounts">
    endDate?: string
    lastPaymentDate?: string
  }>
  primaryCurrency?: string
  rates?: Record<string, number>
  onMarkCanceled?: (id: string) => Promise<void>
}

export function UpcomingReminders({
  subscriptions,
  primaryCurrency = "IDR",
  rates,
}: UpcomingRemindersProps) {
  const [selectedReminder, setSelectedReminder] =
    useState<RecordPaymentTarget | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  const reminders = findUpcomingReminders(subscriptions, 3)

  if (reminders.length === 0) return null

  const handleOpenRecordPayment = (item: ReminderItem) => {
    setSelectedReminder(item)
    setDialogOpen(true)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="label">Due soon</h2>
        <span className="numeral text-[12px] text-fg-subtle">
          {reminders.length}
        </span>
      </div>

      <div className="flex flex-col">
        {reminders.map((item) => {
          const isTrial = item.type === "trial"
          const priceFormatted = convertAndFormat(
            item.price,
            item.currency,
            primaryCurrency,
            rates
          )

          return (
            <div key={item._id} className="zen-row min-h-[48px] py-2.5 flex-wrap">
              <Link
                href={`/subscriptions/${item._id}`}
                className="flex min-w-0 flex-1 flex-col gap-0.5 transition-opacity hover:opacity-80"
              >
                <span className="truncate text-[14px] text-fg">{item.name}</span>
                <span className="numeral text-[12px] text-fg-subtle">
                  {isTrial ? "Ends" : "Due"}{" "}
                  {item.daysLeft === 0 ? "today" : `in ${item.daysLeft}d`},{" "}
                  {priceFormatted}
                </span>
              </Link>

              <button
                type="button"
                onClick={() => handleOpenRecordPayment(item)}
                className="text-[12px] text-fg-muted transition-colors hover:text-fg"
              >
                Mark paid
              </button>
            </div>
          )
        })}
      </div>

      <RecordPaymentDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        subscription={selectedReminder}
        rates={rates}
      />
    </div>
  )
}
