import React, { useMemo, useRef, useState } from "react"
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native"
import { useAuth } from "@clerk/expo"
import { useMutation, useQuery } from "convex/react"
import { X } from "lucide-react-native"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Radii, Type } from "@/constants/theme"
import { todayKey } from "@/constants/finance"
import { useAlert } from "@/hooks/use-alert"
import { useThemeColor } from "@/hooks/use-theme-color"
import { convertCurrency, formatCurrencyAmount } from "@/lib/currency"
import {
  buildReimbursementTransaction,
  setSplitMemberPaid,
  type SplitMember,
} from "@/lib/reimbursement"

export interface ReimbursementMember {
  index: number
  name: string
  shareAmount: number
}

export interface ReimbursementSubscription {
  _id: string
  name: string
  currency: string
  icon?: string
  color?: string
  accountId?: string
  splitMembers?: SplitMember[]
}

export interface RecordReimbursementSheetProps {
  visible: boolean
  onClose: () => void
  member: ReimbursementMember | null
  subscription: ReimbursementSubscription | null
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

function RecordReimbursementForm({
  member,
  subscription,
  activeAccounts,
  rates,
  onClose,
  onSuccess,
  submittingRef,
}: {
  member: ReimbursementMember
  subscription: ReimbursementSubscription
  activeAccounts: AccountItem[]
  rates?: Record<string, number>
  onClose: () => void
  onSuccess?: () => void
  submittingRef: React.MutableRefObject<boolean>
}) {
  const { colors } = useThemeColor()
  const { showToast } = useAlert()
  const createTransactionMutation = useMutation(api.transactions.create)
  const updateSubscriptionMutation = useMutation(api.subscriptions.update)

  const defaultAccountId = useMemo(() => {
    if (subscription.accountId && activeAccounts.some((a) => a._id === subscription.accountId)) {
      return subscription.accountId
    }
    return activeAccounts.length > 0 ? activeAccounts[0]._id : ""
  }, [subscription.accountId, activeAccounts])

  const [amount, setAmount] = useState(() => member.shareAmount.toString())
  const [date, setDate] = useState(() => todayKey())
  const [accountId, setAccountId] = useState(defaultAccountId)
  const [accountTouched, setAccountTouched] = useState(false)
  const [note, setNote] = useState(() => `${member.name} share for ${subscription.name}`)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const effectiveAccountId = accountTouched ? accountId : defaultAccountId
  const selectedAccount = activeAccounts.find((a) => a._id === effectiveAccountId)
  const parsedAmount = parseFloat(amount || "0")
  const safeParsedAmount = Number.isFinite(parsedAmount) ? parsedAmount : 0
  const isCrossCurrency = Boolean(
    selectedAccount &&
      selectedAccount.currency.toUpperCase() !== subscription.currency.toUpperCase()
  )
  const convertedAccountAmount =
    isCrossCurrency && selectedAccount
      ? Math.round(
          convertCurrency(safeParsedAmount, subscription.currency, selectedAccount.currency, rates) *
            100
        ) / 100
      : safeParsedAmount

  const handleClose = () => {
    if (!submittingRef.current && !isSubmitting) onClose()
  }

  const handleRecordIncome = async () => {
    if (submittingRef.current || isSubmitting) return

    const numAmount = parseFloat(amount)
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      showToast("Enter a valid amount", "error")
      return
    }

    const trimmedDate = date.trim()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
      showToast("Enter date as YYYY-MM-DD", "error")
      return
    }

    submittingRef.current = true
    setIsSubmitting(true)
    try {
      const payload = buildReimbursementTransaction({
        amount: numAmount,
        subscriptionCurrency: subscription.currency,
        subscriptionId: subscription._id,
        date: trimmedDate,
        note,
        selectedAccount: selectedAccount
          ? { _id: selectedAccount._id, currency: selectedAccount.currency }
          : null,
        rates,
        convertFn: convertCurrency,
      })

      await createTransactionMutation({
        type: payload.type,
        amount: payload.amount,
        currency: payload.currency,
        category: payload.category,
        date: payload.date,
        note: payload.note,
        accountId: payload.accountId ? (payload.accountId as Id<"accounts">) : undefined,
        subscriptionId: payload.subscriptionId as Id<"subscriptions">,
        icon: payload.icon,
        color: payload.color,
      })

      await updateSubscriptionMutation({
        id: subscription._id as Id<"subscriptions">,
        splitMembers: setSplitMemberPaid(subscription.splitMembers, member.index, true),
      })

      showToast(`${member.name} marked paid`, "success")
      submittingRef.current = false
      onClose()
      onSuccess?.()
    } catch {
      showToast("Failed to save reimbursement", "error")
    } finally {
      submittingRef.current = false
      setIsSubmitting(false)
    }
  }

  const handleMarkPaidOnly = async () => {
    if (submittingRef.current || isSubmitting) return

    submittingRef.current = true
    setIsSubmitting(true)
    try {
      await updateSubscriptionMutation({
        id: subscription._id as Id<"subscriptions">,
        splitMembers: setSplitMemberPaid(subscription.splitMembers, member.index, true),
      })
      showToast(`${member.name} marked paid`, "success")
      submittingRef.current = false
      onClose()
      onSuccess?.()
    } catch {
      showToast("Failed to mark paid", "error")
    } finally {
      submittingRef.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: "rgba(10,10,15,0.72)", justifyContent: "flex-end" }}
    >
      <Pressable
        disabled={isSubmitting}
        onPress={handleClose}
        accessibilityLabel="Close reimbursement sheet backdrop"
        style={{ flex: 1 }}
      />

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
            {member.name} share
          </Text>
          <TouchableOpacity
            onPress={handleClose}
            disabled={isSubmitting}
            accessibilityLabel="Close"
            style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", marginRight: -10 }}
          >
            <X size={16} color={colors.mutedText} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={{ padding: 18, gap: 16 }} keyboardShouldPersistTaps="handled">
          <View style={{ gap: 8 }}>
            <Text style={[Type.label, { color: colors.mutedText }]}>Deposit account</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {activeAccounts.map((acc) => {
                const isSelected = effectiveAccountId === acc._id
                return (
                  <TouchableOpacity
                    key={acc._id}
                    disabled={isSubmitting}
                    onPress={() => {
                      setAccountTouched(true)
                      setAccountId(acc._id)
                    }}
                    style={{
                      minHeight: 38,
                      justifyContent: "center",
                      paddingHorizontal: 12,
                      borderRadius: Radii.control,
                      backgroundColor: isSelected ? colors.surfaceHover : colors.well,
                    }}
                  >
                    <Text style={{ fontSize: 12, color: isSelected ? colors.text : colors.mutedText }}>
                      {acc.name}
                    </Text>
                  </TouchableOpacity>
                )
              })}
              <TouchableOpacity
                disabled={isSubmitting}
                onPress={() => {
                  setAccountTouched(true)
                  setAccountId("")
                }}
                style={{
                  minHeight: 38,
                  justifyContent: "center",
                  paddingHorizontal: 12,
                  borderRadius: Radii.control,
                  backgroundColor: !effectiveAccountId ? colors.surfaceHover : colors.well,
                }}
              >
                <Text style={{ fontSize: 12, color: !effectiveAccountId ? colors.text : colors.mutedText }}>
                  None
                </Text>
              </TouchableOpacity>
            </ScrollView>

            {isCrossCurrency && selectedAccount ? (
              <Text style={{ fontSize: 11, color: colors.mutedText, fontVariant: ["tabular-nums"] }}>
                Deposits about {formatCurrencyAmount(convertedAccountAmount, selectedAccount.currency)} into {selectedAccount.name}
              </Text>
            ) : null}
          </View>

          <View style={{ flexDirection: "row", gap: 12 }}>
            <Input
              label={`Amount ${subscription.currency}`}
              value={amount}
              onChangeText={setAmount}
              keyboardType="numeric"
              editable={!isSubmitting}
              style={Type.numeral}
              containerStyle={{ flex: 1 }}
            />
            <Input
              label="Date"
              value={date}
              onChangeText={setDate}
              placeholder="YYYY-MM-DD"
              editable={!isSubmitting}
              style={Type.numeral}
              containerStyle={{ flex: 1 }}
            />
          </View>

          <Input
            label="Note"
            value={note}
            onChangeText={setNote}
            editable={!isSubmitting}
          />

          <View style={{ gap: 10 }}>
            <Button
              onPress={() => void handleRecordIncome()}
              disabled={isSubmitting || !amount.trim() || !date.trim()}
              loading={isSubmitting}
            >
              Record income and mark paid
            </Button>
            <Button
              variant="secondary"
              onPress={() => void handleMarkPaidOnly()}
              disabled={isSubmitting}
            >
              Mark paid only
            </Button>
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  )
}

export function RecordReimbursementSheet({
  visible,
  onClose,
  member,
  subscription,
  rates,
  onSuccess,
}: RecordReimbursementSheetProps) {
  const { isSignedIn } = useAuth()
  const submittingRef = useRef(false)

  const accounts = useQuery(api.accounts.list, isSignedIn && visible ? {} : "skip")
  const activeAccounts = useMemo(
    () => (accounts?.filter((a) => !a.isArchived) ?? []) as AccountItem[],
    [accounts]
  )

  return (
    <Modal
      visible={visible && Boolean(member && subscription)}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!submittingRef.current) onClose()
      }}
    >
      {visible && member && subscription ? (
        <RecordReimbursementForm
          key={`${member?.index ?? "none"}-${visible}`}
          member={member}
          subscription={subscription}
          activeAccounts={activeAccounts}
          rates={rates}
          onClose={onClose}
          onSuccess={onSuccess}
          submittingRef={submittingRef}
        />
      ) : null}
    </Modal>
  )
}
