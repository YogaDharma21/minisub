import React, { useRef } from "react"
import { View, Text, TouchableOpacity, Platform } from "react-native"
import { useRouter } from "expo-router"
import { format } from "date-fns"
import Swipeable from "react-native-gesture-handler/Swipeable"
import * as Haptics from "expo-haptics"
import { Check, Play, Pause } from "lucide-react-native"
import { Numeral } from "@/components/ui/surface"
import { convertAndFormat, formatCurrencyAmount } from "@/lib/currency"
import { useThemeColor } from "@/hooks/use-theme-color"

export interface SubscriptionItemProps {
  _id: string
  name: string
  icon: string
  color?: string
  price: number
  currency: string
  cycle: string
  category: string
  startDate?: string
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
}

interface SubscriptionCardProps {
  sub: SubscriptionItemProps
  primaryCurrency?: string
  rates?: Record<string, number>
  onRecordPayment?: (sub: SubscriptionItemProps) => void
  onTogglePause?: (sub: SubscriptionItemProps) => void
}

function cycleLabel(cycle?: string) {
  if (!cycle) return "Monthly"
  const c = cycle.toLowerCase()
  if (c === "none") return "One time"
  return c.charAt(0).toUpperCase() + c.slice(1)
}

export function SubscriptionCard({
  sub,
  primaryCurrency = "USD",
  rates,
  onRecordPayment,
  onTogglePause,
}: SubscriptionCardProps) {
  const router = useRouter()
  const { colors } = useThemeColor()
  const swipeableRef = useRef<Swipeable>(null)

  const triggerHaptic = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    }
  }

  const isTrial = !!sub.isTrial
  const isPaused = sub.isActive === false
  const showConverted = primaryCurrency && primaryCurrency !== sub.currency

  const dateText = isPaused
    ? "Canceled"
    : isTrial && sub.trialEndDate
    ? `Trial ends ${format(new Date(sub.trialEndDate), "MMM d")}`
    : `Next ${format(new Date(sub.nextBilling || new Date()), "MMM d")}`

  const rightLabel = isPaused ? "Resume" : "Pause"
  const RightIcon = isPaused ? Play : Pause
  const rightColor = isPaused ? colors.amber : colors.destructive
  const rightBg = isPaused ? colors.amberBackground : colors.destructiveBackground

  const renderLeftActions = () => (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={() => {
        triggerHaptic()
        swipeableRef.current?.close()
        onRecordPayment?.(sub)
      }}
      style={{
        width: 88,
        height: "100%",
        backgroundColor: colors.emeraldBackground,
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
      }}
    >
      <Check size={16} color={colors.emerald} />
      <Text style={{ fontSize: 11, fontWeight: "500", color: colors.emerald }}>
        Mark paid
      </Text>
    </TouchableOpacity>
  )

  const renderRightActions = () => (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={() => {
        triggerHaptic()
        swipeableRef.current?.close()
        onTogglePause?.(sub)
      }}
      style={{
        width: 88,
        height: "100%",
        backgroundColor: rightBg,
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
      }}
    >
      <RightIcon size={16} color={rightColor} />
      <Text style={{ fontSize: 11, fontWeight: "500", color: rightColor }}>
        {rightLabel}
      </Text>
    </TouchableOpacity>
  )

  const rowContent = (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={() => router.push(`/subscriptions/${sub._id}` as never)}
      style={{
        width: "100%",
        minHeight: 54,
        paddingVertical: 12,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 16,
        backgroundColor: colors.background,
        borderBottomWidth: 1,
        borderBottomColor: colors.borderLight,
      }}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text
          numberOfLines={1}
          style={{
            fontSize: 14,
            fontWeight: "400",
            color: isPaused ? colors.mutedText : colors.text,
          }}
        >
          {sub.name}
        </Text>
        <Text
          numberOfLines={1}
          style={{
            fontSize: 12,
            color: colors.subtleText,
            fontVariant: ["tabular-nums"],
          }}
        >
          {cycleLabel(sub.cycle)}, {dateText}
        </Text>
      </View>

      <Numeral
        style={{
          fontSize: 13,
          fontWeight: "400",
          color: isPaused ? colors.mutedText : colors.text,
        }}
      >
        {showConverted
          ? convertAndFormat(sub.price, sub.currency, primaryCurrency, rates)
          : formatCurrencyAmount(sub.price, sub.currency)}
      </Numeral>
    </TouchableOpacity>
  )

  if (Platform.OS === "web") {
    return rowContent
  }

  return (
    <Swipeable
      ref={swipeableRef}
      friction={2}
      overshootLeft={false}
      overshootRight={false}
      onSwipeableWillOpen={triggerHaptic}
      renderLeftActions={renderLeftActions}
      renderRightActions={renderRightActions}
    >
      {rowContent}
    </Swipeable>
  )
}
