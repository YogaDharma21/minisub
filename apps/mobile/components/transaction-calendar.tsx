import React, { useMemo } from "react"
import { View, Text, TouchableOpacity } from "react-native"
import { useRouter } from "expo-router"
import { Radii } from "@/constants/theme"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useThemeColor } from "@/hooks/use-theme-color"
import { convertCurrency, formatCurrencyAmount } from "@/lib/currency"
import { Numeral } from "@/components/ui/surface"

interface TransactionCalendarProps {
  transactions: {
    _id: string
    type: string
    amount: number
    currency: string
    category: string
    date: string
    note?: string
    icon?: string
    color?: string
  }[]
}

export function TransactionCalendar({ transactions }: TransactionCalendarProps) {
  const router = useRouter()
  const { colors } = useThemeColor()
  const { primaryCurrency, rates } = usePrimaryCurrency()

  const dailyTotals = useMemo(() => {
    const now = new Date()
    const days: {
      date: string
      label: string
      income: number
      expense: number
      count: number
    }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
      const items = transactions.filter((t) => t.date === key)
      let income = 0
      let expense = 0
      for (const t of items) {
        const converted = convertCurrency(t.amount, t.currency, primaryCurrency, rates)
        if (t.type === "income") income += converted
        else if (t.type === "expense") expense += converted
      }
      days.push({
        date: key,
        label: d.toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
        }),
        income,
        expense,
        count: items.length,
      })
    }
    return days
  }, [transactions, primaryCurrency, rates])

  const maxFlow = Math.max(1, ...dailyTotals.map((d) => d.income + d.expense))

  return (
    <View style={{ gap: 12 }}>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Text style={{ fontSize: 12, fontWeight: "500", color: colors.mutedText }}>
          Last 7 days
        </Text>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => router.push("/(tabs)/transactions" as never)}
          style={{ minHeight: 32, justifyContent: "center" }}
        >
          <Text style={{ fontSize: 12, color: colors.mutedText }}>Ledger</Text>
        </TouchableOpacity>
      </View>

      <View>
        {dailyTotals.map((d) => (
          <View
            key={d.date}
            style={{
              paddingVertical: 12,
              gap: 8,
              borderBottomWidth: 1,
              borderBottomColor: colors.borderLight,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <Text style={{ fontSize: 13, color: colors.text }}>{d.label}</Text>
              {d.count === 0 ? (
                <Text style={{ fontSize: 12, color: colors.subtleText }}>
                  None
                </Text>
              ) : (
                <Numeral style={{ fontSize: 12, color: colors.mutedText }}>
                  <Text style={{ color: colors.positive }}>
                    +{formatCurrencyAmount(d.income, primaryCurrency)}
                  </Text>
                  {"  "}
                  -{formatCurrencyAmount(d.expense, primaryCurrency)}
                </Numeral>
              )}
            </View>
            <View
              style={{
                flexDirection: "row",
                height: 3,
                borderRadius: Radii.cell,
                backgroundColor: colors.surfaceHover,
                overflow: "hidden",
                gap: 2,
              }}
            >
              <View
                style={{
                  height: "100%",
                  width: `${((d.income / maxFlow) * 100).toFixed(1)}%` as `${number}%`,
                  backgroundColor: colors.signal,
                  borderRadius: Radii.cell,
                }}
              />
              <View
                style={{
                  height: "100%",
                  width: `${((d.expense / maxFlow) * 100).toFixed(1)}%` as `${number}%`,
                  backgroundColor: colors.pigment,
                  borderRadius: Radii.cell,
                }}
              />
            </View>
          </View>
        ))}
      </View>
    </View>
  )
}
