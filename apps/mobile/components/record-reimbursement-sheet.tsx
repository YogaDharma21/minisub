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
import { AlertCircle, Wallet, X } from "lucide-react-native"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { DynamicIcon } from "@/components/dynamic-icon"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label, Numeral, Surface } from "@/components/ui/surface"
import { todayKey } from "@/constants/finance"
import { Type } from "@/constants/theme"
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

interface RecordReimbursementFormProps {
  member: ReimbursementMember
  subscription: ReimbursementSubscription
  activeAccounts: AccountItem[]
  rates?: Record<string, number>
  onClose: () => void
  onSuccess?: () => void
  submittingRef: React.MutableRefObject<boolean>
}

function RecordReimbursementForm({
  member,
  subscription,
  activeAccounts,
  rates,
  onClose,
  onSuccess,
  submittingRef,
}: RecordReimbursementFormProps) {
  const { colors } = useThemeColor()
  const { showToast } = useAlert()
  const createTransactionMutation = useMutation(api.transactions.create)
  const updateSubscriptionMutation = useMutation(api.subscriptions.update)

  const defaultAccountId = useMemo(() => {
    if (
      subscription.accountId &&
      activeAccounts.some((a) => a._id === subscription.accountId)
    ) {
      return subscription.accountId
    }
    return activeAccounts.length > 0 ? activeAccounts[0]._id : ""
  }, [subscription.accountId, activeAccounts])

  const [amount, setAmount] = useState(() => member.shareAmount.toString())
  const [date, setDate] = useState(() => todayKey())
  const [accountId, setAccountId] = useState(defaultAccountId)
  const [accountTouched, setAccountTouched] = useState(false)
  const [note, setNote] = useState(
    () => `${member.name} share for ${subscription.name}`
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  const effectiveAccountId = accountTouched ? accountId : defaultAccountId
  const selectedAccount = activeAccounts.find(
    (a) => a._id === effectiveAccountId
  )
  const parsedAmount = parseFloat(amount || "0")
  const safeParsedAmount = Number.isFinite(parsedAmount) ? parsedAmount : 0
  const isCrossCurrency = Boolean(
    selectedAccount &&
      selectedAccount.currency.toUpperCase() !==
        subscription.currency.toUpperCase()
  )
  const convertedAccountAmount =
    isCrossCurrency && selectedAccount
      ? Math.round(
          convertCurrency(
            safeParsedAmount,
            subscription.currency,
            selectedAccount.currency,
            rates
          ) * 100
        ) / 100
      : safeParsedAmount

  const handleClose = () => {
    if (submittingRef.current || isSubmitting) return
    onClose()
  }

  const handleSelectAccount = (nextAccountId: string) => {
    setAccountTouched(true)
    setAccountId(nextAccountId)
  }

  const handleRecordIncome = async () => {
    if (submittingRef.current || isSubmitting) return

    const numAmount = parseFloat(amount)
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      showToast("Please enter a valid amount", "error")
      return
    }

    const trimmedDate = date.trim()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
      showToast("Please enter a valid date (YYYY-MM-DD)", "error")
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
        accountId: payload.accountId
          ? (payload.accountId as Id<"accounts">)
          : undefined,
        subscriptionId: payload.subscriptionId as Id<"subscriptions">,
        icon: payload.icon,
        color: payload.color,
      })

      const updatedMembers = setSplitMemberPaid(
        subscription.splitMembers,
        member.index,
        true
      )

      await updateSubscriptionMutation({
        id: subscription._id as Id<"subscriptions">,
        splitMembers: updatedMembers,
      })

      showToast(
        `Recorded income and marked ${member.name} as paid`,
        "success"
      )
      submittingRef.current = false
      onClose()
      onSuccess?.()
    } catch {
      showToast(
        `Failed to record reimbursement for ${member.name}`,
        "error"
      )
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
      const updatedMembers = setSplitMemberPaid(
        subscription.splitMembers,
        member.index,
        true
      )

      await updateSubscriptionMutation({
        id: subscription._id as Id<"subscriptions">,
        splitMembers: updatedMembers,
      })

      showToast(`Marked ${member.name} as paid`, "success")
      submittingRef.current = false
      onClose()
      onSuccess?.()
    } catch {
      showToast(`Failed to mark ${member.name} as paid`, "error")
    } finally {
      submittingRef.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.7)",
        justifyContent: "flex-end",
      }}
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
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          borderTopWidth: 1,
          borderLeftWidth: 1,
          borderRightWidth: 1,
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
            paddingHorizontal: 16,
            paddingVertical: 14,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
            gap: 12,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                backgroundColor: colors.surfaceInset,
                borderWidth: 1,
                borderColor: colors.border,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <DynamicIcon
                name={subscription.icon || "receipt"}
                size={18}
                color={subscription.color || colors.text}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "600",
                  letterSpacing: -0.3,
                  color: colors.text,
                }}
              >
                Record Reimbursement
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  fontSize: 12,
                  color: colors.mutedText,
                  marginTop: 1,
                }}
              >
                {member.name} ·{" "}
                <Numeral style={{ fontSize: 12, color: colors.mutedText }}>
                  {formatCurrencyAmount(
                    member.shareAmount,
                    subscription.currency
                  )}
                </Numeral>{" "}
                for {subscription.name}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={handleClose}
            disabled={isSubmitting}
            accessibilityLabel="Close"
            hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
            style={{
              width: 30,
              height: 30,
              borderRadius: 15,
              backgroundColor: colors.surfaceInset,
              alignItems: "center",
              justifyContent: "center",
              opacity: isSubmitting ? 0.4 : 1,
            }}
          >
            <X size={15} color={colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={{ padding: 16, gap: 16 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Wallet size={13} color={colors.primary} />
              <Label>Deposit to Account</Label>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {activeAccounts.map((acc) => {
                const isSelected = effectiveAccountId === acc._id
                return (
                  <TouchableOpacity
                    key={acc._id}
                    disabled={isSubmitting}
                    onPress={() => handleSelectAccount(acc._id)}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: isSelected ? colors.primary : colors.border,
                      backgroundColor: isSelected
                        ? `${colors.primary}15`
                        : colors.surfaceInset,
                      minWidth: 116,
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 12,
                        fontWeight: "500",
                        color: isSelected ? colors.primary : colors.text,
                      }}
                    >
                      {acc.name}
                    </Text>
                    <Text
                      style={{
                        fontSize: 10,
                        color: colors.mutedText,
                        textTransform: "capitalize",
                        marginTop: 1,
                      }}
                    >
                      {acc.type}
                    </Text>
                    <Numeral
                      style={{
                        fontSize: 12,
                        fontWeight: "600",
                        color: isSelected ? colors.primary : colors.text,
                        marginTop: 3,
                      }}
                    >
                      {formatCurrencyAmount(acc.balance, acc.currency)}
                    </Numeral>
                  </TouchableOpacity>
                )
              })}

              <TouchableOpacity
                disabled={isSubmitting}
                onPress={() => handleSelectAccount("")}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: !effectiveAccountId
                    ? colors.primary
                    : colors.border,
                  backgroundColor: !effectiveAccountId
                    ? `${colors.primary}15`
                    : colors.surfaceInset,
                  justifyContent: "center",
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "500",
                    color: !effectiveAccountId ? colors.primary : colors.text,
                  }}
                >
                  None
                </Text>
                <Text
                  style={{
                    fontSize: 10,
                    color: colors.mutedText,
                    marginTop: 1,
                  }}
                >
                  No deposit
                </Text>
              </TouchableOpacity>
            </ScrollView>

            {isCrossCurrency && selectedAccount ? (
              <Surface
                inset
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                }}
              >
                <AlertCircle size={14} color={colors.warning} />
                <Text
                  style={{
                    flex: 1,
                    fontSize: 12,
                    color: colors.mutedText,
                  }}
                >
                  Will deposit ~
                  <Numeral style={{ fontSize: 12, color: colors.text, fontWeight: "600" }}>
                    {formatCurrencyAmount(
                      convertedAccountAmount,
                      selectedAccount.currency
                    )}
                  </Numeral>{" "}
                  into {selectedAccount.name}
                </Text>
              </Surface>
            ) : null}
          </View>

          <View style={{ flexDirection: "row", gap: 10 }}>
            <Input
              label={`Amount (${subscription.currency})`}
              value={amount}
              onChangeText={setAmount}
              keyboardType="numeric"
              placeholder="0.00"
              editable={!isSubmitting}
              style={Type.numeral}
              containerStyle={{ flex: 1 }}
            />
            <Input
              label="Payment Date"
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
            placeholder={`e.g. ${member.name} share`}
            editable={!isSubmitting}
          />
        </ScrollView>

        <View
          style={{
            gap: 10,
            paddingHorizontal: 16,
            paddingTop: 12,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          }}
        >
          <Button
            size="lg"
            variant="primary"
            onPress={() => void handleRecordIncome()}
            disabled={isSubmitting || !amount.trim() || !date.trim()}
            loading={isSubmitting}
          >
            Record Income & Mark Paid
          </Button>
          <Button
            size="md"
            variant="secondary"
            onPress={() => void handleMarkPaidOnly()}
            disabled={isSubmitting}
          >
            Mark Paid Only
          </Button>
        </View>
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

  const accounts = useQuery(
    api.accounts.list,
    isSignedIn && visible ? {} : "skip"
  )
  const activeAccounts = useMemo(
    () => (accounts?.filter((a) => !a.isArchived) ?? []) as AccountItem[],
    [accounts]
  )

  return (
    <Modal
      visible={visible && Boolean(member && subscription)}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!submittingRef.current) {
          onClose()
        }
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
