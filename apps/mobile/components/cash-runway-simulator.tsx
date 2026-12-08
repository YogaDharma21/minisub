import React, { useMemo, useState } from "react"
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Stop,
  Text as SvgText,
} from "react-native-svg"
import {
  AlertTriangle,
  Clock,
  Landmark,
  Minus,
  Plus,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react-native"
import { Badge } from "@/components/ui/badge"
import { Label, Numeral, PanelTitle, Surface } from "@/components/ui/surface"
import { getSymbol } from "@/constants/currencies"
import { useThemeColor } from "@/hooks/use-theme-color"
import { formatCurrencyAmount } from "@/lib/currency"
import {
  calculateRunwayMetrics,
  type AccountInput,
  type SubscriptionInput,
  type TransactionInput,
} from "@/lib/runway"

export interface CashRunwaySimulatorProps {
  accounts?: AccountInput[] | null
  subscriptions?: SubscriptionInput[] | null
  transactions?: TransactionInput[] | null
  primaryCurrency?: string
  rates?: Record<string, number>
}

const CHART_W = 320
const CHART_H = 190
const PAD_L = 52
const PAD_R = 12
const PAD_T = 16
const PAD_B = 26
const PLOT_W = CHART_W - PAD_L - PAD_R
const PLOT_H = CHART_H - PAD_T - PAD_B
const X_LABEL_INDICES = new Set([0, 3, 6, 9, 11])

function formatCompactCurrency(val: number, currency: string): string {
  const symbol = getSymbol((currency || "USD").toUpperCase())
  const abs = Math.abs(val)
  const sign = val < 0 ? "-" : ""

  if (abs >= 1_000_000_000) {
    return `${sign}${symbol}${(abs / 1_000_000_000).toFixed(1)}B`
  }
  if (abs >= 1_000_000) {
    return `${sign}${symbol}${(abs / 1_000_000).toFixed(1)}M`
  }
  if (abs >= 1_000) {
    return `${sign}${symbol}${(abs / 1_000).toFixed(0)}k`
  }
  return `${sign}${symbol}${Math.round(abs)}`
}

function getShortMonth(label: string): string {
  return label.split(" ")[0] || label
}

export function CashRunwaySimulator({
  accounts,
  subscriptions,
  transactions,
  primaryCurrency = "USD",
  rates,
}: CashRunwaySimulatorProps) {
  const { colors } = useThemeColor()
  const [spendAdjustment, setSpendAdjustment] = useState(0)
  const [selectedIndex, setSelectedIndex] = useState(11)

  const hasAccounts = Array.isArray(accounts) && accounts.length > 0

  const metrics = useMemo(() => {
    return calculateRunwayMetrics({
      accounts,
      subscriptions,
      transactions,
      primaryCurrency,
      rates,
      spendAdjustment,
    })
  }, [accounts, subscriptions, transactions, primaryCurrency, rates, spendAdjustment])

  const currencyCode = (primaryCurrency || "USD").toUpperCase()
  const isHighDenom = ["IDR", "VND", "KRW"].includes(currencyCode)
  const isJPY = currencyCode === "JPY"

  const { sliderMin, sliderMax, sliderStep, presets } = useMemo(() => {
    if (isHighDenom) {
      return {
        sliderMin: -15_000_000,
        sliderMax: 15_000_000,
        sliderStep: 500_000,
        presets: [-2_500_000, -1_000_000, 1_000_000, 2_500_000],
      }
    }
    if (isJPY) {
      return {
        sliderMin: -200_000,
        sliderMax: 200_000,
        sliderStep: 5_000,
        presets: [-50_000, -20_000, 20_000, 50_000],
      }
    }
    return {
      sliderMin: -2000,
      sliderMax: 2000,
      sliderStep: 50,
      presets: [-500, -200, 200, 500],
    }
  }, [isHighDenom, isJPY])

  const hasNearZeroOrDip = useMemo(() => {
    return (
      metrics.projection.some((p) => p.liquidCash <= 0 || p.netWorth <= 0) ||
      (metrics.runwayMonths !== null && metrics.runwayMonths <= 12)
    )
  }, [metrics.projection, metrics.runwayMonths])

  const chartGeometry = useMemo(() => {
    const points = metrics.projection
    if (points.length === 0) {
      return null
    }

    const allValues = points.flatMap((p) => [p.liquidCash, p.netWorth])
    const minVal = Math.min(...allValues)
    const rawMin = hasNearZeroOrDip || minVal < 0 ? Math.min(0, minVal) : minVal
    const rawMax = Math.max(...allValues)
    const range = rawMax - rawMin

    const xFor = (i: number) =>
      points.length <= 1 ? PAD_L + PLOT_W / 2 : PAD_L + (i / (points.length - 1)) * PLOT_W

    const yFor = (val: number) => {
      if (range === 0) {
        return PAD_T + PLOT_H / 2
      }
      return PAD_T + PLOT_H - ((val - rawMin) / range) * PLOT_H
    }

    const liquidPath = points
      .map((p, i) => `${i === 0 ? "M" : "L"} ${xFor(i).toFixed(1)} ${yFor(p.liquidCash).toFixed(1)}`)
      .join(" ")

    const baselineY = (PAD_T + PLOT_H).toFixed(1)
    const firstX = xFor(0).toFixed(1)
    const lastX = xFor(points.length - 1).toFixed(1)
    const liquidAreaPath = `${liquidPath} L ${lastX} ${baselineY} L ${firstX} ${baselineY} Z`

    const netWorthPath = points
      .map((p, i) => `${i === 0 ? "M" : "L"} ${xFor(i).toFixed(1)} ${yFor(p.netWorth).toFixed(1)}`)
      .join(" ")

    const yTicks =
      range === 0
        ? [rawMin]
        : [rawMin, rawMin + range / 2, rawMax]

    const showZeroLine = minVal < 0 || hasNearZeroOrDip
    const zeroY = yFor(0)

    return {
      points,
      range,
      xFor,
      yFor,
      liquidPath,
      liquidAreaPath,
      netWorthPath,
      yTicks,
      showZeroLine,
      zeroY,
    }
  }, [metrics.projection, hasNearZeroOrDip])

  if (!hasAccounts) {
    return (
      <Surface style={styles.emptyCard}>
        <View
          style={[
            styles.emptyIconBox,
            {
              backgroundColor: colors.surfaceInset,
              borderColor: colors.border,
            },
          ]}
        >
          <Wallet size={22} color={colors.mutedText} strokeWidth={1.6} />
        </View>
        <PanelTitle style={{ textAlign: "center" }}>No Accounts Found</PanelTitle>
        <Text style={[styles.emptySubtitle, { color: colors.mutedText }]}>
          Add checking, savings, or investment accounts to model your cash runway and 12-month net worth.
        </Text>
      </Surface>
    )
  }

  const runwayCritical = metrics.runwayMonths !== null && metrics.runwayMonths < 6
  const runwayCaution =
    metrics.runwayMonths !== null && metrics.runwayMonths >= 6 && metrics.runwayMonths < 12
  const runwayBadgeVariant =
    metrics.runwayMonths !== null && metrics.runwayMonths >= 12
      ? "emerald"
      : runwayCaution
        ? "amber"
        : "destructive"
  const runwayBadgeLabel =
    metrics.runwayMonths !== null && metrics.runwayMonths >= 12
      ? "12+ Mo"
      : runwayCaution
        ? "Caution"
        : "Critical"

  const clampedIndex =
    metrics.projection.length > 0
      ? Math.min(Math.max(0, selectedIndex), metrics.projection.length - 1)
      : 0
  const activePoint = metrics.projection[clampedIndex]

  const sliderSpan = sliderMax - sliderMin
  const sliderProgressPct =
    sliderSpan > 0 ? ((spendAdjustment - sliderMin) / sliderSpan) * 100 : 50

  return (
    <View style={styles.container}>
      {/* Header Surface + 2x2 KPI Grid */}
      <Surface style={styles.card}>
        <View style={styles.headerBlock}>
          <PanelTitle>Cash Runway Simulator</PanelTitle>
          <Text style={[styles.subtitle, { color: colors.mutedText }]}>
            12-month liquidity and net worth projection
          </Text>
        </View>

        <View style={styles.kpiGrid}>
          {/* Row 1 */}
          <View style={styles.kpiRow}>
            {/* Liquid Cash */}
            <Surface inset style={styles.kpiTile}>
              <View style={styles.kpiTop}>
                <Label style={styles.kpiLabel}>Liquid Cash</Label>
                <Wallet size={14} color={colors.mutedText} />
              </View>
              <Numeral
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[styles.kpiValue, { color: colors.text }]}
              >
                {formatCurrencyAmount(metrics.liquidCash, primaryCurrency)}
              </Numeral>
              <Text numberOfLines={1} style={[styles.kpiSubtext, { color: colors.mutedText }]}>
                checking, savings & cash
              </Text>
            </Surface>

            {/* Projected Runway */}
            <Surface inset style={styles.kpiTile}>
              <View style={styles.kpiTop}>
                <Label style={styles.kpiLabel}>Projected Runway</Label>
                {metrics.isNetPositive ? (
                  <Shield size={14} color={colors.emerald} />
                ) : runwayCritical ? (
                  <AlertTriangle size={14} color={colors.negative} />
                ) : (
                  <Clock size={14} color={colors.amber} />
                )}
              </View>

              {metrics.isNetPositive ? (
                <View style={styles.runwayValueRow}>
                  <Numeral style={[styles.kpiValue, { color: colors.emerald }]}>
                    Surplus
                  </Numeral>
                  <Badge variant="emerald">12+ Mo</Badge>
                </View>
              ) : (
                <View style={styles.runwayValueRow}>
                  <Numeral
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[
                      styles.kpiValue,
                      { color: runwayCritical ? colors.negative : colors.amber },
                    ]}
                  >
                    {`${metrics.runwayMonths?.toFixed(1) ?? "0.0"} mo`}
                  </Numeral>
                  <Badge variant={runwayBadgeVariant}>{runwayBadgeLabel}</Badge>
                </View>
              )}

              <Text numberOfLines={1} style={[styles.kpiSubtext, { color: colors.mutedText }]}>
                {metrics.isNetPositive ? "Reserves sustained" : "Until reserves deplete"}
              </Text>
            </Surface>
          </View>

          {/* Row 2 */}
          <View style={styles.kpiRow}>
            {/* Monthly Net Flow */}
            <Surface inset style={styles.kpiTile}>
              <View style={styles.kpiTop}>
                <Label style={styles.kpiLabel}>Monthly Net Flow</Label>
                {metrics.isNetPositive ? (
                  <TrendingUp size={14} color={colors.positive} />
                ) : (
                  <TrendingDown size={14} color={colors.negative} />
                )}
              </View>
              <Numeral
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  styles.kpiValue,
                  { color: metrics.isNetPositive ? colors.positive : colors.negative },
                ]}
              >
                {`${metrics.isNetPositive ? "+" : "-"}${formatCurrencyAmount(
                  Math.abs(metrics.netMonthlyBurn),
                  primaryCurrency
                )}`}
              </Numeral>
              <Text numberOfLines={1} style={[styles.kpiSubtext, { color: colors.mutedText }]}>
                {metrics.isNetPositive ? "Monthly net surplus" : "Monthly net burn"}
              </Text>
            </Surface>

            {/* Net Worth */}
            <Surface inset style={styles.kpiTile}>
              <View style={styles.kpiTop}>
                <Label style={styles.kpiLabel}>Net Worth</Label>
                <Landmark size={14} color={colors.mutedText} />
              </View>
              <Numeral
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[styles.kpiValue, { color: colors.text }]}
              >
                {formatCurrencyAmount(metrics.netWorth, primaryCurrency)}
              </Numeral>
              <Text numberOfLines={1} style={[styles.kpiSubtext, { color: colors.mutedText }]}>
                {metrics.totalDebt > 0
                  ? `${formatCurrencyAmount(metrics.totalDebt, primaryCurrency)} debt deducted`
                  : "Assets minus liabilities"}
              </Text>
            </Surface>
          </View>
        </View>
      </Surface>

      {/* Spend Adjustment Controls */}
      <Surface style={styles.card}>
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleGroup}>
            <View
              style={[
                styles.smallIconBox,
                { backgroundColor: colors.surfaceInset, borderColor: colors.border },
              ]}
            >
              <SlidersHorizontal size={13} color={colors.mutedText} />
            </View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Spend Adjustment
            </Text>
          </View>

          {spendAdjustment !== 0 ? (
            <Pressable
              onPress={() => setSpendAdjustment(0)}
              accessibilityRole="button"
              accessibilityLabel="Reset spend adjustment"
              style={({ pressed }) => [
                styles.resetPill,
                {
                  backgroundColor: colors.surfaceInset,
                  borderColor: colors.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <RotateCcw size={11} color={colors.mutedText} />
              <Text style={[styles.resetText, { color: colors.mutedText }]}>Reset</Text>
            </Pressable>
          ) : null}
        </View>

        <Surface inset style={styles.stepperContainer}>
          <View style={styles.stepperRow}>
            <Pressable
              onPress={() =>
                setSpendAdjustment((prev) => Math.max(sliderMin, prev - sliderStep))
              }
              disabled={spendAdjustment <= sliderMin}
              accessibilityRole="button"
              accessibilityLabel="Decrease monthly spend adjustment"
              style={({ pressed }) => [
                styles.stepButton,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  opacity: spendAdjustment <= sliderMin ? 0.35 : pressed ? 0.75 : 1,
                },
              ]}
            >
              <Minus size={16} color={colors.text} />
            </Pressable>

            <View style={styles.deltaReadout}>
              <Label>Monthly Delta</Label>
              <Numeral
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  styles.deltaValue,
                  {
                    color:
                      spendAdjustment === 0
                        ? colors.mutedText
                        : spendAdjustment > 0
                          ? colors.negative
                          : colors.positive,
                  },
                ]}
              >
                {spendAdjustment === 0
                  ? "Baseline"
                  : spendAdjustment > 0
                    ? `+${formatCurrencyAmount(spendAdjustment, primaryCurrency)}/mo`
                    : `-${formatCurrencyAmount(Math.abs(spendAdjustment), primaryCurrency)}/mo`}
              </Numeral>
            </View>

            <Pressable
              onPress={() =>
                setSpendAdjustment((prev) => Math.min(sliderMax, prev + sliderStep))
              }
              disabled={spendAdjustment >= sliderMax}
              accessibilityRole="button"
              accessibilityLabel="Increase monthly spend adjustment"
              style={({ pressed }) => [
                styles.stepButton,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  opacity: spendAdjustment >= sliderMax ? 0.35 : pressed ? 0.75 : 1,
                },
              ]}
            >
              <Plus size={16} color={colors.text} />
            </Pressable>
          </View>

          {/* Scale Track & Bounds */}
          <View style={styles.scaleWrapper}>
            <View style={[styles.scaleTrack, { backgroundColor: colors.border }]}>
              <View
                style={[
                  styles.scaleThumb,
                  {
                    left: `${Math.min(96, Math.max(4, sliderProgressPct))}%`,
                    backgroundColor:
                      spendAdjustment === 0
                        ? colors.mutedText
                        : spendAdjustment > 0
                          ? colors.negative
                          : colors.positive,
                  },
                ]}
              />
            </View>
            <View style={styles.boundsRow}>
              <Numeral style={[styles.boundText, { color: colors.mutedText }]}>
                {formatCompactCurrency(sliderMin, primaryCurrency)}
              </Numeral>
              <Numeral style={[styles.boundText, { color: colors.mutedText }]}>0</Numeral>
              <Numeral style={[styles.boundText, { color: colors.mutedText }]}>
                {`+${formatCompactCurrency(sliderMax, primaryCurrency)}`}
              </Numeral>
            </View>
          </View>
        </Surface>

        {/* Preset Quick-Select Pills */}
        <View style={styles.presetsRow}>
          <Label style={styles.presetsLabel}>Presets</Label>
          <View style={styles.presetsWrap}>
            {presets.map((preset) => {
              const isSelected = spendAdjustment === preset
              const label =
                preset > 0
                  ? `+${formatCompactCurrency(preset, primaryCurrency)}`
                  : formatCompactCurrency(preset, primaryCurrency)
              return (
                <Pressable
                  key={preset}
                  onPress={() => setSpendAdjustment(isSelected ? 0 : preset)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.presetPill,
                    {
                      backgroundColor: isSelected ? colors.primary : colors.surfaceInset,
                      borderColor: isSelected ? colors.primary : colors.border,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Numeral
                    style={[
                      styles.presetText,
                      { color: isSelected ? colors.primaryForeground : colors.mutedText },
                    ]}
                  >
                    {label}
                  </Numeral>
                </Pressable>
              )
            })}
          </View>
        </View>
      </Surface>

      {/* 12-Month Projection Chart */}
      <Surface style={styles.card}>
        <View style={styles.chartHeader}>
          <View style={{ gap: 2 }}>
            <PanelTitle>12-Month Liquidity Forecast</PanelTitle>
            <Text style={[styles.subtitle, { color: colors.mutedText }]}>
              Projected liquid cash and net worth
            </Text>
          </View>
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: colors.positive }]} />
              <Text style={[styles.legendText, { color: colors.mutedText }]}>Liquid Cash</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: colors.blue }]} />
              <Text style={[styles.legendText, { color: colors.mutedText }]}>Net Worth</Text>
            </View>
          </View>
        </View>

        {chartGeometry ? (
          <Svg width="100%" height={CHART_H} viewBox={`0 0 ${CHART_W} ${CHART_H}`}>
            <Defs>
              <LinearGradient id="liquidCashGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={colors.positive} stopOpacity={0.28} />
                <Stop offset="100%" stopColor={colors.positive} stopOpacity={0} />
              </LinearGradient>
            </Defs>

            {/* Horizontal Dashed Gridlines & Y-Axis Labels */}
            {chartGeometry.yTicks.map((tick, idx) => {
              const y = chartGeometry.yFor(tick)
              return (
                <React.Fragment key={`y-${idx}`}>
                  <Line
                    x1={PAD_L}
                    y1={y}
                    x2={CHART_W - PAD_R}
                    y2={y}
                    stroke={colors.border}
                    strokeDasharray="3 3"
                    strokeWidth={1}
                  />
                  <SvgText
                    x={PAD_L - 6}
                    y={y + 3}
                    fontSize={9}
                    fill={colors.mutedText}
                    textAnchor="end"
                  >
                    {formatCompactCurrency(tick, primaryCurrency)}
                  </SvgText>
                </React.Fragment>
              )
            })}

            {/* Zero Cash Reference Line */}
            {chartGeometry.showZeroLine ? (
              <>
                <Line
                  x1={PAD_L}
                  y1={chartGeometry.zeroY}
                  x2={CHART_W - PAD_R}
                  y2={chartGeometry.zeroY}
                  stroke={colors.negative}
                  strokeDasharray="4 3"
                  strokeWidth={1.25}
                />
                <SvgText
                  x={PAD_L + 4}
                  y={Math.max(PAD_T + 10, chartGeometry.zeroY - 4)}
                  fontSize={9}
                  fill={colors.negative}
                  textAnchor="start"
                >
                  Zero Cash
                </SvgText>
              </>
            ) : null}

            {/* Liquid Cash Area + Line */}
            <Path d={chartGeometry.liquidAreaPath} fill="url(#liquidCashGrad)" />
            <Path
              d={chartGeometry.liquidPath}
              fill="none"
              stroke={colors.positive}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {/* Net Worth Dashed Line */}
            <Path
              d={chartGeometry.netWorthPath}
              fill="none"
              stroke={colors.blue}
              strokeWidth={2}
              strokeDasharray="4 4"
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {/* Active Month Vertical Indicator & Dots */}
            {activePoint ? (
              <>
                <Line
                  x1={chartGeometry.xFor(clampedIndex)}
                  y1={PAD_T}
                  x2={chartGeometry.xFor(clampedIndex)}
                  y2={PAD_T + PLOT_H}
                  stroke={colors.border}
                  strokeWidth={1}
                />
                <Circle
                  cx={chartGeometry.xFor(clampedIndex)}
                  cy={chartGeometry.yFor(activePoint.netWorth)}
                  r={3.5}
                  fill={colors.blue}
                  stroke={colors.card}
                  strokeWidth={1.5}
                />
                <Circle
                  cx={chartGeometry.xFor(clampedIndex)}
                  cy={chartGeometry.yFor(activePoint.liquidCash)}
                  r={4}
                  fill={colors.positive}
                  stroke={colors.card}
                  strokeWidth={1.5}
                />
              </>
            ) : null}

            {/* Thinned X-Axis Month Labels */}
            {chartGeometry.points.map((pt, i) => {
              if (!X_LABEL_INDICES.has(i)) return null
              const anchor =
                i === 0 ? "start" : i === chartGeometry.points.length - 1 ? "end" : "middle"
              return (
                <SvgText
                  key={pt.month}
                  x={chartGeometry.xFor(i)}
                  y={CHART_H - 6}
                  fontSize={9}
                  fill={i === clampedIndex ? colors.text : colors.mutedText}
                  textAnchor={anchor}
                >
                  {getShortMonth(pt.label)}
                </SvgText>
              )
            })}
          </Svg>
        ) : null}

        {/* Active Month Inspection Readout */}
        {activePoint ? (
          <Surface inset style={styles.inspectorBox}>
            <View style={styles.inspectorHeader}>
              <Label>{activePoint.label}</Label>
              <Label>{`Month ${clampedIndex + 1} of ${metrics.projection.length}`}</Label>
            </View>
            <View style={styles.inspectorMetrics}>
              <View style={styles.inspectorCol}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: colors.positive }]} />
                  <Text style={[styles.inspectorLabel, { color: colors.mutedText }]}>
                    Liquid Cash
                  </Text>
                </View>
                <Numeral
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[styles.inspectorValue, { color: colors.text }]}
                >
                  {formatCurrencyAmount(activePoint.liquidCash, primaryCurrency)}
                </Numeral>
              </View>
              <View style={styles.inspectorCol}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: colors.blue }]} />
                  <Text style={[styles.inspectorLabel, { color: colors.mutedText }]}>
                    Net Worth
                  </Text>
                </View>
                <Numeral
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[styles.inspectorValue, { color: colors.text }]}
                >
                  {formatCurrencyAmount(activePoint.netWorth, primaryCurrency)}
                </Numeral>
              </View>
            </View>
          </Surface>
        ) : null}

        {/* Tappable Month Selector Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.monthPillsScroll}
        >
          {metrics.projection.map((pt, idx) => {
            const isActive = idx === clampedIndex
            return (
              <Pressable
                key={pt.month}
                onPress={() => setSelectedIndex(idx)}
                accessibilityRole="button"
                accessibilityLabel={`Inspect ${pt.label}`}
                style={({ pressed }) => [
                  styles.monthPill,
                  {
                    backgroundColor: isActive ? colors.primary : colors.surfaceInset,
                    borderColor: isActive ? colors.primary : colors.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.monthPillText,
                    { color: isActive ? colors.primaryForeground : colors.mutedText },
                  ]}
                >
                  {getShortMonth(pt.label)}
                </Text>
              </Pressable>
            )
          })}
        </ScrollView>
      </Surface>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  card: {
    padding: 18,
    gap: 14,
  },
  emptyCard: {
    padding: 24,
    alignItems: "center",
    gap: 10,
  },
  emptyIconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptySubtitle: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
  },
  headerBlock: {
    gap: 3,
  },
  subtitle: {
    fontSize: 12,
  },
  kpiGrid: {
    gap: 10,
  },
  kpiRow: {
    flexDirection: "row",
    gap: 10,
  },
  kpiTile: {
    flex: 1,
    padding: 12,
    gap: 6,
  },
  kpiTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
  },
  kpiLabel: {
    flex: 1,
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: "600",
  },
  kpiSubtext: {
    fontSize: 11,
  },
  runwayValueRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sectionTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  smallIconBox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "500",
    letterSpacing: -0.2,
  },
  resetPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  resetText: {
    fontSize: 11,
    fontWeight: "500",
  },
  stepperContainer: {
    padding: 12,
    gap: 12,
  },
  stepperRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  stepButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  deltaReadout: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  deltaValue: {
    fontSize: 16,
    fontWeight: "600",
  },
  scaleWrapper: {
    gap: 6,
  },
  scaleTrack: {
    height: 3,
    borderRadius: 999,
    position: "relative",
    justifyContent: "center",
  },
  scaleThumb: {
    position: "absolute",
    width: 10,
    height: 10,
    borderRadius: 5,
    marginLeft: -5,
  },
  boundsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  boundText: {
    fontSize: 10,
  },
  presetsRow: {
    gap: 8,
  },
  presetsLabel: {
    marginBottom: 0,
  },
  presetsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  presetPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  presetText: {
    fontSize: 11,
    fontWeight: "500",
  },
  chartHeader: {
    gap: 8,
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
  },
  inspectorBox: {
    padding: 12,
    gap: 8,
  },
  inspectorHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  inspectorMetrics: {
    flexDirection: "row",
    gap: 12,
  },
  inspectorCol: {
    flex: 1,
    gap: 3,
  },
  inspectorLabel: {
    fontSize: 11,
  },
  inspectorValue: {
    fontSize: 15,
    fontWeight: "600",
  },
  monthPillsScroll: {
    gap: 6,
    paddingVertical: 2,
  },
  monthPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  monthPillText: {
    fontSize: 11,
    fontWeight: "500",
  },
})
