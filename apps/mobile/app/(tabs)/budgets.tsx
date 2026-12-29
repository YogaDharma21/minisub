import React, { useMemo, useState } from "react"
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useMutation, useQuery } from "convex/react"
import { useAuth } from "@clerk/expo"
import { api } from "@/convex/_generated/api"
import { ChevronLeft, ChevronRight } from "lucide-react-native"
import { Numeral } from "@/components/ui/surface"
import { Radii } from "@/constants/theme"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useThemeColor } from "@/hooks/use-theme-color"
import { useAlert } from "@/hooks/use-alert"
import { convertCurrency, formatCurrencyAmount } from "@/lib/currency"
import {
  financeCategoryMeta,
  currentMonthKey,
  shiftMonth,
} from "@/constants/finance"

export default function BudgetsScreen() {
  const { colors } = useThemeColor()
  const { isSignedIn } = useAuth()
  const { showAlert, showToast, showAddBudget } = useAlert()
  const [month, setMonth] = useState(currentMonthKey())

  const budgets = useQuery(api.budgets.list, isSignedIn ? { month } : "skip")
  const transactions = useQuery(
    api.transactions.list,
    isSignedIn ? { month } : "skip"
  )
  const removeMutation = useMutation(api.budgets.remove)

  const { primaryCurrency, rates } = usePrimaryCurrency()

  const rows = useMemo(() => {
    const txns = transactions || []
    return (budgets || [])
      .map((b) => {
        const meta = financeCategoryMeta(b.category)
        const spentNative = txns
          .filter((t) => t.type === "expense" && t.category === b.category)
          .reduce((s, t) => s + t.amount, 0)
        const spent = convertCurrency(spentNative, b.currency, primaryCurrency, rates)
        const cap = convertCurrency(b.amount, b.currency, primaryCurrency, rates)
        const pct = cap > 0 ? Math.round((spent / cap) * 100) : 0
        return { budget: b, meta, spent, cap, pct }
      })
      .sort((a, b) => b.pct - a.pct)
  }, [budgets, transactions, primaryCurrency, rates])

  const totals = useMemo(() => {
    const cap = rows.reduce((s, r) => s + r.cap, 0)
    const spent = rows.reduce((s, r) => s + r.spent, 0)
    return {
      cap,
      spent,
      pct: cap > 0 ? Math.min(100, Math.round((spent / cap) * 100)) : 0,
    }
  }, [rows])

  const handleDelete = (id: string, label: string) => {
    showAlert({
      title: "Remove budget",
      message: `Remove monthly cap for ${label}?`,
      icon: "warning",
      buttons: [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              await removeMutation({ id: id as never })
              showToast("Budget removed", "success")
            } catch {
              showToast("Failed to remove budget", "error")
            }
          },
        },
      ],
    })
  }

  return (
    <SafeAreaView
      edges={["left", "right"]}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 40,
          gap: 28,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <TouchableOpacity
              activeOpacity={0.75}
              accessibilityLabel="Previous month"
              onPress={() => setMonth(shiftMonth(month, -1))}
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
            <Text
              style={{
                fontSize: 12,
                color: colors.mutedText,
                fontVariant: ["tabular-nums"],
              }}
            >
              {month}
            </Text>
            <TouchableOpacity
              activeOpacity={0.75}
              accessibilityLabel="Next month"
              onPress={() => setMonth(shiftMonth(month, 1))}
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

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={showAddBudget}
            style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 4 }}
          >
            <Text style={{ fontSize: 12, fontWeight: "500", color: colors.mutedText }}>
              Add budget
            </Text>
          </TouchableOpacity>
        </View>

        <View style={{ gap: 12 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "baseline",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <Numeral
              style={{
                fontSize: 32,
                fontWeight: "400",
                letterSpacing: -0.8,
                lineHeight: 36,
              }}
            >
              {formatCurrencyAmount(totals.spent, primaryCurrency)}
            </Numeral>
            <Text
              style={{
                fontSize: 13,
                color: colors.mutedText,
                fontVariant: ["tabular-nums"],
              }}
            >
              of {formatCurrencyAmount(totals.cap, primaryCurrency)}
            </Text>
          </View>

          <View
            style={{
              height: 4,
              borderRadius: Radii.cell,
              backgroundColor: colors.surfaceHover,
              overflow: "hidden",
            }}
          >
            <View
              style={{
                height: "100%",
                width: `${totals.pct}%`,
                borderRadius: Radii.cell,
                backgroundColor:
                  totals.spent > totals.cap && totals.cap > 0
                    ? colors.negative
                    : totals.pct >= 85
                    ? colors.warning
                    : colors.signal,
              }}
            />
          </View>
        </View>

        {budgets === undefined || transactions === undefined ? (
          <ActivityIndicator size="small" color={colors.mutedText} style={{ marginTop: 12 }} />
        ) : rows.length === 0 ? (
          <Text style={{ fontSize: 13, color: colors.mutedText, paddingVertical: 12 }}>
            No budgets for {month}
          </Text>
        ) : (
          <View>
            {rows.map(({ budget, meta, spent, cap, pct }) => {
              const barPct = Math.min(100, Math.max(0, pct))
              const barColor =
                spent > cap
                  ? colors.negative
                  : pct >= 75
                  ? colors.warning
                  : colors.signal
              return (
                <TouchableOpacity
                  key={budget._id}
                  activeOpacity={0.75}
                  onPress={() => handleDelete(budget._id, meta.label)}
                  accessibilityHint="Tap to remove budget"
                  style={{
                    minHeight: 56,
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
                      alignItems: "center",
                      gap: 12,
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{ fontSize: 14, color: colors.text, flex: 1 }}
                    >
                      {meta.label}
                    </Text>
                    <Numeral style={{ fontSize: 12, color: colors.mutedText }}>
                      {formatCurrencyAmount(spent, primaryCurrency)} of{" "}
                      {formatCurrencyAmount(cap, primaryCurrency)}
                    </Numeral>
                  </View>

                  <View
                    style={{
                      height: 3,
                      borderRadius: Radii.cell,
                      backgroundColor: colors.surfaceHover,
                      overflow: "hidden",
                    }}
                  >
                    <View
                      style={{
                        height: "100%",
                        width: `${barPct}%`,
                        borderRadius: Radii.cell,
                        backgroundColor: barColor,
                      }}
                    />
                  </View>
                </TouchableOpacity>
              )
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}
