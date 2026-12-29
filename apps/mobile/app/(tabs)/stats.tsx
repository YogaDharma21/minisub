import React from "react"
import { ScrollView, ActivityIndicator } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useQuery } from "convex/react"
import { useAuth } from "@clerk/expo"
import { api } from "@/convex/_generated/api"
import { FinanceAnalytics } from "@/components/finance-analytics"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useThemeColor } from "@/hooks/use-theme-color"
import { currentMonthKey, lastMonths } from "@/constants/finance"

const MONTHS = lastMonths(6)

export default function StatsScreen() {
  const { colors } = useThemeColor()
  const { isSignedIn } = useAuth()
  const transactions = useQuery(api.transactions.list, isSignedIn ? {} : "skip")

  const { primaryCurrency, rates } = usePrimaryCurrency()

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
        }}
      >
        {transactions ? (
          <FinanceAnalytics
            transactions={transactions}
            months={MONTHS}
            currentMonth={currentMonthKey()}
            primaryCurrency={primaryCurrency}
            rates={rates}
          />
        ) : (
          <ActivityIndicator
            size="small"
            color={colors.mutedText}
            style={{ marginTop: 28 }}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  )
}
