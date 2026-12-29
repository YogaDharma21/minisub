import React, { useState, useMemo, useRef, useEffect } from "react"
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useRouter } from "expo-router"
import { useQuery } from "convex/react"
import { useAuth } from "@clerk/expo"
import { api } from "@/convex/_generated/api"
import { X } from "lucide-react-native"
import { Radii } from "@/constants/theme"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { convertAndFormat } from "@/lib/currency"
import { financeCategoryMeta } from "@/constants/finance"
import { currencies } from "@/constants/currencies"
import { useThemeColor } from "@/hooks/use-theme-color"
import { useAlert } from "@/hooks/use-alert"

export interface SearchModalProps {
  visible: boolean
  onClose: () => void
  onAddSubscription?: () => void
  onAddTransaction?: () => void
}

export function SearchModal({
  visible,
  onClose,
  onAddSubscription,
  onAddTransaction,
}: SearchModalProps) {
  const router = useRouter()
  const { colors } = useThemeColor()
  const { isSignedIn } = useAuth()
  const { primaryCurrency, setPrimaryCurrency, rates } = usePrimaryCurrency()
  const {
    showAddTransaction,
    showAddSubscription,
    showAddAccount,
    showAddBudget,
  } = useAlert()
  const subscriptions = useQuery(api.subscriptions.list, isSignedIn ? {} : "skip")
  const transactions = useQuery(api.transactions.list, isSignedIn ? { limit: 50 } : "skip")

  const [query, setQuery] = useState("")
  const [prevVisible, setPrevVisible] = useState(visible)
  const inputRef = useRef<TextInput>(null)

  if (prevVisible !== visible) {
    setPrevVisible(visible)
    if (!visible) setQuery("")
  }

  useEffect(() => {
    if (visible) {
      const timer = setTimeout(() => {
        inputRef.current?.focus()
      }, 80)
      return () => clearTimeout(timer)
    }
  }, [visible])

  const filteredSubs = useMemo(() => {
    if (!subscriptions) return []
    const q = query.trim().toLowerCase()
    if (!q) return subscriptions.slice(0, 5)
    return subscriptions
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          (s.account && s.account.toLowerCase().includes(q))
      )
      .slice(0, 8)
  }, [subscriptions, query])

  const filteredTxns = useMemo(() => {
    if (!transactions) return []
    const q = query.trim().toLowerCase()
    if (!q) return transactions.slice(0, 4)
    return transactions
      .filter((t) => {
        const meta = financeCategoryMeta(t.category)
        return (
          (t.note || "").toLowerCase().includes(q) ||
          meta.label.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
        )
      })
      .slice(0, 6)
  }, [transactions, query])

  const quickActions = useMemo(() => {
    const q = query.trim().toLowerCase()
    const actions = [
      { id: "nav-home", label: "Home", route: "home", run: () => router.push("/(tabs)" as never) },
      { id: "nav-txns", label: "Ledger", route: "transactions", run: () => router.push("/(tabs)/transactions" as never) },
      { id: "nav-accounts", label: "Accounts", route: "accounts", run: () => router.push("/(tabs)/accounts" as never) },
      { id: "nav-subs", label: "Bills", route: "subscriptions", run: () => router.push("/(tabs)/subscriptions" as never) },
      { id: "nav-calendar", label: "Calendar", route: "calendar", run: () => router.push("/(tabs)/calendar" as never) },
      { id: "nav-stats", label: "Trends", route: "stats", run: () => router.push("/(tabs)/stats" as never) },
      { id: "nav-budgets", label: "Budgets", route: "budgets", run: () => router.push("/(tabs)/budgets" as never) },
      { id: "nav-settings", label: "Settings", route: "settings", run: () => router.push("/(tabs)/settings" as never) },
      { id: "cards", label: "Card vault", route: "cards", run: () => router.push("/modal/cards" as never) },
      {
        id: "add-txn",
        label: "New entry",
        route: "add",
        run: () => (onAddTransaction ? onAddTransaction() : showAddTransaction()),
      },
      {
        id: "add-sub",
        label: "New bill",
        route: "add",
        run: () => (onAddSubscription ? onAddSubscription() : showAddSubscription()),
      },
      { id: "add-account", label: "New account", route: "add", run: () => showAddAccount() },
      { id: "add-budget", label: "New budget", route: "add", run: () => showAddBudget() },
    ]
    if (!q) return actions.slice(0, 8)
    return actions.filter(
      (a) => a.label.toLowerCase().includes(q) || a.route.toLowerCase().includes(q)
    )
  }, [
    query,
    router,
    onAddSubscription,
    onAddTransaction,
    showAddTransaction,
    showAddSubscription,
    showAddAccount,
    showAddBudget,
  ])

  const currencyActions = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return currencies
      .filter((c) => c.value.toLowerCase().includes(q))
      .slice(0, 3)
  }, [query])

  const rowStyle = {
    minHeight: 46,
    paddingVertical: 10,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  }

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          backgroundColor: "rgba(10,10,15,0.72)",
          justifyContent: "flex-start",
          paddingTop: Platform.OS === "ios" ? 56 : 32,
          paddingHorizontal: 16,
        }}
      >
        <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
          <View
            style={{
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: Radii.overlay,
              overflow: "hidden",
              maxHeight: "82%",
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
                Search
              </Text>
              <TouchableOpacity
                onPress={onClose}
                accessibilityLabel="Close search"
                style={{
                  width: 36,
                  height: 36,
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: -8,
                }}
              >
                <X size={16} color={colors.mutedText} />
              </TouchableOpacity>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ padding: 18, gap: 16, paddingBottom: 24 }}
            >
              <TextInput
                ref={inputRef}
                value={query}
                onChangeText={setQuery}
                placeholder="Jump to route, bill, or entry"
                placeholderTextColor={colors.subtleText}
                style={{
                  minHeight: 44,
                  backgroundColor: colors.well,
                  borderRadius: Radii.control,
                  paddingHorizontal: 12,
                  fontSize: 13,
                  color: colors.text,
                }}
                autoCapitalize="none"
                autoCorrect={false}
              />

              <View>
                {quickActions.map((action) => (
                  <TouchableOpacity
                    key={action.id}
                    activeOpacity={0.75}
                    onPress={() => {
                      onClose()
                      action.run()
                    }}
                    style={rowStyle}
                  >
                    <Text style={{ fontSize: 14, color: colors.text }}>
                      {action.label}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.subtleText }}>
                      {action.route}
                    </Text>
                  </TouchableOpacity>
                ))}

                {filteredSubs.map((sub) => (
                  <TouchableOpacity
                    key={sub._id}
                    activeOpacity={0.75}
                    onPress={() => {
                      onClose()
                      router.push(`/subscriptions/${sub._id}` as never)
                    }}
                    style={rowStyle}
                  >
                    <Text numberOfLines={1} style={{ fontSize: 14, color: colors.text, flex: 1 }}>
                      {sub.name}
                    </Text>
                    <Text
                      style={{
                        fontSize: 11,
                        color: colors.subtleText,
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      {convertAndFormat(sub.price, sub.currency, primaryCurrency, rates)}
                    </Text>
                  </TouchableOpacity>
                ))}

                {filteredTxns.map((txn) => {
                  const meta = financeCategoryMeta(txn.category)
                  return (
                    <TouchableOpacity
                      key={txn._id}
                      activeOpacity={0.75}
                      onPress={() => {
                        onClose()
                        router.push("/(tabs)/transactions" as never)
                      }}
                      style={rowStyle}
                    >
                      <Text numberOfLines={1} style={{ fontSize: 14, color: colors.text, flex: 1 }}>
                        {txn.note || meta.label}
                      </Text>
                      <Text
                        style={{
                          fontSize: 11,
                          color: colors.subtleText,
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {convertAndFormat(txn.amount, txn.currency, primaryCurrency, rates)}
                      </Text>
                    </TouchableOpacity>
                  )
                })}

                {currencyActions.map((c) => (
                  <TouchableOpacity
                    key={c.value}
                    activeOpacity={0.75}
                    onPress={async () => {
                      await setPrimaryCurrency(c.value)
                      onClose()
                    }}
                    style={rowStyle}
                  >
                    <Text style={{ fontSize: 14, color: colors.text }}>
                      Switch currency to {c.value}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.subtleText }}>
                      currency
                    </Text>
                  </TouchableOpacity>
                ))}

                {quickActions.length === 0 &&
                filteredSubs.length === 0 &&
                filteredTxns.length === 0 &&
                currencyActions.length === 0 ? (
                  <Text style={{ fontSize: 13, color: colors.mutedText, paddingVertical: 14 }}>
                    No matches
                  </Text>
                ) : null}
              </View>
            </ScrollView>
          </View>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  )
}

export const CommandPalette = SearchModal
