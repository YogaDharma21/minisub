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
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useThemeColor } from "@/hooks/use-theme-color"
import { useAlert } from "@/hooks/use-alert"
import {
  expenseCategories,
  financeCategoryMeta,
  currentMonthKey,
} from "@/constants/finance"

interface AddBudgetSheetProps {
  visible: boolean
  onClose: () => void
}

export function AddBudgetSheet({ visible, onClose }: AddBudgetSheetProps) {
  const { colors } = useThemeColor()
  const { isSignedIn } = useAuth()
  const { showToast } = useAlert()
  const { primaryCurrency } = usePrimaryCurrency()

  const month = currentMonthKey()
  const budgets = useQuery(api.budgets.list, isSignedIn && visible ? { month } : "skip")
  const upsertMutation = useMutation(api.budgets.upsert)

  const [category, setCategory] = useState("food")
  const [amount, setAmount] = useState("")

  const usedCategories = new Set((budgets || []).map((b) => b.category))
  const availableCategories = expenseCategories.filter((c) => !usedCategories.has(c.value))
  const categoryOptions = availableCategories.length > 0 ? availableCategories : expenseCategories

  const handleClose = () => {
    setCategory("food")
    setAmount("")
    onClose()
  }

  const handleSave = async () => {
    const parsed = parseFloat(amount)
    if (isNaN(parsed) || parsed <= 0) {
      showToast("Enter a valid amount", "error")
      return
    }
    try {
      await upsertMutation({ category, amount: parsed, currency: primaryCurrency, month })
      const meta = financeCategoryMeta(category)
      showToast(`Budget set for ${meta.label}`, "success")
      handleClose()
    } catch {
      showToast("Failed to save budget", "error")
    }
  }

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
              Add budget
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
            <View style={{ gap: 8 }}>
              <Text style={[Type.label, { color: colors.mutedText }]}>Category</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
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
              </View>
            </View>

            <Input
              label={`Monthly cap ${primaryCurrency}`}
              value={amount}
              onChangeText={setAmount}
              keyboardType="numeric"
              placeholder="1000000"
              style={Type.numeral}
            />

            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10 }}>
              <Button variant="ghost" onPress={handleClose}>Cancel</Button>
              <Button onPress={handleSave}>Save budget</Button>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}
