import React, { useState, useMemo } from "react"
import { View, Text, TouchableOpacity } from "react-native"
import { useRouter } from "expo-router"
import { ChevronLeft, ChevronRight } from "lucide-react-native"
import { Radii } from "@/constants/theme"
import { Numeral } from "@/components/ui/surface"
import { convertAndFormat } from "@/lib/currency"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useThemeColor } from "@/hooks/use-theme-color"

export type CalendarEventType = "start" | "renewal" | "trial_end" | "end"

export interface CalendarSubscriptionItem {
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
  subscription: CalendarSubscriptionItem
  eventType: CalendarEventType
}

interface CalendarGridProps {
  subscriptions: CalendarSubscriptionItem[]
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
  const router = useRouter()
  const { colors } = useThemeColor()
  const { primaryCurrency, rates } = usePrimaryCurrency()
  const [currentDate, setCurrentDate] = useState(new Date())
  const [selectedDay, setSelectedDay] = useState<number>(new Date().getDate())

  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()

  const monthName = currentDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  })

  const firstDayOfWeek = new Date(year, month, 1).getDay()
  const mondayOffset = (firstDayOfWeek + 6) % 7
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
        addEvent(subStart.getDate(), {
          subscription: sub,
          eventType: "start",
        })
      }

      if (trialEnd && trialEnd.getFullYear() === year && trialEnd.getMonth() === month) {
        addEvent(trialEnd.getDate(), {
          subscription: sub,
          eventType: "trial_end",
        })
      }

      if (subEnd && subEnd.getFullYear() === year && subEnd.getMonth() === month) {
        addEvent(subEnd.getDate(), {
          subscription: sub,
          eventType: "end",
        })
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
        if (monthDiff > 0 && monthDiff % 12 === 0) {
          const targetDay = Math.min(subStart.getDate(), daysInMonth)
          const candDate = new Date(year, month, targetDay)
          if (!subEnd || candDate <= subEnd) {
            addEvent(targetDay, { subscription: sub, eventType: "renewal" })
          }
        }
      } else if (cycle === "weekly") {
        let cursor = new Date(subStart.getTime())
        while (cursor <= monthEnd) {
          if (cursor >= monthStart && (!subEnd || cursor <= subEnd)) {
            addEvent(cursor.getDate(), { subscription: sub, eventType: "renewal" })
          }
          cursor = new Date(cursor.getTime() + 7 * 24 * 60 * 60 * 1000)
        }
      } else if (cycle === "daily") {
        for (let d = 1; d <= daysInMonth; d++) {
          const candDate = new Date(year, month, d)
          if (candDate >= subStart && (!subEnd || candDate <= subEnd)) {
            addEvent(d, { subscription: sub, eventType: "renewal" })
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

  return (
    <View style={{ gap: 28 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text style={{ fontSize: 13, fontWeight: "500", color: colors.text }}>
          {monthName}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <TouchableOpacity
            onPress={prevMonth}
            accessibilityLabel="Previous month"
            style={{
              width: 44,
              height: 44,
              borderRadius: Radii.control,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ChevronLeft size={16} color={colors.mutedText} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={nextMonth}
            accessibilityLabel="Next month"
            style={{
              width: 44,
              height: 44,
              borderRadius: Radii.control,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ChevronRight size={16} color={colors.mutedText} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: "row" }}>
          {["M", "T", "W", "T", "F", "S", "S"].map((day, i) => (
            <View key={i} style={{ width: `${100 / 7}%`, alignItems: "center", paddingBottom: 6 }}>
              <Text style={{ fontSize: 11, color: colors.subtleText }}>
                {day}
              </Text>
            </View>
          ))}
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {Array.from({ length: mondayOffset }).map((_, i) => (
            <View key={`empty-${i}`} style={{ width: `${100 / 7}%`, height: 48 }} />
          ))}

          {Array.from({ length: daysInMonth }).map((_, i) => {
            const d = i + 1
            const hasBill = (billingDays[d] || []).length > 0
            const isSelected = selectedDay === d

            return (
              <View
                key={`day-${d}`}
                style={{ width: `${100 / 7}%`, padding: 2 }}
              >
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => setSelectedDay(d)}
                  style={{
                    minHeight: 44,
                    borderRadius: Radii.control,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: isSelected
                      ? colors.pigment
                      : hasBill
                      ? "rgba(80, 99, 132, 0.24)"
                      : "transparent",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: isSelected || hasBill ? "500" : "400",
                      color: isSelected
                        ? colors.pigmentForeground
                        : hasBill
                        ? colors.text
                        : colors.mutedText,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {d}
                  </Text>
                </TouchableOpacity>
              </View>
            )
          })}
        </View>
      </View>

      <View style={{ gap: 6 }}>
        <Text
          style={{
            fontSize: 12,
            fontWeight: "500",
            color: colors.mutedText,
            fontVariant: ["tabular-nums"],
            paddingBottom: 6,
          }}
        >
          Day {selectedDay}
        </Text>

        {selectedEvents.length === 0 ? (
          <Text style={{ fontSize: 13, color: colors.mutedText, paddingVertical: 12 }}>
            Nothing due on day {selectedDay}
          </Text>
        ) : (
          selectedEvents.map((ev, idx) => {
            const sub = ev.subscription
            const eventLabel =
              ev.eventType === "trial_end"
                ? "Trial ends"
                : ev.eventType === "start"
                ? "Start date"
                : ev.eventType === "end"
                ? "Ends"
                : sub.category
            return (
              <TouchableOpacity
                key={`${sub._id}-${ev.eventType}-${idx}`}
                activeOpacity={0.75}
                onPress={() => router.push(`/subscriptions/${sub._id}` as never)}
                style={{
                  minHeight: 54,
                  paddingVertical: 12,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 16,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.borderLight,
                }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    numberOfLines={1}
                    style={{ fontSize: 14, color: colors.text }}
                  >
                    {sub.name}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.subtleText, textTransform: "capitalize" }}>
                    {eventLabel}
                  </Text>
                </View>
                <Numeral style={{ fontSize: 13 }}>
                  {convertAndFormat(sub.price, sub.currency, primaryCurrency, rates)}
                </Numeral>
              </TouchableOpacity>
            )
          })
        )}
      </View>
    </View>
  )
}
