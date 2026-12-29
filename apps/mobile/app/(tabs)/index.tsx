import React, { useMemo } from "react"
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useRouter } from "expo-router"
import { useQuery } from "convex/react"
import { useAuth } from "@clerk/expo"
import { api } from "@/convex/_generated/api"
import { Numeral } from "@/components/ui/surface"
import { Radii } from "@/constants/theme"
import { convertCurrency, formatCurrencyAmount } from "@/lib/currency"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useThemeColor } from "@/hooks/use-theme-color"
import {
  currentMonthKey,
  monthLabel,
  financeCategoryMeta,
} from "@/constants/finance"

function shortDate(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  })
}

export default function DashboardScreen() {
  const router = useRouter()
  const { colors } = useThemeColor()
  const { isSignedIn } = useAuth()
  const month = currentMonthKey()

  const accounts = useQuery(api.accounts.list, isSignedIn ? {} : "skip")
  const transactions = useQuery(
    api.transactions.list,
    isSignedIn ? { month } : "skip"
  )
  const subscriptions = useQuery(api.subscriptions.list, isSignedIn ? {} : "skip")
  const userSettings = useQuery(api.userSettings.get, isSignedIn ? {} : "skip")

  const { primaryCurrency, rates } = usePrimaryCurrency()

  const stats = useMemo(() => {
    let income = 0
    let expense = 0
    for (const t of transactions || []) {
      const converted = convertCurrency(t.amount, t.currency, primaryCurrency, rates)
      if (t.type === "income") income += converted
      else if (t.type === "expense") expense += converted
    }
    return { income, expense, saved: income - expense }
  }, [transactions, primaryCurrency, rates])

  const netWorth = useMemo(() => {
    if (!accounts) return 0
    return accounts.reduce(
      (sum, a) => sum + convertCurrency(a.balance, a.currency, primaryCurrency, rates),
      0
    )
  }, [accounts, primaryCurrency, rates])

  const subscriptionMonthly = useMemo(() => {
    if (!subscriptions) return 0
    return subscriptions
      .filter((s) => s.isActive !== false)
      .reduce((sum, s) => {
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
  }, [subscriptions, primaryCurrency, rates])

  const comingUp = useMemo(() => {
    return (subscriptions || [])
      .filter((s) => s.isActive !== false)
      .map((s) => ({
        ...s,
        dueDate: s.isTrial && s.trialEndDate ? s.trialEndDate : s.nextBilling,
      }))
      .filter((s) => Boolean(s.dueDate))
      .sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0))
      .slice(0, 3)
  }, [subscriptions])

  const recentTransactions = useMemo(() => {
    return [...(transactions || [])]
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
      .slice(0, 4)
  }, [transactions])

  const nextBill = comingUp[0] ?? null
  const budgetCap = userSettings?.monthlyBudgetCap
  const monthlySpend = stats.expense + subscriptionMonthly
  const capPct =
    budgetCap && budgetCap > 0
      ? Math.max(0, Math.min(100, Math.round((monthlySpend / budgetCap) * 100)))
      : 0

  const loading =
    accounts === undefined ||
    transactions === undefined ||
    userSettings === undefined

  return (
    <SafeAreaView
      edges={["left", "right"]}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 24,
          paddingBottom: 40,
          gap: 36,
        }}
      >
        <View style={{ gap: 10 }}>
          <Text style={{ fontSize: 12, fontWeight: "500", color: colors.mutedText }}>
            {monthLabel(month)}
          </Text>

          {loading ? (
            <ActivityIndicator
              size="small"
              color={colors.mutedText}
              style={{ alignSelf: "flex-start", marginVertical: 10 }}
            />
          ) : (
            <Numeral
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{
                fontSize: 38,
                fontWeight: "400",
                letterSpacing: -1.1,
                lineHeight: 42,
              }}
            >
              {formatCurrencyAmount(netWorth, primaryCurrency)}
            </Numeral>
          )}

          <Text
            style={{
              fontSize: 12,
              color: colors.mutedText,
              fontVariant: ["tabular-nums"],
            }}
          >
            <Text style={{ color: colors.positive }}>
              In {formatCurrencyAmount(stats.income, primaryCurrency)}
            </Text>
            {", out "}
            {formatCurrencyAmount(stats.expense, primaryCurrency)}
            {", kept "}
            {formatCurrencyAmount(stats.saved, primaryCurrency)}
          </Text>
        </View>

        <View
          style={{
            backgroundColor: colors.pigment,
            borderRadius: Radii.card,
            paddingHorizontal: 20,
            paddingVertical: 18,
            gap: 14,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "baseline",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <Text
              style={{
                fontSize: 12,
                color: colors.pigmentMuted,
              }}
            >
              {budgetCap ? "Monthly cap" : "Recurring monthly"}
            </Text>
            <Text
              style={{
                fontSize: 13,
                color: colors.pigmentForeground,
                fontVariant: ["tabular-nums"],
              }}
            >
              {budgetCap
                ? `${formatCurrencyAmount(monthlySpend, primaryCurrency)} of ${formatCurrencyAmount(budgetCap, primaryCurrency)}`
                : formatCurrencyAmount(subscriptionMonthly, primaryCurrency)}
            </Text>
          </View>

          {budgetCap ? (
            <View
              style={{
                height: 4,
                borderRadius: Radii.cell,
                backgroundColor: "rgba(242, 244, 248, 0.22)",
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  height: "100%",
                  width: `${capPct}%`,
                  borderRadius: Radii.cell,
                  backgroundColor: colors.pigmentForeground,
                }}
              />
            </View>
          ) : null}

          {nextBill ? (
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => router.push(`/subscriptions/${nextBill._id}` as never)}
              style={{
                minHeight: 28,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <Text
                numberOfLines={1}
                style={{
                  fontSize: 12,
                  color: colors.pigmentForeground,
                  flexShrink: 1,
                }}
              >
                Next due {nextBill.name}
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  color: colors.pigmentForeground,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {shortDate(nextBill.dueDate)}
              </Text>
            </TouchableOpacity>
          ) : !budgetCap ? (
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => router.push("/modal/preferences" as never)}
              style={{ minHeight: 28, justifyContent: "center" }}
            >
              <Text style={{ fontSize: 12, color: colors.pigmentForeground }}>
                Set monthly cap
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={{ gap: 6 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingBottom: 6,
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: "500", color: colors.mutedText }}>
              Coming up
            </Text>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => router.push("/(tabs)/subscriptions" as never)}
              style={{ minHeight: 32, justifyContent: "center", paddingHorizontal: 4 }}
            >
              <Text style={{ fontSize: 12, color: colors.mutedText }}>All</Text>
            </TouchableOpacity>
          </View>

          {subscriptions === undefined ? (
            <ActivityIndicator
              size="small"
              color={colors.mutedText}
              style={{ alignSelf: "flex-start", marginVertical: 12 }}
            />
          ) : comingUp.length === 0 ? (
            <Text style={{ fontSize: 13, color: colors.mutedText, paddingVertical: 12 }}>
              No upcoming bills
            </Text>
          ) : (
            comingUp.map((sub) => (
              <TouchableOpacity
                key={sub._id}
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
                    style={{ fontSize: 14, fontWeight: "400", color: colors.text }}
                  >
                    {sub.name}
                  </Text>
                  <Text
                    style={{
                      fontSize: 12,
                      color: colors.subtleText,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {shortDate(sub.dueDate)}
                  </Text>
                </View>
                <Numeral style={{ fontSize: 13, fontWeight: "400" }}>
                  {formatCurrencyAmount(
                    convertCurrency(sub.price, sub.currency, primaryCurrency, rates),
                    primaryCurrency
                  )}
                </Numeral>
              </TouchableOpacity>
            ))
          )}
        </View>

        <View style={{ gap: 6 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingBottom: 6,
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: "500", color: colors.mutedText }}>
              Recent
            </Text>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => router.push("/(tabs)/transactions" as never)}
              style={{ minHeight: 32, justifyContent: "center", paddingHorizontal: 4 }}
            >
              <Text style={{ fontSize: 12, color: colors.mutedText }}>Ledger</Text>
            </TouchableOpacity>
          </View>

          {transactions === undefined ? (
            <ActivityIndicator
              size="small"
              color={colors.mutedText}
              style={{ alignSelf: "flex-start", marginVertical: 12 }}
            />
          ) : recentTransactions.length === 0 ? (
            <Text style={{ fontSize: 13, color: colors.mutedText, paddingVertical: 12 }}>
              No entries yet this month
            </Text>
          ) : (
            recentTransactions.map((t) => {
              const meta = financeCategoryMeta(t.category)
              const isIncome = t.type === "income"
              const isTransfer = t.type === "transfer"
              return (
                <TouchableOpacity
                  key={t._id}
                  activeOpacity={0.75}
                  onPress={() => router.push("/(tabs)/transactions" as never)}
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
                      style={{ fontSize: 14, fontWeight: "400", color: colors.text }}
                    >
                      {t.note || meta.label}
                    </Text>
                    <Text
                      style={{
                        fontSize: 12,
                        color: colors.subtleText,
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      {shortDate(t.date)}
                    </Text>
                  </View>
                  <Numeral
                    style={{
                      fontSize: 13,
                      fontWeight: "400",
                      color: isIncome
                        ? colors.positive
                        : isTransfer
                        ? colors.mutedText
                        : colors.text,
                    }}
                  >
                    {isIncome ? "+" : isTransfer ? "" : "-"}
                    {formatCurrencyAmount(
                      convertCurrency(t.amount, t.currency, primaryCurrency, rates),
                      primaryCurrency
                    )}
                  </Numeral>
                </TouchableOpacity>
              )
            })
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}
