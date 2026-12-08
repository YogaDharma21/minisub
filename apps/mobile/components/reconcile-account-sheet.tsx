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
import { ArrowDownRight, ArrowUpRight, CheckCircle2, X } from "lucide-react-native"
import { DynamicIcon } from "@/components/dynamic-icon"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label, Numeral, Surface } from "@/components/ui/surface"
import { Type } from "@/constants/theme"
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

interface ReconcileAccountFormProps {
  account: ReconciliationAccountRef
  onClose: () => void
  submittingRef: React.MutableRefObject<boolean>
}

function ReconcileAccountForm({
  account,
  onClose,
  submittingRef,
}: ReconcileAccountFormProps) {
  const { colors } = useThemeColor()
  const { showToast } = useAlert()
  const createTransaction = useMutation(api.transactions.create)

  const [actualBalance, setActualBalance] = useState("")
  const [note, setNote] = useState("Reconciliation adjustment")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const result = computeReconciliation(account.balance, actualBalance)
  const { isValid, delta, hasDiscrepancy, direction, absAmount } = result

  const handleClose = () => {
    if (isSubmitting) return
    onClose()
  }

  const handleSubmit = async () => {
    if (!isValid || !hasDiscrepancy || isSubmitting) return

    submittingRef.current = true
    setIsSubmitting(true)
    try {
      const payload = buildReconciliationPayload(
        account,
        delta,
        note,
        todayKey()
      )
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
      style={{
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.7)",
        justifyContent: "flex-end",
      }}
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
                name={account.icon || "Wallet"}
                size={18}
                color={account.color || colors.text}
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
                Reconcile Account
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  fontSize: 12,
                  color: colors.mutedText,
                  marginTop: 1,
                }}
              >
                {account.name} - {account.currency}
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
          <Surface
            inset
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: 14,
              paddingVertical: 12,
              gap: 12,
            }}
          >
            <View style={{ gap: 2, flex: 1 }}>
              <Label>Recorded Balance</Label>
              <Text style={{ fontSize: 12, color: colors.mutedText }}>
                {account.name} - {account.currency}
              </Text>
            </View>
            <Numeral
              style={{
                fontSize: 16,
                fontWeight: "600",
                color: colors.text,
              }}
            >
              {formatCurrencyAmount(account.balance, account.currency)}
            </Numeral>
          </Surface>

          <Input
            label="Actual Statement Balance"
            keyboardType="numbers-and-punctuation"
            placeholder={String(account.balance)}
            value={actualBalance}
            onChangeText={setActualBalance}
            editable={!isSubmitting}
            style={Type.numeral}
            autoFocus
          />

          {!hasDiscrepancy ? (
            <Surface
              inset
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                paddingHorizontal: 14,
                paddingVertical: 12,
              }}
            >
              <CheckCircle2 size={16} color={colors.positive} />
              <Text
                style={{
                  flex: 1,
                  fontSize: 12,
                  lineHeight: 17,
                  color: colors.mutedText,
                }}
              >
                {isValid && delta === 0
                  ? "Balance matches recorded balance. Zero discrepancy."
                  : "Zero discrepancy. Enter statement balance."}
              </Text>
            </Surface>
          ) : (
            <View style={{ gap: 16 }}>
              <Surface
                inset
                style={{
                  padding: 14,
                  gap: 10,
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
                  <Text style={{ fontSize: 12, color: colors.mutedText }}>
                    Direction
                  </Text>
                  <Badge variant={direction === "income" ? "emerald" : "destructive"}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                      {direction === "income" ? (
                        <ArrowUpRight size={12} color={colors.emerald} />
                      ) : (
                        <ArrowDownRight size={12} color={colors.destructive} />
                      )}
                      <Text
                        style={{
                          fontSize: 10,
                          fontWeight: "600",
                          textTransform: "uppercase",
                          letterSpacing: 0.8,
                          color:
                            direction === "income"
                              ? colors.emerald
                              : colors.destructive,
                        }}
                      >
                        {direction}
                      </Text>
                    </View>
                  </Badge>
                </View>

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <Text style={{ fontSize: 12, color: colors.mutedText }}>
                    Adjustment Amount
                  </Text>
                  <Numeral
                    style={{
                      fontSize: 14,
                      fontWeight: "600",
                      color:
                        direction === "income" ? colors.positive : colors.negative,
                    }}
                  >
                    {direction === "income" ? "+" : "-"}
                    {formatCurrencyAmount(absAmount, account.currency)}
                  </Numeral>
                </View>
              </Surface>

              <Input
                label="Adjustment Note"
                placeholder="Reconciliation adjustment"
                value={note}
                onChangeText={setNote}
                editable={!isSubmitting}
              />
            </View>
          )}
        </ScrollView>

        <View
          style={{
            flexDirection: "row",
            gap: 10,
            paddingHorizontal: 16,
            paddingTop: 12,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          }}
        >
          <Button
            variant="outline"
            onPress={handleClose}
            disabled={isSubmitting}
            style={{ flex: 1 }}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            onPress={() => void handleSubmit()}
            disabled={!isValid || !hasDiscrepancy || isSubmitting}
            loading={isSubmitting}
            style={{ flex: 1 }}
          >
            Reconcile Account
          </Button>
        </View>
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

  if (!account) {
    return null
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!submittingRef.current) {
          onClose()
        }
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
