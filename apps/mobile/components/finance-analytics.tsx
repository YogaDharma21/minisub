import React, { useMemo } from "react"
import { View, Text } from "react-native"
import Svg, { Line, Rect, Text as SvgText } from "react-native-svg"
import { Radii } from "@/constants/theme"
import { convertCurrency, formatCurrencyAmount } from "@/lib/currency"
import {
  financeCategoryMeta,
  shortMonthLabel,
  monthKeyOf,
  monthLabel,
} from "@/constants/finance"
import { useThemeColor } from "@/hooks/use-theme-color"
import { Numeral } from "@/components/ui/surface"

interface FinanceAnalyticsProps {
  transactions: {
    type: string
    amount: number
    currency: string
    category: string
    date: string
  }[]
  months: string[]
  currentMonth: string
  primaryCurrency?: string
  rates?: Record<string, number>
}

const CHART_W = 360
const CHART_H = 176
const BASELINE_Y = 148
const MIDLINE_Y = 82
const MAX_BAR_H = 128

export function FinanceAnalytics({
  transactions,
  months,
  currentMonth,
  primaryCurrency = "IDR",
  rates,
}: FinanceAnalyticsProps) {
  const { colors } = useThemeColor()

  const cashFlow = useMemo(() => {
    return months.map((m) => {
      let income = 0
      let expense = 0
      for (const t of transactions) {
        if (monthKeyOf(t.date) !== m) continue
        const converted = convertCurrency(t.amount, t.currency, primaryCurrency, rates)
        if (t.type === "income") income += converted
        else if (t.type === "expense") expense += converted
      }
      return {
        month: shortMonthLabel(m),
        income: Math.round(income),
        expense: Math.round(expense),
      }
    })
  }, [transactions, months, primaryCurrency, rates])

  const categoryData = useMemo(() => {
    const totals: Record<string, number> = {}
    for (const t of transactions) {
      if (t.type !== "expense") continue
      if (monthKeyOf(t.date) !== currentMonth) continue
      const converted = convertCurrency(t.amount, t.currency, primaryCurrency, rates)
      totals[t.category] = (totals[t.category] || 0) + converted
    }
    return Object.entries(totals)
      .map(([category, value]) => {
        const meta = financeCategoryMeta(category)
        return { name: meta.label, value: Math.round(value) }
      })
      .sort((a, b) => b.value - a.value)
  }, [transactions, currentMonth, primaryCurrency, rates])

  const totalSpent = categoryData.reduce((s, c) => s + c.value, 0)
  const maxCat = Math.max(1, categoryData[0]?.value ?? 1)
  const hasFlow = cashFlow.some((d) => d.income > 0 || d.expense > 0)
  const maxVal = Math.max(1, ...cashFlow.flatMap((d) => [d.income, d.expense]))
  const slotW = (CHART_W - 24) / Math.max(1, cashFlow.length)
  const barW = 10

  return (
    <View style={{ gap: 36 }}>
      <View style={{ gap: 6 }}>
        <Text style={{ fontSize: 12, fontWeight: "500", color: colors.mutedText }}>
          Total spent, {monthLabel(currentMonth)}
        </Text>
        <Numeral
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{
            fontSize: 32,
            fontWeight: "400",
            letterSpacing: -0.8,
            lineHeight: 36,
          }}
        >
          {formatCurrencyAmount(totalSpent, primaryCurrency)}
        </Numeral>
      </View>

      <View style={{ gap: 14 }}>
        <Text style={{ fontSize: 12, fontWeight: "500", color: colors.mutedText }}>
          Income vs expenses
        </Text>

        {hasFlow ? (
          <>
            <Svg width="100%" height={CHART_H} viewBox={`0 0 ${CHART_W} ${CHART_H}`}>
              <Line
                x1={12}
                y1={BASELINE_Y}
                x2={CHART_W - 12}
                y2={BASELINE_Y}
                stroke={colors.border}
                strokeWidth={1}
              />
              <Line
                x1={12}
                y1={MIDLINE_Y}
                x2={CHART_W - 12}
                y2={MIDLINE_Y}
                stroke={colors.borderLight}
                strokeWidth={1}
              />
              {cashFlow.map((d, i) => {
                const cx = 12 + slotW * i + slotW / 2
                const incH = (d.income / maxVal) * MAX_BAR_H
                const expH = (d.expense / maxVal) * MAX_BAR_H
                return (
                  <React.Fragment key={`${d.month}-${i}`}>
                    <Rect
                      x={cx - barW - 2}
                      y={BASELINE_Y - incH}
                      width={barW}
                      height={Math.max(incH > 0 ? 2 : 0, incH)}
                      rx={Radii.cell}
                      fill={colors.signal}
                    />
                    <Rect
                      x={cx + 2}
                      y={BASELINE_Y - expH}
                      width={barW}
                      height={Math.max(expH > 0 ? 2 : 0, expH)}
                      rx={Radii.cell}
                      fill={colors.pigment}
                    />
                    <SvgText
                      x={cx}
                      y={CHART_H - 8}
                      textAnchor="middle"
                      fill={colors.mutedText}
                      fontSize={11}
                    >
                      {d.month}
                    </SvgText>
                  </React.Fragment>
                )
              })}
            </Svg>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <View
                  style={{
                    width: 10,
                    height: 3,
                    borderRadius: Radii.cell,
                    backgroundColor: colors.signal,
                  }}
                />
                <Text style={{ fontSize: 12, color: colors.mutedText }}>Income</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <View
                  style={{
                    width: 10,
                    height: 3,
                    borderRadius: Radii.cell,
                    backgroundColor: colors.pigment,
                  }}
                />
                <Text style={{ fontSize: 12, color: colors.mutedText }}>Expenses</Text>
              </View>
            </View>
          </>
        ) : (
          <Text style={{ fontSize: 13, color: colors.mutedText }}>
            No cash flow data yet
          </Text>
        )}
      </View>

      <View style={{ gap: 6 }}>
        <Text style={{ fontSize: 12, fontWeight: "500", color: colors.mutedText, paddingBottom: 6 }}>
          By category
        </Text>

        {categoryData.length === 0 ? (
          <Text style={{ fontSize: 13, color: colors.mutedText, paddingVertical: 10 }}>
            No expenses this month
          </Text>
        ) : (
          categoryData.map((cat) => {
            const widthPct = Math.max(3, Math.round((cat.value / maxCat) * 100))
            return (
              <View
                key={cat.name}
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
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <Text
                    numberOfLines={1}
                    style={{ fontSize: 14, color: colors.text, flex: 1 }}
                  >
                    {cat.name}
                  </Text>
                  <Numeral style={{ fontSize: 13 }}>
                    {formatCurrencyAmount(cat.value, primaryCurrency)}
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
                      width: `${widthPct}%`,
                      borderRadius: Radii.cell,
                      backgroundColor: colors.signal,
                    }}
                  />
                </View>
              </View>
            )
          })
        )}
      </View>
    </View>
  )
}
