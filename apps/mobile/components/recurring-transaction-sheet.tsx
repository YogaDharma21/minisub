import React, { useState } from "react"
import {
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native"
import { useMutation, useQuery } from "convex/react"
import { useAuth } from "@clerk/expo"
import { X } from "lucide-react-native"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Radii, Type } from "@/constants/theme"
import { useThemeColor } from "@/hooks/use-theme-color"
import { useAlert } from "@/hooks/use-alert"
import { currencies } from "@/constants/currencies"
import {
  TransactionType,
  expenseCategories,
  incomeCategories,
  financeCategoryMeta,
  todayKey,
} from "@/constants/finance"
import {
  FREQUENCY_OPTIONS,
  RecurringTransactionDoc,
  validateRecurringInput,
} from "@/lib/recurring"

export interface RecurringTransactionSheetProps {
  visible: boolean
  onClose: () => void
  editing?: RecurringTransactionDoc | null
  defaultType?: TransactionType
}

const TYPE_TABS: readonly { value: TransactionType; label: string }[] = [
  { value: "expense", label: "Expense" },
  { value: "income", label: "Income" },
  { value: "transfer", label: "Transfer" },
]

function resolveInitialType(
  editing: RecurringTransactionDoc | null | undefined,
  defaultType: TransactionType
): TransactionType {
  if (
    editing?.type === "expense" ||
    editing?.type === "income" ||
    editing?.type === "transfer"
  ) {
    return editing.type
  }
  return defaultType
}

function resolveInitialCategory(
  editing: RecurringTransactionDoc | null | undefined,
  initialType: TransactionType
): string {
  if (editing?.category && editing.category !== "transfer") return editing.category
  return initialType === "income" ? "salary" : "food"
}

function RecurringFormContent({
  visible,
  onClose,
  editing,
  defaultType,
}: {
  visible: boolean
  onClose: () => void
  editing?: RecurringTransactionDoc | null
  defaultType: TransactionType
}) {
  const { colors } = useThemeColor()
  const { isSignedIn } = useAuth()
  const { showToast } = useAlert()

  const create = useMutation(api.recurringTransactions.create)
  const update = useMutation(api.recurringTransactions.update)
  const accounts = useQuery(api.accounts.list, isSignedIn && visible ? {} : "skip")

  const initialType = resolveInitialType(editing, defaultType)
  const initialStartDate = editing?.startDate || todayKey()
  const initialNextDueDate = editing?.nextDueDate || editing?.startDate || todayKey()

  const [type, setType] = useState<TransactionType>(initialType)
  const [name, setName] = useState(editing?.name || "")
  const [amount, setAmount] = useState(editing ? String(editing.amount) : "")
  const [currency, setCurrency] = useState(editing?.currency || currencies[0]?.value || "IDR")
  const [currencyTouched, setCurrencyTouched] = useState(Boolean(editing))
  const [frequency, setFrequency] = useState(editing?.frequency || "monthly")
  const [category, setCategory] = useState(resolveInitialCategory(editing, initialType))
  const [accountId, setAccountId] = useState(editing?.accountId ? String(editing.accountId) : "")
  const [toAccountId, setToAccountId] = useState(editing?.toAccountId ? String(editing.toAccountId) : "")
  const [startDate, setStartDate] = useState(initialStartDate)
  const [nextDueDate, setNextDueDate] = useState(initialNextDueDate)
  const [hasDivergedNextDue, setHasDivergedNextDue] = useState(
    Boolean(editing && editing.nextDueDate !== editing.startDate)
  )
  const [note, setNote] = useState(editing?.note || "")
  const [saving, setSaving] = useState(false)

  const categoryOptions = type === "income" ? incomeCategories : expenseCategories

  const handleSave = async () => {
    const validation = validateRecurringInput({
      name,
      type,
      amount,
      frequency,
      startDate,
      nextDueDate,
      accountId: accountId || undefined,
      toAccountId: toAccountId || undefined,
    })

    if (!validation.valid) {
      showToast(validation.error, "error")
      return
    }

    const resolvedCategory = type === "transfer" ? "transfer" : category
    const meta = financeCategoryMeta(resolvedCategory)

    setSaving(true)
    try {
      if (editing) {
        await update({
          id: editing._id as Id<"recurringTransactions">,
          name: name.trim(),
          type,
          amount: validation.parsedAmount,
          currency,
          category: resolvedCategory,
          frequency,
          startDate,
          nextDueDate,
          accountId: accountId ? (accountId as Id<"accounts">) : null,
          toAccountId: type === "transfer" && toAccountId ? (toAccountId as Id<"accounts">) : null,
          note: note.trim() ? note.trim() : null,
          icon: meta.icon,
          color: meta.color,
        })
        showToast("Rule updated", "success")
      } else {
        await create({
          name: name.trim(),
          type,
          amount: validation.parsedAmount,
          currency,
          category: resolvedCategory,
          frequency,
          startDate,
          nextDueDate,
          accountId: accountId ? (accountId as Id<"accounts">) : undefined,
          toAccountId: type === "transfer" && toAccountId ? (toAccountId as Id<"accounts">) : undefined,
          note: note.trim() ? note.trim() : undefined,
          icon: meta.icon,
          color: meta.color,
          isActive: true,
        })
        showToast("Rule created", "success")
      }
      onClose()
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to save rule", "error")
    } finally {
      setSaving(false)
    }
  }

  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderTopLeftRadius: Radii.overlay,
        borderTopRightRadius: Radii.overlay,
        borderTopWidth: 1,
        borderColor: colors.border,
        maxHeight: "90%",
        paddingBottom: 28,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 18,
          paddingVertical: 12,
          borderBottomWidth: 1,
          borderBottomColor: colors.borderLight,
        }}
      >
        <Text style={{ fontSize: 15, fontWeight: "500", color: colors.text }}>
          {editing ? "Edit recurring" : "New recurring"}
        </Text>
        <TouchableOpacity
          onPress={onClose}
          accessibilityLabel="Close dialog"
          style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", marginRight: -10 }}
        >
          <X size={16} color={colors.mutedText} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 18, gap: 16 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", gap: 18 }}>
          {TYPE_TABS.map((tab) => {
            const active = type === tab.value
            return (
              <TouchableOpacity
                key={tab.value}
                onPress={() => {
                  setType(tab.value)
                  if (tab.value === "income" && !incomeCategories.some((c) => c.value === category)) setCategory("salary")
                  if (tab.value === "expense" && !expenseCategories.some((c) => c.value === category)) setCategory("food")
                  if (tab.value === "transfer" && accountId && accountId === toAccountId) setToAccountId("")
                }}
                style={{
                  minHeight: 36,
                  justifyContent: "center",
                  borderBottomWidth: 1,
                  borderBottomColor: active ? colors.text : "transparent",
                  paddingBottom: 2,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: active ? "500" : "400", color: active ? colors.text : colors.subtleText }}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            )
          })}
        </View>

        <Input label="Name" value={name} onChangeText={setName} placeholder="Rent" />

        <View style={{ flexDirection: "row", gap: 12 }}>
          <Input label="Amount" value={amount} onChangeText={setAmount} keyboardType="numeric" style={Type.numeral} containerStyle={{ flex: 1 }} />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={[Type.label, { color: colors.mutedText }]}>Currency</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {currencies.map((c) => {
                const active = currency === c.value
                return (
                  <TouchableOpacity
                    key={c.value}
                    onPress={() => {
                      setCurrency(c.value)
                      setCurrencyTouched(true)
                    }}
                    style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 10, borderRadius: Radii.control, backgroundColor: active ? colors.surfaceHover : colors.well }}
                  >
                    <Text style={{ fontSize: 12, color: active ? colors.text : colors.mutedText }}>{c.value}</Text>
                  </TouchableOpacity>
                )
              })}
            </ScrollView>
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={[Type.label, { color: colors.mutedText }]}>Frequency</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {FREQUENCY_OPTIONS.map((option) => {
              const active = frequency === option.value
              return (
                <TouchableOpacity
                  key={option.value}
                  onPress={() => setFrequency(option.value)}
                  style={{ minHeight: 36, justifyContent: "center", paddingHorizontal: 12, borderRadius: Radii.control, backgroundColor: active ? colors.surfaceHover : colors.well }}
                >
                  <Text style={{ fontSize: 12, color: active ? colors.text : colors.mutedText }}>{option.label}</Text>
                </TouchableOpacity>
              )
            })}
          </ScrollView>
        </View>

        {type !== "transfer" ? (
          <View style={{ gap: 8 }}>
            <Text style={[Type.label, { color: colors.mutedText }]}>Category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {categoryOptions.map((c) => {
                const active = category === c.value
                return (
                  <TouchableOpacity
                    key={c.value}
                    onPress={() => setCategory(c.value)}
                    style={{ minHeight: 36, justifyContent: "center", paddingHorizontal: 12, borderRadius: Radii.control, backgroundColor: active ? colors.surfaceHover : colors.well }}
                  >
                    <Text style={{ fontSize: 12, color: active ? colors.text : colors.mutedText }}>{c.label}</Text>
                  </TouchableOpacity>
                )
              })}
            </ScrollView>
          </View>
        ) : null}

        <View style={{ gap: 8 }}>
          <Text style={[Type.label, { color: colors.mutedText }]}>
            {type === "transfer" ? "From account" : "Account"}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {type !== "transfer" ? (
              <TouchableOpacity
                onPress={() => setAccountId("")}
                style={{ minHeight: 36, justifyContent: "center", paddingHorizontal: 12, borderRadius: Radii.control, backgroundColor: !accountId ? colors.surfaceHover : colors.well }}
              >
                <Text style={{ fontSize: 12, color: !accountId ? colors.text : colors.mutedText }}>None</Text>
              </TouchableOpacity>
            ) : null}
            {(accounts || []).map((a) => {
              const active = accountId === a._id
              return (
                <TouchableOpacity
                  key={a._id}
                  onPress={() => {
                    setAccountId(a._id)
                    if (a._id === toAccountId) setToAccountId("")
                    if (!currencyTouched && a.currency) setCurrency(a.currency)
                  }}
                  style={{ minHeight: 36, justifyContent: "center", paddingHorizontal: 12, borderRadius: Radii.control, backgroundColor: active ? colors.surfaceHover : colors.well }}
                >
                  <Text style={{ fontSize: 12, color: active ? colors.text : colors.mutedText }}>{a.name}</Text>
                </TouchableOpacity>
              )
            })}
          </ScrollView>
        </View>

        {type === "transfer" ? (
          <View style={{ gap: 8 }}>
            <Text style={[Type.label, { color: colors.mutedText }]}>To account</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {(accounts || []).filter((a) => a._id !== accountId).map((a) => {
                const active = toAccountId === a._id
                return (
                  <TouchableOpacity
                    key={a._id}
                    onPress={() => setToAccountId(a._id)}
                    style={{ minHeight: 36, justifyContent: "center", paddingHorizontal: 12, borderRadius: Radii.control, backgroundColor: active ? colors.surfaceHover : colors.well }}
                  >
                    <Text style={{ fontSize: 12, color: active ? colors.text : colors.mutedText }}>{a.name}</Text>
                  </TouchableOpacity>
                )
              })}
            </ScrollView>
          </View>
        ) : null}

        <View style={{ flexDirection: "row", gap: 12 }}>
          <Input
            label="Start date"
            value={startDate}
            onChangeText={(val) => {
              setStartDate(val)
              if (!editing && !hasDivergedNextDue) setNextDueDate(val)
            }}
            placeholder="YYYY-MM-DD"
            style={Type.numeral}
            containerStyle={{ flex: 1 }}
          />
          <Input
            label="Next due"
            value={nextDueDate}
            onChangeText={(val) => {
              setNextDueDate(val)
              setHasDivergedNextDue(val !== startDate)
            }}
            placeholder="YYYY-MM-DD"
            style={Type.numeral}
            containerStyle={{ flex: 1 }}
          />
        </View>

        <Input label="Note" value={note} onChangeText={setNote} placeholder="Optional note" />

        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10 }}>
          <Button variant="ghost" onPress={onClose}>Cancel</Button>
          <Button onPress={handleSave} loading={saving}>{editing ? "Save" : "Create rule"}</Button>
        </View>
      </ScrollView>
    </View>
  )
}

export function RecurringTransactionSheet({
  visible,
  onClose,
  editing = null,
  defaultType = "expense",
}: RecurringTransactionSheetProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(10,10,15,0.72)", justifyContent: "flex-end" }}>
        <TouchableOpacity activeOpacity={1} onPress={onClose} style={{ flex: 1 }} />
        {visible ? (
          <RecurringFormContent
            key={`${editing?._id ?? "new"}-${visible}`}
            visible={visible}
            onClose={onClose}
            editing={editing}
            defaultType={defaultType}
          />
        ) : null}
      </View>
    </Modal>
  )
}
