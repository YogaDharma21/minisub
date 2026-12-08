import React, { useState } from "react"
import {
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native"
import { useMutation, useQuery } from "convex/react"
import { useAuth } from "@clerk/expo"
import { X } from "lucide-react-native"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { DynamicIcon } from "@/components/dynamic-icon"
import { Button } from "@/components/ui/button"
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

interface RecurringFormContentProps {
  visible: boolean
  onClose: () => void
  editing?: RecurringTransactionDoc | null
  defaultType: TransactionType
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
  if (editing?.category && editing.category !== "transfer") {
    return editing.category
  }
  return initialType === "income" ? "salary" : "food"
}

function RecurringFormContent({
  visible,
  onClose,
  editing,
  defaultType,
}: RecurringFormContentProps) {
  const { colors } = useThemeColor()
  const { isSignedIn } = useAuth()
  const { showToast } = useAlert()

  const create = useMutation(api.recurringTransactions.create)
  const update = useMutation(api.recurringTransactions.update)
  const accounts = useQuery(
    api.accounts.list,
    isSignedIn && visible ? {} : "skip"
  )

  const initialType = resolveInitialType(editing, defaultType)
  const initialStartDate = editing?.startDate || todayKey()
  const initialNextDueDate =
    editing?.nextDueDate || editing?.startDate || todayKey()

  const [type, setType] = useState<TransactionType>(initialType)
  const [name, setName] = useState(editing?.name || "")
  const [amount, setAmount] = useState(editing ? String(editing.amount) : "")
  const [currency, setCurrency] = useState(
    editing?.currency || currencies[0]?.value || "IDR"
  )
  const [currencyTouched, setCurrencyTouched] = useState(Boolean(editing))
  const [frequency, setFrequency] = useState(editing?.frequency || "monthly")
  const [category, setCategory] = useState(
    resolveInitialCategory(editing, initialType)
  )
  const [accountId, setAccountId] = useState(
    editing?.accountId ? String(editing.accountId) : ""
  )
  const [toAccountId, setToAccountId] = useState(
    editing?.toAccountId ? String(editing.toAccountId) : ""
  )
  const [startDate, setStartDate] = useState(initialStartDate)
  const [nextDueDate, setNextDueDate] = useState(initialNextDueDate)
  const [hasDivergedNextDue, setHasDivergedNextDue] = useState(
    Boolean(editing && editing.nextDueDate !== editing.startDate)
  )
  const [note, setNote] = useState(editing?.note || "")
  const [saving, setSaving] = useState(false)

  const categoryOptions =
    type === "income" ? incomeCategories : expenseCategories

  const handleTypeChange = (next: TransactionType) => {
    setType(next)
    if (
      next === "income" &&
      !incomeCategories.some((c) => c.value === category)
    ) {
      setCategory("salary")
    }
    if (
      next === "expense" &&
      !expenseCategories.some((c) => c.value === category)
    ) {
      setCategory("food")
    }
    if (next === "transfer" && accountId && accountId === toAccountId) {
      setToAccountId("")
    }
  }

  const handleSelectAccount = (nextAccountId: string) => {
    setAccountId(nextAccountId)
    if (nextAccountId && nextAccountId === toAccountId) {
      setToAccountId("")
    }
    if (!currencyTouched && nextAccountId) {
      const selected = accounts?.find((a) => a._id === nextAccountId)
      if (selected?.currency) {
        setCurrency(selected.currency)
      }
    }
  }

  const handleSelectCurrency = (nextCurrency: string) => {
    setCurrency(nextCurrency)
    setCurrencyTouched(true)
  }

  const handleStartDateChange = (val: string) => {
    setStartDate(val)
    if (!editing && !hasDivergedNextDue) {
      setNextDueDate(val)
    }
  }

  const handleNextDueDateChange = (val: string) => {
    setNextDueDate(val)
    setHasDivergedNextDue(val !== startDate)
  }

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

    const trimmedName = name.trim()
    const trimmedNote = note.trim()
    const resolvedCategory = type === "transfer" ? "transfer" : category
    const meta = financeCategoryMeta(resolvedCategory)

    setSaving(true)
    try {
      if (editing) {
        await update({
          id: editing._id as Id<"recurringTransactions">,
          name: trimmedName,
          type,
          amount: validation.parsedAmount,
          currency,
          category: resolvedCategory,
          frequency,
          startDate,
          nextDueDate,
          accountId: accountId ? (accountId as Id<"accounts">) : null,
          toAccountId:
            type === "transfer" && toAccountId
              ? (toAccountId as Id<"accounts">)
              : null,
          note: trimmedNote ? trimmedNote : null,
          icon: meta.icon,
          color: meta.color,
        })
        showToast("Recurring transaction updated", "success")
      } else {
        await create({
          name: trimmedName,
          type,
          amount: validation.parsedAmount,
          currency,
          category: resolvedCategory,
          frequency,
          startDate,
          nextDueDate,
          accountId: accountId ? (accountId as Id<"accounts">) : undefined,
          toAccountId:
            type === "transfer" && toAccountId
              ? (toAccountId as Id<"accounts">)
              : undefined,
          note: trimmedNote ? trimmedNote : undefined,
          icon: meta.icon,
          color: meta.color,
          isActive: true,
        })
        showToast("Recurring transaction created", "success")
      }
      onClose()
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to save recurring transaction"
      showToast(message, "error")
    } finally {
      setSaving(false)
    }
  }

  const labelStyle = {
    fontSize: 10,
    fontWeight: "500" as const,
    letterSpacing: 1.6,
    textTransform: "uppercase" as const,
    color: colors.mutedText,
  }

  const inputStyle = {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
    backgroundColor: colors.surfaceInset,
  }

  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        borderTopWidth: 1,
        borderColor: colors.border,
        maxHeight: "90%",
        paddingBottom: 28,
      }}
    >
      {/* Header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 16,
          paddingVertical: 14,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}
      >
        <Text
          style={{
            fontSize: 18,
            fontWeight: "600",
            letterSpacing: -0.4,
            color: colors.text,
          }}
        >
          {editing ? "Edit Recurring" : "New Recurring"}
        </Text>
        <TouchableOpacity
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close recurring transaction sheet"
          style={{
            width: 30,
            height: 30,
            borderRadius: 15,
            backgroundColor: colors.surfaceInset,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <X size={15} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 14 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Type Segmented Pills */}
        <View
          style={{
            flexDirection: "row",
            gap: 6,
            backgroundColor: colors.surfaceInset,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.border,
            padding: 4,
          }}
        >
          {TYPE_TABS.map((tab) => {
            const active = type === tab.value
            return (
              <TouchableOpacity
                key={tab.value}
                onPress={() => handleTypeChange(tab.value)}
                style={{
                  flex: 1,
                  paddingVertical: 9,
                  borderRadius: 8,
                  alignItems: "center",
                  backgroundColor: active ? colors.primary : "transparent",
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: active
                      ? colors.primaryForeground
                      : colors.mutedText,
                  }}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            )
          })}
        </View>

        {/* Name */}
        <View style={{ gap: 6 }}>
          <Text style={labelStyle}>NAME</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Rent, Salary, Internet"
            placeholderTextColor={colors.subtleText}
            style={inputStyle}
          />
        </View>

        {/* Amount & Currency */}
        <View style={{ gap: 6 }}>
          <Text style={labelStyle}>AMOUNT & CURRENCY</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <TextInput
              value={amount}
              onChangeText={setAmount}
              keyboardType="numeric"
              placeholder="0.00"
              placeholderTextColor={colors.subtleText}
              style={{
                flex: 1,
                ...inputStyle,
                fontSize: 18,
                fontWeight: "600",
                fontVariant: ["tabular-nums"],
              }}
            />
            <View style={{ flexDirection: "row", gap: 6 }}>
              {currencies.map((c) => {
                const active = currency === c.value
                return (
                  <TouchableOpacity
                    key={c.value}
                    onPress={() => handleSelectCurrency(c.value)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 11,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: active ? colors.primary : colors.border,
                      backgroundColor: active
                        ? colors.primary
                        : colors.surfaceInset,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "600",
                        color: active
                          ? colors.primaryForeground
                          : colors.text,
                      }}
                    >
                      {c.value}
                    </Text>
                  </TouchableOpacity>
                )
              })}
            </View>
          </View>
        </View>

        {/* Frequency */}
        <View style={{ gap: 6 }}>
          <Text style={labelStyle}>FREQUENCY</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6 }}
          >
            {FREQUENCY_OPTIONS.map((option) => {
              const active = frequency === option.value
              return (
                <TouchableOpacity
                  key={option.value}
                  onPress={() => setFrequency(option.value)}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: active ? colors.primary : colors.border,
                    backgroundColor: active
                      ? colors.primary
                      : colors.surfaceInset,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "600",
                      color: active ? colors.primaryForeground : colors.text,
                    }}
                  >
                    {option.label}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </ScrollView>
        </View>

        {/* Category (hidden for transfer) */}
        {type !== "transfer" ? (
          <View style={{ gap: 6 }}>
            <Text style={labelStyle}>CATEGORY</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {categoryOptions.map((c) => {
                const active = category === c.value
                return (
                  <TouchableOpacity
                    key={c.value}
                    onPress={() => setCategory(c.value)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: active ? colors.primary : colors.border,
                      backgroundColor: active
                        ? colors.primary
                        : colors.surfaceInset,
                    }}
                  >
                    <View
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 999,
                        backgroundColor: active
                          ? colors.background
                          : colors.surfaceInset,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <DynamicIcon
                        name={c.icon}
                        size={13}
                        color={colors.text}
                      />
                    </View>
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "600",
                        color: active ? colors.primaryForeground : colors.text,
                      }}
                    >
                      {c.label}
                    </Text>
                  </TouchableOpacity>
                )
              })}
            </ScrollView>
          </View>
        ) : null}

        {/* Account & Destination Account */}
        <View style={{ gap: 10 }}>
          <View style={{ gap: 6 }}>
            <Text style={labelStyle}>
              {type === "transfer" ? "FROM ACCOUNT" : "ACCOUNT (OPTIONAL)"}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6 }}
            >
              {type !== "transfer" ? (
                <TouchableOpacity
                  onPress={() => handleSelectAccount("")}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: !accountId ? colors.primary : colors.border,
                    backgroundColor: !accountId
                      ? colors.primary
                      : colors.surfaceInset,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "600",
                      color: !accountId
                        ? colors.primaryForeground
                        : colors.text,
                    }}
                  >
                    None
                  </Text>
                </TouchableOpacity>
              ) : null}
              {(accounts || []).map((a) => {
                const active = accountId === a._id
                return (
                  <TouchableOpacity
                    key={a._id}
                    onPress={() => handleSelectAccount(a._id)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: active ? colors.primary : colors.border,
                      backgroundColor: active
                        ? colors.primary
                        : colors.surfaceInset,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "600",
                        color: active ? colors.primaryForeground : colors.text,
                      }}
                    >
                      {a.name}
                    </Text>
                  </TouchableOpacity>
                )
              })}
            </ScrollView>
          </View>

          {type === "transfer" ? (
            <View style={{ gap: 6 }}>
              <Text style={labelStyle}>TO ACCOUNT</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 6 }}
              >
                {(accounts || [])
                  .filter((a) => a._id !== accountId)
                  .map((a) => {
                    const active = toAccountId === a._id
                    return (
                      <TouchableOpacity
                        key={a._id}
                        onPress={() => setToAccountId(a._id)}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 8,
                          borderRadius: 999,
                          borderWidth: 1,
                          borderColor: active ? colors.primary : colors.border,
                          backgroundColor: active
                            ? colors.primary
                            : colors.surfaceInset,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: "600",
                            color: active
                              ? colors.primaryForeground
                              : colors.text,
                          }}
                        >
                          {a.name}
                        </Text>
                      </TouchableOpacity>
                    )
                  })}
              </ScrollView>
            </View>
          ) : null}
        </View>

        {/* Start Date & Next Due Date */}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={labelStyle}>START DATE</Text>
            <TextInput
              value={startDate}
              onChangeText={handleStartDateChange}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.subtleText}
              autoCapitalize="none"
              autoCorrect={false}
              style={{
                ...inputStyle,
                fontVariant: ["tabular-nums"],
              }}
            />
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={labelStyle}>NEXT DUE DATE</Text>
            <TextInput
              value={nextDueDate}
              onChangeText={handleNextDueDateChange}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.subtleText}
              autoCapitalize="none"
              autoCorrect={false}
              style={{
                ...inputStyle,
                fontVariant: ["tabular-nums"],
              }}
            />
          </View>
        </View>

        {/* Note */}
        <View style={{ gap: 6 }}>
          <Text style={labelStyle}>NOTE (OPTIONAL)</Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Optional details or reference"
            placeholderTextColor={colors.subtleText}
            style={inputStyle}
          />
        </View>

        <Button size="lg" onPress={handleSave} loading={saving}>
          {editing ? "Save Changes" : "Create Recurring"}
        </Button>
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
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.6)",
          justifyContent: "flex-end",
        }}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={onClose}
          style={{ flex: 1 }}
        />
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
