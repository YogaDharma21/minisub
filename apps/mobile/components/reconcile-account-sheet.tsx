import React, { useRef, useState } from "react"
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
import { useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { X } from "lucide-react-native"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Numeral } from "@/components/ui/surface"
import { Radii, Type } from "@/constants/theme"
import { todayKey } from "@/constants/finance"
import { useAlert } from "@/hooks/use-alert"
import { useThemeColor } from "@/hooks/use-theme-color"
import { formatCurrencyAmount } from "@/lib/currency"
import {
  buildReconciliationPayload,
  computeReconciliation,
  type ReconciliationAccountRef,
} from "@/lib/reconcile"

export interface ReconcileAccountSheetProps {
  visible: boolean
  onClose: () => void
  account: ReconciliationAccountRef | null
}

function ReconcileAccountForm({
  account,
  onClose,
  submittingRef,
}: {
  account: ReconciliationAccountRef
  onClose: () => void
  submittingRef: React.MutableRefObject<boolean>
}) {
  const { colors } = useThemeColor()
  const { showToast } = useAlert()
  const createTransaction = useMutation(api.transactions.create)

  const [actualBalance, setActualBalance] = useState("")
  const [note, setNote] = useState("Reconciliation adjustment")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const { isValid, delta, hasDiscrepancy, direction, absAmount } =
    computeReconciliation(account.balance, actualBalance)

  const handleClose = () => {
    if (!isSubmitting) onClose()
  }

  const handleSubmit = async () => {
    if (!isValid || !hasDiscrepancy || isSubmitting) return

    submittingRef.current = true
    setIsSubmitting(true)
    try {
      const payload = buildReconciliationPayload(account, delta, note, todayKey())
      await createTransaction({
        ...payload,
        accountId: payload.accountId as Id<"accounts">,
      })
      showToast("Account reconciled", "success")
      submittingRef.current = false
      onClose()
    } catch {
      showToast("Failed to reconcile account", "error")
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
        accessibilityLabel="Close reconcile sheet backdrop"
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
            Reconcile {account.name}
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
          <View
            style={{
              minHeight: 44,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottomWidth: 1,
              borderBottomColor: colors.borderLight,
            }}
          >
            <Text style={{ fontSize: 13, color: colors.mutedText }}>Current</Text>
            <Numeral style={{ fontSize: 13 }}>
              {formatCurrencyAmount(account.balance, account.currency)}
            </Numeral>
          </View>

          <Input
            label={`Verified balance ${account.currency}`}
            keyboardType="numbers-and-punctuation"
            placeholder={String(account.balance)}
            value={actualBalance}
            onChangeText={setActualBalance}
            editable={!isSubmitting}
            style={Type.numeral}
            autoFocus
          />

          <View
            style={{
              minHeight: 44,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottomWidth: 1,
              borderBottomColor: colors.borderLight,
            }}
          >
            <Text style={{ fontSize: 13, color: colors.mutedText }}>Delta</Text>
            <Numeral
              style={{
                fontSize: 13,
                color: !hasDiscrepancy
                  ? colors.mutedText
                  : direction === "income"
                  ? colors.positive
                  : colors.negative,
              }}
            >
              {!hasDiscrepancy
                ? formatCurrencyAmount(0, account.currency)
                : `${direction === "income" ? "+" : "-"}${formatCurrencyAmount(absAmount, account.currency)}`}
            </Numeral>
          </View>

          {hasDiscrepancy ? (
            <Input
              label="Note"
              value={note}
              onChangeText={setNote}
              editable={!isSubmitting}
            />
          ) : null}

          <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10 }}>
            <Button variant="ghost" onPress={handleClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              onPress={() => void handleSubmit()}
              disabled={!isValid || !hasDiscrepancy || isSubmitting}
              loading={isSubmitting}
            >
              Apply
            </Button>
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  )
}

export function ReconcileAccountSheet({
  visible,
  onClose,
  account,
}: ReconcileAccountSheetProps) {
  const submittingRef = useRef(false)
  if (!account) return null

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!submittingRef.current) onClose()
      }}
    >
      {visible && account ? (
        <ReconcileAccountForm
          key={`${account._id}-${visible}`}
          account={account}
          onClose={onClose}
          submittingRef={submittingRef}
        />
      ) : null}
    </Modal>
  )
}
