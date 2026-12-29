import React, { useState } from "react"
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
} from "react-native"
import { useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { X } from "lucide-react-native"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Radii, Type } from "@/constants/theme"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useThemeColor } from "@/hooks/use-theme-color"
import { useAlert, AccountEditing } from "@/hooks/use-alert"
import { accountTypeMeta, accountTypes } from "@/constants/finance"
import { currencies } from "@/constants/currencies"

interface AddAccountSheetProps {
  visible: boolean
  onClose: () => void
  editing?: AccountEditing | null
}

const SWATCHES = ["#506384", "#3e4252", "#76756f", "#4d6b57"]

export function AddAccountSheet({ visible, onClose, editing }: AddAccountSheetProps) {
  const { colors } = useThemeColor()
  const { showToast } = useAlert()
  const { primaryCurrency } = usePrimaryCurrency()

  const createMutation = useMutation(api.accounts.create)
  const updateMutation = useMutation(api.accounts.update)

  const [name, setName] = useState(editing?.name ?? "")
  const [type, setType] = useState(editing?.type ?? "checking")
  const [balance, setBalance] = useState(editing ? String(editing.balance) : "")
  const [currency, setCurrency] = useState(editing?.currency ?? primaryCurrency)
  const [last4, setLast4] = useState(editing?.last4 ?? "")
  const [selectedColor, setSelectedColor] = useState(editing?.color ?? SWATCHES[0])

  const handleSave = async () => {
    if (!name.trim()) {
      showToast("Enter an account name", "error")
      return
    }
    const parsed = parseFloat(balance || "0")
    if (isNaN(parsed)) {
      showToast("Enter a valid balance", "error")
      return
    }
    try {
      const meta = accountTypeMeta(type)
      if (editing) {
        await updateMutation({
          id: editing._id as never,
          name: name.trim(),
          type,
          balance: parsed,
          currency,
          icon: meta.icon,
          color: selectedColor,
          last4: last4 || undefined,
        })
        showToast("Account updated", "success")
      } else {
        await createMutation({
          name: name.trim(),
          type,
          balance: parsed,
          currency,
          icon: meta.icon,
          color: selectedColor,
          last4: last4 || undefined,
        })
        showToast("Account added", "success")
      }
      onClose()
    } catch {
      showToast("Failed to save account", "error")
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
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
              {editing ? "Edit account" : "Add account"}
            </Text>
            <TouchableOpacity
              onPress={onClose}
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
              <Text style={[Type.label, { color: colors.mutedText }]}>Type</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {accountTypes.map((t) => {
                  const active = type === t.value
                  return (
                    <TouchableOpacity
                      key={t.value}
                      onPress={() => setType(t.value)}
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
                        {t.label}
                      </Text>
                    </TouchableOpacity>
                  )
                })}
              </View>
            </View>

            <Input
              label="Name"
              value={name}
              onChangeText={setName}
              placeholder="BCA Checking"
            />

            <View style={{ flexDirection: "row", gap: 12 }}>
              <Input
                label="Balance"
                value={balance}
                onChangeText={setBalance}
                keyboardType="numeric"
                placeholder="0"
                style={Type.numeral}
                containerStyle={{ flex: 1 }}
              />
              <Input
                label="Last 4"
                value={last4}
                onChangeText={(v) => setLast4(v.replace(/[^0-9]/g, ""))}
                placeholder="4821"
                maxLength={4}
                keyboardType="number-pad"
                style={Type.numeral}
                containerStyle={{ flex: 1 }}
              />
            </View>

            <View style={{ gap: 8 }}>
              <Text style={[Type.label, { color: colors.mutedText }]}>Currency</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {currencies.map((c) => {
                  const active = currency === c.value
                  return (
                    <TouchableOpacity
                      key={c.value}
                      onPress={() => setCurrency(c.value)}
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
                        {c.value}
                      </Text>
                    </TouchableOpacity>
                  )
                })}
              </ScrollView>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              {SWATCHES.map((c) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setSelectedColor(c)}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: Radii.control,
                    backgroundColor: c,
                    borderWidth: selectedColor.toLowerCase() === c.toLowerCase() ? 2 : 0,
                    borderColor: colors.text,
                  }}
                />
              ))}
            </View>

            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10, paddingTop: 4 }}>
              <Button variant="ghost" onPress={onClose}>Cancel</Button>
              <Button onPress={handleSave}>{editing ? "Save" : "Save account"}</Button>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}
