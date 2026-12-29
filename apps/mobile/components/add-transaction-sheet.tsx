import React, { useState } from "react"
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
} from "react-native"
import { useMutation, useQuery } from "convex/react"
import { useAuth } from "@clerk/expo"
import { api } from "@/convex/_generated/api"
import { X } from "lucide-react-native"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Radii, Type } from "@/constants/theme"
import { useThemeColor } from "@/hooks/use-theme-color"
import { useAlert } from "@/hooks/use-alert"
import {
  TransactionType,
  expenseCategories,
  incomeCategories,
  financeCategoryMeta,
  mapSubscriptionCategoryToFinanceCategory,
  todayKey,
} from "@/constants/finance"

interface AddTransactionSheetProps {
  visible: boolean
  onClose: () => void
  defaultType?: TransactionType
}

export function AddTransactionSheet({
  visible,
  onClose,
  defaultType = "expense",
}: AddTransactionSheetProps) {
  const { colors } = useThemeColor()
  const { isSignedIn } = useAuth()
  const { showToast } = useAlert()

  const create = useMutation(api.transactions.create)
  const accounts = useQuery(api.accounts.list, isSignedIn && visible ? {} : "skip")
  const subscriptions = useQuery(api.subscriptions.list, isSignedIn && visible ? {} : "skip")

  const [type, setType] = useState<TransactionType>(defaultType)
  const [amount, setAmount] = useState("")
  const [category, setCategory] = useState("food")
  const [date, setDate] = useState(todayKey())
  const [note, setNote] = useState("")
  const [accountId, setAccountId] = useState("")
  const [toAccountId, setToAccountId] = useState("")
  const [subscriptionId, setSubscriptionId] = useState("")
  const [loading, setLoading] = useState(false)

  const categoryOptions = type === "income" ? incomeCategories : expenseCategories
  const activeCategory = financeCategoryMeta(type === "transfer" ? "transfer" : category)

  const handleClose = () => {
    setType(defaultType)
    setAmount("")
    setCategory("food")
    setDate(todayKey())
    setNote("")
    setAccountId("")
    setToAccountId("")
    setSubscriptionId("")
    onClose()
  }

  const handleSelectSubscription = (subId: string) => {
    if (!subId) {
      setSubscriptionId("")
      return
    }
    setSubscriptionId(subId)
    const sub = subscriptions?.find((s) => s._id === subId)
    if (sub) {
      setNote(sub.name)
      setAmount(String(sub.price))
      if (sub.accountId) setAccountId(sub.accountId)
      setCategory(mapSubscriptionCategoryToFinanceCategory(sub.category))
    }
  }

  const handleTypeChange = (next: TransactionType) => {
    setType(next)
    if (next === "income" && !incomeCategories.some((c) => c.value === category)) {
      setCategory("salary")
    }
    if (next === "expense" && !expenseCategories.some((c) => c.value === category)) {
      setCategory("food")
    }
  }

  const handleSave = async () => {
    const parsed = parseFloat(amount)
    if (isNaN(parsed) || parsed <= 0) {
      showToast("Enter a valid amount", "error")
      return
    }
    if (!date) {
      showToast("Enter a date", "error")
      return
    }
    if (!accountId) {
      showToast("Select an account", "error")
      return
    }
    if (type === "transfer" && (!toAccountId || accountId === toAccountId)) {
      showToast("Pick two different accounts", "error")
      return
    }
    setLoading(true)
    try {
      const accountCurrency =
        accounts?.find((a) => a._id === accountId)?.currency || "IDR"
      await create({
        type,
        amount: parsed,
        currency: accountCurrency,
        category: type === "transfer" ? "transfer" : category,
        date,
        note: note.trim() ? note.trim() : undefined,
        accountId: accountId as never,
        toAccountId: (type === "transfer" ? toAccountId : undefined) as never,
        subscriptionId: subscriptionId ? (subscriptionId as never) : undefined,
        icon: activeCategory.icon,
        color: activeCategory.color,
      })
      showToast("Entry saved", "success")
      handleClose()
    } catch {
      showToast("Failed to save entry", "error")
    } finally {
      setLoading(false)
    }
  }

  const typeTabs: { value: TransactionType; label: string }[] = [
    { value: "expense", label: "Expense" },
    { value: "income", label: "Income" },
    { value: "transfer", label: "Transfer" },
  ]

  const currencyCode = accounts?.find((a) => a._id === accountId)?.currency || "IDR"

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View style={{ flex: 1, backgroundColor: "rgba(10,10,15,0.72)", justifyContent: "flex-end" }}>
        <TouchableOpacity activeOpacity={1} onPress={handleClose} style={{ flex: 1 }} />
        <View
          style={{
            backgroundColor: colors.card,
            borderTopWidth: 1,
            borderColor: colors.border,
            borderTopLeftRadius: Radii.overlay,
            borderTopRightRadius: Radii.overlay,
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
              New entry
            </Text>
            <TouchableOpacity
              onPress={handleClose}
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

          <ScrollView contentContainerStyle={{ padding: 18, gap: 16 }} keyboardShouldPersistTaps="handled">
            <View style={{ flexDirection: "row", gap: 18 }}>
              {typeTabs.map((t) => {
                const active = type === t.value
                return (
                  <TouchableOpacity
                    key={t.value}
                    onPress={() => handleTypeChange(t.value)}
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
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                )
              })}
            </View>

            <View style={{ flexDirection: "row", gap: 12 }}>
              <Input
                label={`Amount ${currencyCode}`}
                value={amount}
                onChangeText={setAmount}
                keyboardType="numeric"
                placeholder="0"
                style={Type.numeral}
                containerStyle={{ flex: 1 }}
              />
              <Input
                label="Date"
                value={date}
                onChangeText={setDate}
                placeholder="YYYY-MM-DD"
                style={Type.numeral}
                containerStyle={{ flex: 1 }}
              />
            </View>

            <Input
              label="Title or note"
              value={note}
              onChangeText={setNote}
              placeholder={type === "income" ? "Salary" : "Lunch"}
            />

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
            ) : null}

            <View style={{ gap: 8 }}>
              <Text style={[Type.label, { color: colors.mutedText }]}>
                {type === "transfer" ? "From account" : "Account"}
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {(accounts || []).map((a) => {
                  const active = accountId === a._id
                  return (
                    <TouchableOpacity
                      key={a._id}
                      onPress={() => setAccountId(a._id)}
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
                        {a.name}
                      </Text>
                    </TouchableOpacity>
                  )
                })}
              </ScrollView>
            </View>

            {type === "transfer" ? (
              <View style={{ gap: 8 }}>
                <Text style={[Type.label, { color: colors.mutedText }]}>To account</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {(accounts || [])
                    .filter((a) => a._id !== accountId)
                    .map((a) => {
                      const active = toAccountId === a._id
                      return (
                        <TouchableOpacity
                          key={a._id}
                          onPress={() => setToAccountId(a._id)}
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
                            {a.name}
                          </Text>
                        </TouchableOpacity>
                      )
                    })}
                </ScrollView>
              </View>
            ) : null}

            {type === "expense" && subscriptions && subscriptions.length > 0 ? (
              <View style={{ gap: 8 }}>
                <Text style={[Type.label, { color: colors.mutedText }]}>Link bill</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  <TouchableOpacity
                    onPress={() => handleSelectSubscription("")}
                    style={{
                      minHeight: 36,
                      justifyContent: "center",
                      paddingHorizontal: 12,
                      borderRadius: Radii.control,
                      backgroundColor: !subscriptionId ? colors.surfaceHover : colors.well,
                    }}
                  >
                    <Text style={{ fontSize: 12, color: !subscriptionId ? colors.text : colors.mutedText }}>
                      None
                    </Text>
                  </TouchableOpacity>
                  {subscriptions.map((s) => {
                    const active = subscriptionId === s._id
                    return (
                      <TouchableOpacity
                        key={s._id}
                        onPress={() => handleSelectSubscription(s._id)}
                        style={{
                          minHeight: 36,
                          justifyContent: "center",
                          paddingHorizontal: 12,
                          borderRadius: Radii.control,
                          backgroundColor: active ? colors.surfaceHover : colors.well,
                        }}
                      >
                        <Text style={{ fontSize: 12, color: active ? colors.text : colors.mutedText }}>
                          {s.name}
                        </Text>
                      </TouchableOpacity>
                    )
                  })}
                </ScrollView>
              </View>
            ) : null}

            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10, paddingTop: 4 }}>
              <Button variant="ghost" onPress={handleClose}>Cancel</Button>
              <Button onPress={handleSave} loading={loading}>Save entry</Button>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}
