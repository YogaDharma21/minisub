import { useState } from "react"
import { Id } from "@/convex/_generated/dataModel"
import { Button } from "@/components/ui/button"
import { convertAndFormat } from "@/lib/currency"
import { findUpcomingReminders, ReminderItem } from "@/lib/notifications"
import { RecordPaymentDialog, RecordPaymentTarget } from "@/components/record-payment-dialog"

interface UpcomingRemindersProps {
  subscriptions: {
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
    isActive?: boolean
    accountId?: Id<"accounts">
    lastPaymentDate?: string
    endDate?: string
  }[]
  primaryCurrency?: string
  rates?: Record<string, number>
  compact?: boolean
}

export function UpcomingReminders({
  subscriptions,
  primaryCurrency = "IDR",
  rates,
}: UpcomingRemindersProps) {
  const [selectedReminder, setSelectedReminder] = useState<RecordPaymentTarget | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  const reminders = findUpcomingReminders(subscriptions, 3)
  if (reminders.length === 0) return null

  const handleOpenRecordPayment = (item: ReminderItem) => {
    setSelectedReminder(item)
    setDialogOpen(true)
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="label">Due soon</h2>
      <div className="flex flex-col">
        {reminders.map((item) => {
          const isTrial = item.type === "trial"
          const priceFormatted = convertAndFormat(item.price, item.currency, primaryCurrency, rates)
          return (
            <div key={item._id} className="zen-row-compact">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-[14px] text-[var(--fg)]">{item.name}</span>
                <span className="mono text-[12px] text-[var(--fg-subtle)]">
                  {isTrial
                    ? `Ends in ${item.daysLeft}d`
                    : item.daysLeft === 0
                      ? "Due today"
                      : `Due in ${item.daysLeft}d`}
                </span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {!isTrial && (
                  <span className="mono text-[13px] text-[var(--fg)]">{priceFormatted}</span>
                )}
                {!isTrial && (
                  <Button size="xs" variant="outline" onClick={() => handleOpenRecordPayment(item)}>
                    Mark paid
                  </Button>
                )}
              </div>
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
    </section>
  )
}
