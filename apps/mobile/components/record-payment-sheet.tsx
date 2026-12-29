import React, { useState, useMemo } from "react"
import { View, Text, TouchableOpacity, ScrollView, Modal } from "react-native"
import { useQuery, useMutation } from "convex/react"
import { useAuth } from "@clerk/expo"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { Check, X } from "lucide-react-native"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Radii, Type } from "@/constants/theme"
import { formatCurrencyAmount, convertCurrency } from "@/lib/currency"
import { useThemeColor } from "@/hooks/use-theme-color"
import { useAlert } from "@/hooks/use-alert"

export interface RecordPaymentTarget {
  _id: string
  name: string
  price: number
  currency: string
  cycle?: string
  accountId?: string
  icon?: string
  color?: string
  nextBilling?: string
  lastPaymentDate?: string
}

interface RecordPaymentSheetProps {
  visible: boolean
  onClose: () => void
  subscription: RecordPaymentTarget | null
  rates?: Record<string, number>
  onSuccess?: () => void
}

interface AccountItem {
  _id: string
  name: string
  type: string
  balance: number
  currency: string
  isArchived?: boolean
}

function RecordPaymentSheetForm({
  subscription,
  activeAccounts,
  rates,
  onClose,
  onSuccess,
}: {
  subscription: RecordPaymentTarget
  activeAccounts: AccountItem[]
  rates?: Record<string, number>
  onClose: () => void
  onSuccess?: () => void
}) {
  const { colors } = useThemeColor()
  const { showToast } = useAlert()
  const recordPaymentMutation = useMutation(api.subscriptions.recordPayment)

  const defaultAccountId = useMemo(() => {
    if (subscription.accountId && activeAccounts.some((a) => a._id === subscription.accountId)) {
      return subscription.accountId
    }
    return activeAccounts.length > 0 ? activeAccounts[0]._id : ""
  }, [subscription.accountId, activeAccounts])

  const [amount, setAmount] = useState(() => subscription.price.toString())
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0])
  const [accountId, setAccountId] = useState(defaultAccountId)
  const [linkAccount, setLinkAccount] = useState(() =>
    Boolean(subscription.accountId && activeAccounts.some((a) => a._id === subscription.accountId))
  )
  const [loading, setLoading] = useState(false)

  const selectedAccount = activeAccounts.find((a) => a._id === accountId)
  const parsedAmount = parseFloat(amount || "0")
  const convertedAccountDeduction =
    selectedAccount && selectedAccount.currency !== subscription.currency
      ? convertCurrency(parsedAmount, subscription.currency, selectedAccount.currency, rates)
      : parsedAmount

  const handleSubmit = async () => {
    const numAmount = parseFloat(amount)
    if (isNaN(numAmount) || numAmount < 0) {
      showToast("Enter a valid amount", "error")
      return
    }
    if (!date) {
      showToast("Enter a valid date", "error")
      return
    }

    setLoading(true)
    try {
      const res = await recordPaymentMutation({
        id: subscription._id as Id<"subscriptions">,
        amount: numAmount,
        date,
        accountId: accountId ? (accountId as Id<"accounts">) : undefined,
        linkAccount: Boolean(accountId && linkAccount),
      })
      showToast(
        res.isActive ? `Payment saved, next ${res.nextBilling}` : "Final payment saved",
        "success"
      )
      onClose()
      onSuccess?.()
    } catch {
      showToast("Failed to save payment", "error")
    } finally {
      setLoading(false)
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 18, gap: 16 }} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 8 }}>
        <Text style={[Type.label, { color: colors.mutedText }]}>Account</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {activeAccounts.map((a) => {
            const isSelected = accountId === a._id
            return (
              <TouchableOpacity
                key={a._id}
                onPress={() => {
                  setAccountId(a._id)
                  setLinkAccount(a._id === subscription.accountId)
                }}
                style={{
                  minHeight: 38,
                  justifyContent: "center",
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: Radii.control,
                  backgroundColor: isSelected ? colors.surfaceHover : colors.well,
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: isSelected ? "500" : "400", color: isSelected ? colors.text : colors.mutedText }}>
                  {a.name}
                </Text>
              </TouchableOpacity>
            )
          })}
          <TouchableOpacity
            onPress={() => {
              setAccountId("")
              setLinkAccount(false)
            }}
            style={{
              minHeight: 38,
              justifyContent: "center",
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: Radii.control,
              backgroundColor: !accountId ? colors.surfaceHover : colors.well,
            }}
          >
            <Text style={{ fontSize: 12, color: !accountId ? colors.text : colors.mutedText }}>
              None
            </Text>
          </TouchableOpacity>
        </ScrollView>

        {selectedAccount && selectedAccount.currency !== subscription.currency ? (
          <Text style={{ fontSize: 11, color: colors.mutedText, fontVariant: ["tabular-nums"] }}>
            Deducts about {formatCurrencyAmount(convertedAccountDeduction, selectedAccount.currency)} from {selectedAccount.name}
          </Text>
        ) : null}
      </View>

      <View style={{ flexDirection: "row", gap: 12 }}>
        <Input
          label={`Amount ${subscription.currency}`}
          value={amount}
          onChangeText={setAmount}
          keyboardType="numeric"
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

      {accountId ? (
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => setLinkAccount(!linkAccount)}
          style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 36 }}
        >
          <View
            style={{
              width: 18,
              height: 18,
              borderRadius: 4,
              backgroundColor: linkAccount ? colors.signal : colors.surface,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {linkAccount ? <Check size={12} color={colors.signalForeground} strokeWidth={2.5} /> : null}
          </View>
          <Text style={{ fontSize: 12, color: colors.mutedText }}>
            Use as default account for {subscription.name}
          </Text>
        </TouchableOpacity>
      ) : null}

      <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10 }}>
        <Button variant="ghost" onPress={onClose}>Cancel</Button>
        <Button onPress={handleSubmit} loading={loading}>Save payment</Button>
      </View>
    </ScrollView>
  )
}

export function RecordPaymentSheet({
  visible,
  onClose,
  subscription,
  rates,
  onSuccess,
}: RecordPaymentSheetProps) {
  const { colors } = useThemeColor()
  const { isSignedIn } = useAuth()

  const accounts = useQuery(api.accounts.list, isSignedIn && visible ? {} : "skip")
  const activeAccounts = (accounts?.filter((a) => !a.isArchived) || []) as AccountItem[]

  if (!subscription) return null

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(10,10,15,0.72)", justifyContent: "flex-end" }}>
        <TouchableOpacity activeOpacity={1} onPress={onClose} style={{ flex: 1 }} />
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
              Mark {subscription.name} paid
            </Text>
            <TouchableOpacity
              onPress={onClose}
              accessibilityLabel="Close dialog"
              style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", marginRight: -10 }}
            >
              <X size={16} color={colors.mutedText} />
            </TouchableOpacity>
          </View>

          {visible ? (
            <RecordPaymentSheetForm
              key={`${subscription._id}-${visible}`}
              subscription={subscription}
              activeAccounts={activeAccounts}
              rates={rates}
              onClose={onClose}
              onSuccess={onSuccess}
            />
          ) : null}
        </View>
      </View>
    </Modal>
  )
}
