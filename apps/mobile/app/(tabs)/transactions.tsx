import React, { useMemo, useState } from "react"
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Modal,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useMutation, useQuery } from "convex/react"
import { useAuth } from "@clerk/expo"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { ChevronLeft, ChevronRight, X } from "lucide-react-native"
import { RecurringTransactionSheet } from "@/components/recurring-transaction-sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Numeral } from "@/components/ui/surface"
import { Radii, Type } from "@/constants/theme"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useThemeColor } from "@/hooks/use-theme-color"
import { useAlert } from "@/hooks/use-alert"
import { convertCurrency, formatCurrencyAmount } from "@/lib/currency"
import {
  RecurringTransactionDoc,
  filterAndSortRecurring,
  formatFrequencyLabel,
} from "@/lib/recurring"
import {
  TransactionType,
  financeCategoryMeta,
  financeCategories,
  currentMonthKey,
  shiftMonth,
} from "@/constants/finance"

type LedgerFilter = "all" | TransactionType | "recurring"

type TxnDoc = {
  _id: string
  type: string
  amount: number
  currency: string
  category: string
  date: string
  note?: string
  accountId?: string
  toAccountId?: string
  subscriptionId?: string
  recurringTransactionId?: string
  icon?: string
  color?: string
}

export default function TransactionsScreen() {
  const { colors } = useThemeColor()
  const { isSignedIn } = useAuth()
  const { showAlert, showToast } = useAlert()

  const [month, setMonth] = useState(currentMonthKey())
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<LedgerFilter>("all")
  const [editing, setEditing] = useState<TxnDoc | null>(null)
  const [recurringSheetOpen, setRecurringSheetOpen] = useState(false)
  const [editingRecurring, setEditingRecurring] =
    useState<RecurringTransactionDoc | null>(null)

  const transactions = useQuery(
    api.transactions.list,
    isSignedIn ? { month } : "skip"
  )
  const accounts = useQuery(api.accounts.list, isSignedIn ? {} : "skip")
  const recurringTransactions = useQuery(
    api.recurringTransactions.list,
    isSignedIn ? {} : "skip"
  )
  const updateMutation = useMutation(api.transactions.update)
  const removeMutation = useMutation(api.transactions.remove)
  const toggleActiveMutation = useMutation(api.recurringTransactions.toggleActive)
  const removeRecurringMutation = useMutation(api.recurringTransactions.remove)

  const { primaryCurrency, rates } = usePrimaryCurrency()

  const [editAmount, setEditAmount] = useState("")
  const [editDate, setEditDate] = useState("")
  const [editNote, setEditNote] = useState("")
  const [editCategory, setEditCategory] = useState("")

  const isRecurring = filter === "recurring"

  const filtered = useMemo(() => {
    if (isRecurring) return []
    let list = [...(transactions || [])]
    if (filter !== "all") list = list.filter((t) => t.type === filter)
    const q = search.trim().toLowerCase()
    if (q) {
      list = list.filter((t) => {
        const meta = financeCategoryMeta(t.category)
        return (
          (t.note || "").toLowerCase().includes(q) ||
          meta.label.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.date.includes(q)
        )
      })
    }
    return list.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  }, [transactions, filter, isRecurring, search])

  const totals = useMemo(() => {
    let income = 0
    let expense = 0
    for (const t of transactions || []) {
      const converted = convertCurrency(t.amount, t.currency, primaryCurrency, rates)
      if (t.type === "income") income += converted
      else if (t.type === "expense") expense += converted
    }
    return { income, expense, net: income - expense }
  }, [transactions, primaryCurrency, rates])

  const filteredRecurring = useMemo(
    () =>
      filterAndSortRecurring(
        (recurringTransactions || []) as RecurringTransactionDoc[],
        "all",
        search,
        (category) => financeCategoryMeta(category).label
      ),
    [recurringTransactions, search]
  )

  const accountName = (id?: string) =>
    accounts?.find((a) => a._id === id)?.name

  const openEdit = (t: TxnDoc) => {
    setEditing(t)
    setEditAmount(String(t.amount))
    setEditDate(t.date)
    setEditNote(t.note || "")
    setEditCategory(t.category)
  }

  const handleSaveEdit = async () => {
    if (!editing) return
    const parsed = parseFloat(editAmount)
    if (isNaN(parsed) || parsed <= 0) {
      showToast("Enter a valid amount", "error")
      return
    }
    try {
      await updateMutation({
        id: editing._id as never,
        amount: parsed,
        date: editDate,
        note: editNote || undefined,
        category: editCategory || undefined,
      })
      showToast("Entry updated", "success")
      setEditing(null)
    } catch {
      showToast("Failed to update entry", "error")
    }
  }

  const handleDelete = (t: TxnDoc) => {
    const meta = financeCategoryMeta(t.category)
    showAlert({
      title: "Delete entry",
      message: `Remove ${t.note || meta.label}?`,
      icon: "warning",
      buttons: [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await removeMutation({ id: t._id as never })
              setEditing(null)
              showToast("Entry deleted", "success")
            } catch {
              showToast("Failed to delete entry", "error")
            }
          },
        },
      ],
    })
  }

  const handleToggleActive = async (rule: RecurringTransactionDoc) => {
    try {
      const nextState = await toggleActiveMutation({
        id: rule._id as Id<"recurringTransactions">,
      })
      showToast(nextState ? "Rule active" : "Rule paused", "success")
    } catch {
      showToast("Failed to update rule", "error")
    }
  }

  const handleDeleteRecurring = (rule: RecurringTransactionDoc) => {
    showAlert({
      title: "Delete rule",
      message: `Remove ${rule.name}?`,
      icon: "warning",
      buttons: [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await removeRecurringMutation({
                id: rule._id as Id<"recurringTransactions">,
              })
              showToast("Rule deleted", "success")
            } catch {
              showToast("Failed to delete rule", "error")
            }
          },
        },
      ],
    })
  }

  const grouped = useMemo(() => {
    const map = new Map<string, TxnDoc[]>()
    for (const t of filtered) {
      const arr = map.get(t.date) || []
      arr.push(t)
      map.set(t.date, arr)
    }
    return [...map.entries()]
  }, [filtered])

  const filters: { value: LedgerFilter; label: string }[] = [
    { value: "all", label: "All" },
    { value: "expense", label: "Expenses" },
    { value: "income", label: "Income" },
    { value: "transfer", label: "Transfers" },
    { value: "recurring", label: "Recurring" },
  ]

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
          gap: 20,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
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

          {isRecurring ? (
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                setEditingRecurring(null)
                setRecurringSheetOpen(true)
              }}
              style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 4 }}
            >
              <Text style={{ fontSize: 12, fontWeight: "500", color: colors.text }}>
                New rule
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 16,
          }}
        >
          <Text
            style={{
              fontSize: 12,
              color: colors.mutedText,
              fontVariant: ["tabular-nums"],
            }}
          >
            Net {formatCurrencyAmount(totals.net, primaryCurrency)}
          </Text>
          <Text
            style={{
              fontSize: 12,
              color: colors.positive,
              fontVariant: ["tabular-nums"],
            }}
          >
            In {formatCurrencyAmount(totals.income, primaryCurrency)}
          </Text>
          <Text
            style={{
              fontSize: 12,
              color: colors.mutedText,
              fontVariant: ["tabular-nums"],
            }}
          >
            Out {formatCurrencyAmount(totals.expense, primaryCurrency)}
          </Text>
        </View>

        <View style={{ gap: 14 }}>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={isRecurring ? "Search rules" : "Search ledger"}
            placeholderTextColor={colors.subtleText}
            accessibilityLabel={isRecurring ? "Search rules" : "Search ledger"}
            autoCapitalize="none"
            style={{
              minHeight: 44,
              borderRadius: Radii.control,
              backgroundColor: colors.well,
              paddingHorizontal: 12,
              fontSize: 13,
              color: colors.text,
            }}
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 16, alignItems: "center" }}
          >
            {filters.map((f) => {
              const active = filter === f.value
              return (
                <TouchableOpacity
                  key={f.value}
                  activeOpacity={0.75}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => setFilter(f.value)}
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
                    {f.label}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </ScrollView>
        </View>

        {isRecurring ? (
          recurringTransactions === undefined ? (
            <ActivityIndicator size="small" color={colors.mutedText} style={{ marginTop: 20 }} />
          ) : filteredRecurring.length === 0 ? (
            <Text style={{ fontSize: 13, color: colors.mutedText, paddingVertical: 20 }}>
              No recurring rules
            </Text>
          ) : (
            <View>
              {filteredRecurring.map((rule) => {
                const meta = financeCategoryMeta(rule.category)
                const convertedAmount = convertCurrency(
                  rule.amount,
                  rule.currency,
                  primaryCurrency,
                  rates
                )
                const fromName = accountName(rule.accountId)
                const toName = accountName(rule.toAccountId)
                const accountText =
                  rule.type === "transfer" && fromName && toName
                    ? `${fromName} to ${toName}`
                    : fromName || meta.label

                return (
                  <TouchableOpacity
                    key={rule._id}
                    activeOpacity={0.75}
                    onPress={() => {
                      setEditingRecurring(rule)
                      setRecurringSheetOpen(true)
                    }}
                    style={{
                      minHeight: 56,
                      paddingVertical: 12,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                      borderBottomWidth: 1,
                      borderBottomColor: colors.borderLight,
                      opacity: rule.isActive ? 1 : 0.65,
                    }}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        numberOfLines={1}
                        style={{ fontSize: 14, color: colors.text }}
                      >
                        {rule.name}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: 12,
                          color: colors.subtleText,
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {formatFrequencyLabel(rule.frequency)}, {accountText}, {rule.isActive ? "Active" : "Paused"}
                      </Text>
                    </View>

                    <View style={{ alignItems: "flex-end", gap: 4 }}>
                      <Numeral
                        style={{
                          fontSize: 13,
                          color:
                            rule.type === "income"
                              ? colors.positive
                              : rule.type === "transfer"
                              ? colors.mutedText
                              : colors.text,
                        }}
                      >
                        {rule.type === "income" ? "+" : rule.type === "expense" ? "-" : ""}
                        {formatCurrencyAmount(convertedAmount, primaryCurrency)}
                      </Numeral>
                      <View style={{ flexDirection: "row", gap: 14 }}>
                        <TouchableOpacity
                          onPress={() => handleToggleActive(rule)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Text style={{ fontSize: 12, color: colors.mutedText }}>
                            {rule.isActive ? "Pause" : "Resume"}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleDeleteRecurring(rule)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Text style={{ fontSize: 12, color: colors.negative }}>
                            Delete
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </TouchableOpacity>
                )
              })}
            </View>
          )
        ) : transactions === undefined ? (
          <ActivityIndicator size="small" color={colors.mutedText} style={{ marginTop: 20 }} />
        ) : filtered.length === 0 ? (
          <Text style={{ fontSize: 13, color: colors.mutedText, paddingVertical: 20 }}>
            No matching entries
          </Text>
        ) : (
          <View>
            {grouped.map(([date, items]) => (
              <View key={date}>
                <Text
                  style={{
                    fontSize: 11,
                    color: colors.subtleText,
                    fontVariant: ["tabular-nums"],
                    paddingTop: 18,
                    paddingBottom: 6,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.borderLight,
                  }}
                >
                  {date}
                </Text>

                {items.map((t) => {
                  const meta = financeCategoryMeta(t.category)
                  const fromName = accountName(t.accountId)
                  const toName = accountName(t.toAccountId)
                  const title =
                    t.type === "transfer"
                      ? fromName && toName
                        ? `${fromName} to ${toName}`
                        : "Transfer"
                      : t.note || meta.label
                  const sub =
                    t.type === "transfer"
                      ? meta.label
                      : fromName
                      ? `${meta.label}, ${fromName}`
                      : meta.label

                  return (
                    <TouchableOpacity
                      key={t._id}
                      activeOpacity={0.75}
                      onPress={() => openEdit(t)}
                      style={{
                        minHeight: 54,
                        paddingVertical: 12,
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                        borderBottomWidth: 1,
                        borderBottomColor: colors.borderLight,
                      }}
                    >
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text
                          numberOfLines={1}
                          style={{ fontSize: 14, color: colors.text }}
                        >
                          {title}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={{ fontSize: 12, color: colors.subtleText }}
                        >
                          {sub}
                        </Text>
                      </View>

                      <View style={{ alignItems: "flex-end", gap: 2 }}>
                        <Numeral
                          style={{
                            fontSize: 13,
                            color:
                              t.type === "income"
                                ? colors.positive
                                : t.type === "transfer"
                                ? colors.mutedText
                                : colors.text,
                          }}
                        >
                          {t.type === "income" ? "+" : t.type === "expense" ? "-" : ""}
                          {formatCurrencyAmount(
                            convertCurrency(t.amount, t.currency, primaryCurrency, rates),
                            primaryCurrency
                          )}
                        </Numeral>
                        {t.currency !== primaryCurrency ? (
                          <Text
                            style={{
                              fontSize: 11,
                              color: colors.subtleText,
                              fontVariant: ["tabular-nums"],
                            }}
                          >
                            {t.amount} {t.currency}
                          </Text>
                        ) : null}
                      </View>
                    </TouchableOpacity>
                  )
                })}
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <RecurringTransactionSheet
        visible={recurringSheetOpen}
        onClose={() => {
          setRecurringSheetOpen(false)
          setEditingRecurring(null)
        }}
        editing={editingRecurring}
      />

      <Modal
        visible={!!editing}
        transparent
        animationType="fade"
        onRequestClose={() => setEditing(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(10,10,15,0.72)",
            justifyContent: "flex-end",
          }}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => setEditing(null)}
            style={{ flex: 1 }}
          />
          <View
            style={{
              backgroundColor: colors.card,
              borderTopWidth: 1,
              borderColor: colors.border,
              borderTopLeftRadius: Radii.overlay,
              borderTopRightRadius: Radii.overlay,
              padding: 20,
              gap: 16,
              paddingBottom: 32,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Text style={{ fontSize: 15, fontWeight: "500", color: colors.text }}>
                Edit entry
              </Text>
              <TouchableOpacity
                onPress={() => setEditing(null)}
                accessibilityLabel="Close dialog"
                style={{
                  width: 44,
                  height: 44,
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: -10,
                }}
              >
                <X size={16} color={colors.mutedText} />
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: "row", gap: 12 }}>
              <Input
                label="Amount"
                value={editAmount}
                onChangeText={setEditAmount}
                keyboardType="numeric"
                style={Type.numeral}
                containerStyle={{ flex: 1 }}
              />
              <Input
                label="Date"
                value={editDate}
                onChangeText={setEditDate}
                placeholder="YYYY-MM-DD"
                style={Type.numeral}
                containerStyle={{ flex: 1 }}
              />
            </View>

            <View style={{ gap: 8 }}>
              <Text style={Type.label}>
                <Text style={{ color: colors.mutedText }}>Category</Text>
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                {financeCategories.map((c) => {
                  const active = editCategory === c.value
                  return (
                    <TouchableOpacity
                      key={c.value}
                      onPress={() => setEditCategory(c.value)}
                      style={{
                        minHeight: 36,
                        justifyContent: "center",
                        paddingHorizontal: 12,
                        borderRadius: Radii.control,
                        backgroundColor: active ? colors.surfaceHover : colors.well,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: active ? "500" : "400",
                          color: active ? colors.text : colors.mutedText,
                        }}
                      >
                        {c.label}
                      </Text>
                    </TouchableOpacity>
                  )
                })}
              </ScrollView>
            </View>

            <Input
              label="Note"
              value={editNote}
              onChangeText={setEditNote}
              placeholder="Optional note"
            />

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                paddingTop: 4,
              }}
            >
              {editing ? (
                <TouchableOpacity
                  onPress={() => handleDelete(editing)}
                  style={{ minHeight: 44, justifyContent: "center", paddingRight: 12 }}
                >
                  <Text style={{ fontSize: 12, color: colors.negative }}>
                    Delete
                  </Text>
                </TouchableOpacity>
              ) : (
                <View />
              )}

              <View style={{ flexDirection: "row", gap: 10 }}>
                <Button variant="ghost" onPress={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button onPress={handleSaveEdit}>Save</Button>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  )
}
