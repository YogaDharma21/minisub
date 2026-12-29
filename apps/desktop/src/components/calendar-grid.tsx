import { useState, useMemo } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatCurrencyAmount } from "@/lib/currency"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"

export type CalendarEventType = "start" | "renewal" | "trial_end" | "end"

export interface SubscriptionItem {
  _id: string
  name: string
  icon: string
  color?: string
  price: number
  currency: string
  cycle?: string
  startDate?: string
  nextBilling: string
  endDate?: string
  category: string
  isActive?: boolean
  isTrial?: boolean
  trialEndDate?: string
  account?: string
  isShared?: boolean
  totalMembers?: number
}

export interface CalendarDayEvent {
  subscription: SubscriptionItem
  eventType: CalendarEventType
}

interface CalendarGridProps {
  subscriptions: SubscriptionItem[]
  onSelectSubscription?: (id: string) => void
}

const eventPriority: Record<CalendarEventType, number> = {
  start: 1,
  renewal: 2,
  trial_end: 3,
  end: 4,
}

function parseLocalDate(dateStr: string): Date {
  const parts = dateStr.split("-").map(Number)
  const y = parts[0]
  const m = (parts[1] || 1) - 1
  const d = parts[2] || 1
  return new Date(y, m, d)
}

export function CalendarGrid({ subscriptions, onSelectSubscription }: CalendarGridProps) {
  const { primaryCurrency } = usePrimaryCurrency()
  const [currentDate, setCurrentDate] = useState(new Date())
  const [selectedDay, setSelectedDay] = useState<number>(new Date().getDate())

  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()

  const monthName = currentDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  })

  const firstDay = new Date(year, month, 1).getDay()
  const mondayOffset = (firstDay + 6) % 7
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const billingDays = useMemo(() => {
    const map: Record<number, CalendarDayEvent[]> = {}

    const addEvent = (d: number, event: CalendarDayEvent) => {
      if (d < 1 || d > daysInMonth) return
      if (!map[d]) map[d] = []
      if (
        !map[d].some(
          (e) =>
            e.subscription._id === event.subscription._id &&
            e.eventType === event.eventType
        )
      ) {
        map[d].push(event)
      }
    }

    subscriptions.forEach((sub) => {
      if (sub.isActive === false) return

      const cycle = (sub.cycle || "monthly").toLowerCase()
      const subStart = sub.startDate
        ? parseLocalDate(sub.startDate)
        : parseLocalDate(sub.nextBilling)
      const subEnd = sub.endDate ? parseLocalDate(sub.endDate) : null
      const trialEnd =
        sub.isTrial && sub.trialEndDate ? parseLocalDate(sub.trialEndDate) : null

      const monthStart = new Date(year, month, 1)
      const monthEnd = new Date(year, month, daysInMonth, 23, 59, 59)

      if (subStart.getFullYear() === year && subStart.getMonth() === month) {
        addEvent(subStart.getDate(), { subscription: sub, eventType: "start" })
      }

      if (trialEnd && trialEnd.getFullYear() === year && trialEnd.getMonth() === month) {
        addEvent(trialEnd.getDate(), { subscription: sub, eventType: "trial_end" })
      }

      if (subEnd && subEnd.getFullYear() === year && subEnd.getMonth() === month) {
        addEvent(subEnd.getDate(), { subscription: sub, eventType: "end" })
      }

      if (subEnd && subEnd < monthStart) return
      if (subStart > monthEnd) return

      const monthDiff = (year - subStart.getFullYear()) * 12 + (month - subStart.getMonth())

      if (cycle === "monthly") {
        if (monthDiff > 0) {
          const targetDay = Math.min(subStart.getDate(), daysInMonth)
          const candDate = new Date(year, month, targetDay)
          if (!subEnd || candDate <= subEnd) {
            addEvent(targetDay, { subscription: sub, eventType: "renewal" })
          }
        }
      } else if (cycle === "quarterly") {
        if (monthDiff > 0 && monthDiff % 3 === 0) {
          const targetDay = Math.min(subStart.getDate(), daysInMonth)
          const candDate = new Date(year, month, targetDay)
          if (!subEnd || candDate <= subEnd) {
            addEvent(targetDay, { subscription: sub, eventType: "renewal" })
          }
        }
      } else if (cycle === "semi-annual") {
        if (monthDiff > 0 && monthDiff % 6 === 0) {
          const targetDay = Math.min(subStart.getDate(), daysInMonth)
          const candDate = new Date(year, month, targetDay)
          if (!subEnd || candDate <= subEnd) {
            addEvent(targetDay, { subscription: sub, eventType: "renewal" })
          }
        }
      } else if (cycle === "yearly") {
        if (subStart.getMonth() === month && year > subStart.getFullYear()) {
          const targetDay = Math.min(subStart.getDate(), daysInMonth)
          const candDate = new Date(year, month, targetDay)
          if (!subEnd || candDate <= subEnd) {
            addEvent(targetDay, { subscription: sub, eventType: "renewal" })
          }
        }
      } else if (cycle === "weekly") {
        for (let d = 1; d <= daysInMonth; d++) {
          const candDate = new Date(year, month, d)
          if (candDate > subStart && (!subEnd || candDate <= subEnd)) {
            const diffDays = Math.round(
              (candDate.getTime() - subStart.getTime()) / (1000 * 60 * 60 * 24)
            )
            if (diffDays > 0 && diffDays % 7 === 0) {
              addEvent(d, { subscription: sub, eventType: "renewal" })
            }
          }
        }
      } else if (cycle === "daily") {
        for (let d = 1; d <= daysInMonth; d++) {
          const candDate = new Date(year, month, d)
          if (candDate > subStart && (!subEnd || candDate <= subEnd)) {
            addEvent(d, { subscription: sub, eventType: "renewal" })
          }
        }
      } else if (cycle !== "none") {
        const nbDate = parseLocalDate(sub.nextBilling)
        if (nbDate.getFullYear() === year && nbDate.getMonth() === month) {
          addEvent(nbDate.getDate(), {
            subscription: sub,
            eventType: nbDate.getTime() === subStart.getTime() ? "start" : "renewal",
          })
        }
      }
    })

    Object.keys(map).forEach((key) => {
      const d = Number(key)
      map[d].sort((a, b) => eventPriority[a.eventType] - eventPriority[b.eventType])
    })
    return map
  }, [subscriptions, year, month, daysInMonth])

  const prevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1))
    setSelectedDay(1)
  }

  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1))
    setSelectedDay(1)
  }

  const selectedEvents = billingDays[selectedDay] || []
  const labelForEvent = (type: CalendarEventType) => {
    if (type === "start") return "Starts"
    if (type === "trial_end") return "Trial ends"
    if (type === "end") return "Ends"
    return "Due"
  }

  return (
    <div className="flex flex-col gap-9">
      <div className="flex items-center justify-between gap-4">
        <span className="mono text-[12px] text-[var(--fg-muted)]">{monthName}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Previous month"
            className="flex size-8 cursor-pointer items-center justify-center rounded-[6px] text-[var(--fg-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--fg)]"
          >
            <ChevronLeft className="size-3.5" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Next month"
            className="flex size-8 cursor-pointer items-center justify-center rounded-[6px] text-[var(--fg-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--fg)]"
          >
            <ChevronRight className="size-3.5" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, idx) => (
          <div
            key={`${d}-${idx}`}
            className="pb-1.5 text-center text-[11px] text-[var(--fg-subtle)]"
          >
            {d}
          </div>
        ))}

        {Array.from({ length: mondayOffset }).map((_, idx) => (
          <div key={`empty-${idx}`} className="min-h-[48px]" />
        ))}

        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
          const hasBill = Boolean(billingDays[day] && billingDays[day].length > 0)
          const isSelected = selectedDay === day
          return (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              aria-pressed={isSelected}
              className={cn(
                "mono flex min-h-[48px] cursor-pointer items-center justify-center rounded-[6px] text-[12px] transition-colors",
                isSelected
                  ? "bg-[var(--pigment)] text-[var(--pigment-fg)]"
                  : hasBill
                    ? "bg-[var(--pigment)]/25 text-[var(--fg)] hover:bg-[var(--pigment)]/40"
                    : "text-[var(--fg-muted)] hover:bg-[var(--card)] hover:text-[var(--fg)]"
              )}
            >
              {day}
            </button>
          )
        })}
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="label mono">Day {selectedDay}</h2>
        {selectedEvents.length === 0 ? (
          <p className="py-2 text-[13px] text-[var(--fg-subtle)]">
            Nothing due on day {selectedDay}
          </p>
        ) : (
          <div className="flex flex-col">
            {selectedEvents.map(({ subscription: sub, eventType }) => (
              <button
                key={`${sub._id}-${eventType}`}
                type="button"
                onClick={() => onSelectSubscription?.(sub._id)}
                className="zen-row zen-row-hover cursor-pointer"
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-[14px] text-[var(--fg)]">
                    {sub.name}
                  </span>
                  <span className="text-[12px] text-[var(--fg-subtle)] capitalize">
                    {sub.category}, {labelForEvent(eventType)}
                  </span>
                </span>
                <span className="mono shrink-0 whitespace-nowrap text-[13px] text-[var(--fg)]">
                  {formatCurrencyAmount(sub.price, sub.currency || primaryCurrency)}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
