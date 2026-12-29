"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { convertAndFormat, formatCurrencyAmount } from "@/lib/currency"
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

export function CalendarGrid({ subscriptions }: CalendarGridProps) {
  const { primaryCurrency, rates } = usePrimaryCurrency()
  const [currentDate, setCurrentDate] = useState(new Date())
  const [selectedDay, setSelectedDay] = useState<number>(new Date().getDate())

  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()

  const monthName = currentDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  })

  // Monday-first weekday offset to match Zen prototype
  const firstDay = (new Date(year, month, 1).getDay() + 6) % 7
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

      if (
        trialEnd &&
        trialEnd.getFullYear() === year &&
        trialEnd.getMonth() === month
      ) {
        addEvent(trialEnd.getDate(), {
          subscription: sub,
          eventType: "trial_end",
        })
      }

      if (subEnd && subEnd.getFullYear() === year && subEnd.getMonth() === month) {
        addEvent(subEnd.getDate(), { subscription: sub, eventType: "end" })
      }

      if (subEnd && subEnd < monthStart) return
      if (subStart > monthEnd) return

      const monthDiff =
        (year - subStart.getFullYear()) * 12 + (month - subStart.getMonth())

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
          if (nbDate.getTime() === subStart.getTime()) {
            addEvent(nbDate.getDate(), { subscription: sub, eventType: "start" })
          } else {
            addEvent(nbDate.getDate(), {
              subscription: sub,
              eventType: "renewal",
            })
          }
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

  const eventLabel = (eventType: CalendarEventType) => {
    if (eventType === "start") return "Starts"
    if (eventType === "trial_end") return "Trial ends"
    if (eventType === "end") return "Ends"
    return "Due"
  }

  return (
    <div className="flex flex-col gap-9">
      <div className="flex items-center justify-between gap-4">
        <span className="numeral text-[12px] text-fg-muted">{monthName}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Previous month"
            className="inline-flex size-8 items-center justify-center rounded-[6px] text-fg-muted transition-colors hover:bg-surface hover:text-fg"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Next month"
            className="inline-flex size-8 items-center justify-center rounded-[6px] text-fg-muted transition-colors hover:bg-surface hover:text-fg"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      {/* Open grid, subtle #506384 tonal fill for days with bills, zero dots */}
      <div className="grid grid-cols-7 gap-1.5">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, idx) => (
          <div
            key={`${d}-${idx}`}
            className="pb-1.5 text-center text-[11px] text-fg-subtle"
          >
            {d}
          </div>
        ))}

        {Array.from({ length: firstDay }).map((_, i) => (
          <div key={`empty-${i}`} className="min-h-[48px]" />
        ))}

        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const day = idx + 1
          const hasBill = (billingDays[day]?.length ?? 0) > 0
          const isSelected = selectedDay === day

          return (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              aria-pressed={isSelected}
              className={cn(
                "numeral flex min-h-[48px] items-center justify-center rounded-[6px] text-[12px] transition-colors",
                isSelected
                  ? "bg-pigment font-medium text-pigment-fg"
                  : hasBill
                    ? "bg-pigment/22 text-fg hover:bg-pigment/35"
                    : "text-fg-muted hover:bg-card hover:text-fg"
              )}
            >
              {day}
            </button>
          )
        })}
      </div>

      {/* Selected day hairline bill list */}
      <section className="flex flex-col gap-3">
        <h2 className="label numeral">Day {selectedDay}</h2>
        {selectedEvents.length === 0 ? (
          <p className="py-2 text-[13px] text-fg-subtle">
            Nothing due on day {selectedDay}.
          </p>
        ) : (
          <div className="flex flex-col">
            {selectedEvents.map(({ subscription: sub, eventType }) => {
              const showConverted =
                primaryCurrency && primaryCurrency !== sub.currency
              return (
                <Link
                  key={`${sub._id}-${eventType}`}
                  href={`/subscriptions/${sub._id}`}
                  className="zen-row zen-row-click"
                >
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-[14px] text-fg">
                      {sub.name}
                    </span>
                    <span className="text-[12px] capitalize text-fg-subtle">
                      {sub.category}, {eventLabel(eventType)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="numeral whitespace-nowrap text-[13px] text-fg">
                      {showConverted
                        ? convertAndFormat(
                            sub.price,
                            sub.currency,
                            primaryCurrency,
                            rates
                          )
                        : formatCurrencyAmount(sub.price, sub.currency)}
                    </span>
                  </span>
                </Link>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
