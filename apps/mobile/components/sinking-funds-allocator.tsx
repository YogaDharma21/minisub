import React from "react"
import { StyleSheet, Text, View } from "react-native"
import { Coins, PiggyBank } from "lucide-react-native"
import { DynamicIcon } from "@/components/dynamic-icon"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Label, Numeral, PanelTitle, Surface } from "@/components/ui/surface"
import { useThemeColor } from "@/hooks/use-theme-color"
import { formatCurrencyAmount } from "@/lib/currency"
import {
  formatCycleBadge,
  type SinkingFundItem,
  type SinkingFundsTotals,
} from "@/lib/sinking-funds"

export { formatCycleBadge }
export type { SinkingFundItem, SinkingFundsTotals }

export interface SinkingFundsAllocatorProps {
  items: SinkingFundItem[]
  totals: SinkingFundsTotals
  primaryCurrency: string
  isLoading?: boolean
}

function formatRenewalDate(dateStr?: string): string | null {
  if (!dateStr) return null
  const trimmed = dateStr.trim()
  if (!trimmed) return null

  const parts = trimmed.slice(0, 10).replace(/\//g, "-").split("-")
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10)
    const month = parseInt(parts[1], 10) - 1
    const day = parseInt(parts[2], 10)
    if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
      const d = new Date(year, month, day)
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      }
    }
  }

  const parsed = new Date(trimmed)
  if (!isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    })
  }

  return trimmed
}

function getItemProperties(item: SinkingFundItem) {
  const sub = (item.subscription as Record<string, unknown> | undefined) || {}
  const name = item.name ?? (sub.name as string | undefined) ?? "Subscription"
  const icon = item.icon ?? (sub.icon as string | undefined) ?? "coins"
  const category =
    item.category ?? (sub.category as string | undefined) ?? "General"
  const cycle = item.cycle ?? (sub.cycle as string | undefined)
  const nextBilling =
    item.nextBilling ?? (sub.nextBilling as string | undefined)
  const totalCost =
    item.totalCost ?? item.cost ?? (sub.price as number | undefined) ?? 0
  const monthlyReserve = item.monthlyReserve ?? 0
  const accruedAmount = item.accruedAmount ?? 0
  const pct =
    typeof item.pct === "number" ? Math.min(100, Math.max(0, item.pct)) : 0
  const cycleMonths = item.cycleMonths
  const diffMonths = item.diffMonths ?? 0
  const isOverdue =
    item.isOverdue ??
    (diffMonths < 0 && Boolean(nextBilling && nextBilling.trim()))

  return {
    name,
    icon,
    category,
    cycle,
    nextBilling,
    totalCost,
    monthlyReserve,
    accruedAmount,
    pct,
    cycleMonths,
    isOverdue,
  }
}

export function SinkingFundsAllocator({
  items,
  totals,
  primaryCurrency,
  isLoading,
}: SinkingFundsAllocatorProps) {
  const { colors } = useThemeColor()

  return (
    <Surface style={styles.card}>
      <View style={styles.headerRow}>
        <View
          style={[
            styles.headerIconBox,
            { backgroundColor: colors.surfaceInset, borderColor: colors.border },
          ]}
        >
          <Coins size={16} color={colors.mutedText} />
        </View>
        <View style={styles.headerText}>
          <PanelTitle>Sinking Funds</PanelTitle>
          <Text style={[styles.subtitle, { color: colors.mutedText }]}>
            Monthly reserve allocations for multi-month renewals
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.summaryRow,
          { borderBottomColor: colors.borderLight },
        ]}
      >
        <View style={styles.metricCell}>
          <Label>Monthly Reserve</Label>
          <Numeral
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[styles.metricValue, { color: colors.emerald }]}
          >
            {`+${formatCurrencyAmount(totals.totalMonthlyReserve, primaryCurrency)}`}
            <Text style={[styles.metricUnit, { color: colors.mutedText }]}>
              {" / mo"}
            </Text>
          </Numeral>
        </View>

        <View style={styles.metricCell}>
          <Label>Total Accrued Target</Label>
          <Numeral
            numberOfLines={1}
            adjustsFontSizeToFit
            style={styles.metricValue}
          >
            {formatCurrencyAmount(totals.totalAccruedTarget, primaryCurrency)}
          </Numeral>
        </View>

        <View style={styles.metricCell}>
          <Label>Active Funds</Label>
          <Numeral
            numberOfLines={1}
            adjustsFontSizeToFit
            style={styles.metricValue}
          >
            {totals.count}
          </Numeral>
        </View>
      </View>

      {isLoading ? (
        <View style={styles.list}>
          <Skeleton height={92} borderRadius={16} />
          <Skeleton height={92} borderRadius={16} />
        </View>
      ) : items.length === 0 ? (
        <Surface inset style={styles.emptyBox}>
          <PiggyBank size={20} color={colors.subtleText} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            No active sinking funds
          </Text>
          <Text style={[styles.emptySub, { color: colors.mutedText }]}>
            Subscriptions with multi-month billing cycles appear here with
            monthly reserve targets.
          </Text>
        </Surface>
      ) : (
        <View style={styles.list}>
          {items.map((item, idx) => {
            const {
              name,
              icon,
              category,
              cycle,
              nextBilling,
              totalCost,
              monthlyReserve,
              accruedAmount,
              pct,
              cycleMonths,
              isOverdue,
            } = getItemProperties(item)

            const renewalDate = formatRenewalDate(nextBilling)
            const sub =
              (item.subscription as Record<string, unknown> | undefined) || {}
            const itemKey =
              item.id ??
              (sub._id as string | undefined) ??
              (sub.id as string | undefined) ??
              `${name}-${idx}`

            const progressColor = isOverdue
              ? colors.negative
              : pct >= 100
                ? colors.positive
                : colors.text

            return (
              <Surface inset key={itemKey} style={styles.itemCard}>
                <View style={styles.itemTopRow}>
                  <View
                    style={[
                      styles.itemIconCircle,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <DynamicIcon
                      name={icon}
                      size={16}
                      color={colors.mutedText}
                    />
                  </View>

                  <View style={styles.itemInfo}>
                    <View style={styles.itemTitleRow}>
                      <Text
                        numberOfLines={1}
                        style={[styles.itemName, { color: colors.text }]}
                      >
                        {name}
                      </Text>
                      <Badge variant="outline">
                        {formatCycleBadge(cycle, cycleMonths)}
                      </Badge>
                      {isOverdue ? (
                        <Badge variant="destructive">Overdue</Badge>
                      ) : null}
                    </View>

                    <View style={styles.itemMetaRow}>
                      <Text
                        numberOfLines={1}
                        style={[styles.itemMeta, { color: colors.mutedText }]}
                      >
                        {category}
                      </Text>
                      {renewalDate ? (
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.itemMeta,
                            {
                              color: isOverdue
                                ? colors.negative
                                : colors.mutedText,
                            },
                          ]}
                        >
                          {`· ${isOverdue ? `Due ${renewalDate}` : `Renews ${renewalDate}`}`}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  <View style={styles.itemReserveCol}>
                    <Numeral style={styles.itemReserve}>
                      {`+${formatCurrencyAmount(monthlyReserve, primaryCurrency)}/mo`}
                    </Numeral>
                  </View>
                </View>

                <View style={styles.progressSection}>
                  <View
                    style={[
                      styles.progressTrack,
                      { backgroundColor: colors.border },
                    ]}
                  >
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${pct}%`,
                          backgroundColor: progressColor,
                        },
                      ]}
                    />
                  </View>

                  <View style={styles.footerRow}>
                    <Numeral
                      style={[styles.footerText, { color: colors.mutedText }]}
                    >
                      {`${formatCurrencyAmount(accruedAmount, primaryCurrency)} accrued of ${formatCurrencyAmount(totalCost, primaryCurrency)}`}
                    </Numeral>
                    <Numeral
                      style={[styles.footerPct, { color: progressColor }]}
                    >
                      {`${pct}%`}
                    </Numeral>
                  </View>
                </View>
              </Surface>
            )
          })}
        </View>
      )}
    </Surface>
  )
}

const styles = StyleSheet.create({
  card: {
    padding: 20,
    gap: 16,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  subtitle: {
    fontSize: 11,
  },
  summaryRow: {
    flexDirection: "row",
    gap: 10,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  metricCell: {
    flex: 1,
    justifyContent: "space-between",
    gap: 6,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: "600",
  },
  metricUnit: {
    fontSize: 11,
    fontWeight: "400",
    letterSpacing: 0,
  },
  list: {
    gap: 10,
  },
  emptyBox: {
    paddingVertical: 28,
    paddingHorizontal: 16,
    alignItems: "center",
    gap: 6,
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: "500",
    marginTop: 4,
  },
  emptySub: {
    fontSize: 11,
    textAlign: "center",
    lineHeight: 16,
  },
  itemCard: {
    padding: 14,
    gap: 12,
  },
  itemTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  itemIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  itemInfo: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  itemTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  itemName: {
    fontSize: 13,
    fontWeight: "500",
    flexShrink: 1,
  },
  itemMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 4,
  },
  itemMeta: {
    fontSize: 11,
  },
  itemReserveCol: {
    alignItems: "flex-end",
    flexShrink: 0,
  },
  itemReserve: {
    fontSize: 13,
    fontWeight: "500",
  },
  progressSection: {
    gap: 6,
  },
  progressTrack: {
    height: 3,
    width: "100%",
    borderRadius: 999,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  footerText: {
    fontSize: 11,
    letterSpacing: 0,
  },
  footerPct: {
    fontSize: 11,
    fontWeight: "500",
    letterSpacing: 0,
  },
})
