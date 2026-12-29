import React, { useState, useMemo } from "react"
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useQuery, useMutation } from "convex/react"
import { useAuth } from "@clerk/expo"
import { api } from "@/convex/_generated/api"
import { differenceInDays } from "date-fns"
import { SubscriptionCard, SubscriptionItemProps } from "@/components/subscription-card"
import { RecordPaymentSheet, RecordPaymentTarget } from "@/components/record-payment-sheet"
import { Radii } from "@/constants/theme"
import { convertCurrency, formatCurrencyAmount } from "@/lib/currency"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useThemeColor } from "@/hooks/use-theme-color"
import { useAlert } from "@/hooks/use-alert"

export type StatusFilter = "active" | "due_soon" | "trial" | "canceled" | "all"

export default function SubscriptionsScreen() {
  const { colors } = useThemeColor()
  const { isSignedIn } = useAuth()

  const subscriptions = useQuery(api.subscriptions.list, isSignedIn ? {} : "skip")
  const suspendMutation = useMutation(api.subscriptions.suspend)

  const { primaryCurrency, rates } = usePrimaryCurrency()
  const { showToast, showAddSubscription } = useAlert()
  const [paymentSheetSub, setPaymentSheetSub] = useState<RecordPaymentTarget | null>(null)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active")
  const [searchQuery, setSearchQuery] = useState("")

  const handleRecordPayment = (sub: SubscriptionItemProps) => {
    setPaymentSheetSub(sub as unknown as RecordPaymentTarget)
  }

  const handleTogglePause = async (sub: SubscriptionItemProps) => {
    try {
      await suspendMutation({ id: sub._id as never })
      showToast(sub.isActive === false ? "Bill resumed" : "Bill paused", "info")
    } catch {
      showToast("Failed to update bill", "error")
    }
  }

  const { monthlyTotalConverted, yearlyTotalConverted } = useMemo(() => {
    if (!subscriptions) return { monthlyTotalConverted: 0, yearlyTotalConverted: 0 }

    const activeSubs = subscriptions.filter((s) => s.isActive !== false)
    const monthlyTotalConverted = activeSubs.reduce((sum, s) => {
      const cycle = (s.cycle || "monthly").toLowerCase()
      let nativeMonthly = s.price
      if (cycle === "quarterly") nativeMonthly = s.price / 3
      else if (cycle === "semi-annual") nativeMonthly = s.price / 6
      else if (cycle === "yearly") nativeMonthly = s.price / 12
      else if (cycle === "weekly") nativeMonthly = s.price * 4.33
      else if (cycle === "daily") nativeMonthly = s.price * 30
      else if (cycle === "none") nativeMonthly = 0
      return sum + convertCurrency(nativeMonthly, s.currency, primaryCurrency, rates)
    }, 0)

    return {
      monthlyTotalConverted,
      yearlyTotalConverted: monthlyTotalConverted * 12,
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
        const dateStr = s.isTrial && s.trialEndDate ? s.trialEndDate : s.nextBilling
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

    const q = searchQuery.toLowerCase().trim()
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
        a.isTrial && a.trialEndDate ? a.trialEndDate : a.nextBilling || "9999-12-31"
      ).getTime()
      const dateB = new Date(
        b.isTrial && b.trialEndDate ? b.trialEndDate : b.nextBilling || "9999-12-31"
      ).getTime()
      return (isNaN(dateA) ? 0 : dateA) - (isNaN(dateB) ? 0 : dateB)
    })
  }, [subscriptions, statusFilter, searchQuery])

  const statusTabs: { value: StatusFilter; label: string }[] = [
    { value: "active", label: "Active" },
    { value: "due_soon", label: "Due soon" },
    { value: "trial", label: "Trials" },
    { value: "canceled", label: "Canceled" },
    { value: "all", label: "All" },
  ]

  return (
    <SafeAreaView
      edges={["left", "right"]}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 18,
          paddingBottom: 40,
          gap: 24,
        }}
      >
        <View
          style={{
            backgroundColor: colors.pigment,
            borderRadius: Radii.card,
            paddingHorizontal: 20,
            paddingVertical: 18,
          }}
        >
          {subscriptions === undefined ? (
            <ActivityIndicator size="small" color={colors.pigmentForeground} />
          ) : (
            <View
              style={{
                flexDirection: "row",
                alignItems: "baseline",
                justifyContent: "space-between",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <View style={{ gap: 4 }}>
                <Text style={{ fontSize: 12, color: colors.pigmentMuted }}>
                  Monthly
                </Text>
                <Text
                  style={{
                    fontSize: 28,
                    fontWeight: "400",
                    letterSpacing: -0.6,
                    color: colors.pigmentForeground,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {formatCurrencyAmount(monthlyTotalConverted, primaryCurrency)}
                </Text>
              </View>

              <View style={{ alignItems: "flex-end", gap: 4 }}>
                <Text style={{ fontSize: 12, color: colors.pigmentMuted }}>
                  Yearly
                </Text>
                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: "400",
                    color: colors.pigmentForeground,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {formatCurrencyAmount(yearlyTotalConverted, primaryCurrency)}
                </Text>
              </View>
            </View>
          )}
        </View>

        <View style={{ gap: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search bills"
              placeholderTextColor={colors.subtleText}
              accessibilityLabel="Search bills"
              autoCapitalize="none"
              style={{
                flex: 1,
                minHeight: 44,
                borderRadius: Radii.control,
                backgroundColor: colors.well,
                paddingHorizontal: 12,
                fontSize: 13,
                color: colors.text,
              }}
            />
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={showAddSubscription}
              style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 4 }}
            >
              <Text style={{ fontSize: 12, fontWeight: "500", color: colors.mutedText }}>
                Add bill
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 16, alignItems: "center" }}
          >
            {statusTabs.map((tab) => {
              const active = statusFilter === tab.value
              return (
                <TouchableOpacity
                  key={tab.value}
                  activeOpacity={0.75}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => setStatusFilter(tab.value)}
                  style={{
                    minHeight: 36,
                    justifyContent: "center",
                    borderBottomWidth: 1,
                    borderBottomColor: active ? colors.text : "transparent",
                    paddingBottom: 2,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: active ? "500" : "400",
                      color: active ? colors.text : colors.subtleText,
                    }}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </ScrollView>
        </View>

        {subscriptions === undefined ? (
          <ActivityIndicator size="small" color={colors.mutedText} style={{ marginTop: 12 }} />
        ) : filteredSubs.length === 0 ? (
          <Text style={{ fontSize: 13, color: colors.mutedText, paddingVertical: 16 }}>
            No bills in this view
          </Text>
        ) : (
          <View>
            {filteredSubs.map((sub) => (
              <SubscriptionCard
                key={sub._id}
                sub={sub}
                primaryCurrency={primaryCurrency}
                rates={rates}
                onRecordPayment={handleRecordPayment}
                onTogglePause={handleTogglePause}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <RecordPaymentSheet
        visible={!!paymentSheetSub}
        onClose={() => setPaymentSheetSub(null)}
        subscription={paymentSheetSub}
        rates={rates}
      />
    </SafeAreaView>
  )
}
