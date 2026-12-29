import React, { useState } from "react"
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useRouter } from "expo-router"
import { useQuery, useMutation } from "convex/react"
import { useAuth } from "@clerk/expo"
import { api } from "@/convex/_generated/api"
import { X, Check } from "lucide-react-native"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Radii, Type } from "@/constants/theme"
import { currencies, getSymbol } from "@/constants/currencies"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useThemeColor } from "@/hooks/use-theme-color"
import { useAlert } from "@/hooks/use-alert"

export default function PreferencesModal() {
  const router = useRouter()
  const { colors } = useThemeColor()
  const { isSignedIn } = useAuth()
  const { primaryCurrency, setPrimaryCurrency } = usePrimaryCurrency()
  const { showAlert, showToast } = useAlert()

  const userSettings = useQuery(api.userSettings.get, isSignedIn ? {} : "skip")
  const updateSettings = useMutation(api.userSettings.update)

  const [localReminderDays, setLocalReminderDays] = useState<number | null>(null)
  const [currencyModalOpen, setCurrencyModalOpen] = useState(false)
  const [currencySearch, setCurrencySearch] = useState("")
  const [budgetCapDraft, setBudgetCapDraft] = useState<string | null>(null)
  const [savingBudget, setSavingBudget] = useState(false)

  const reminderDays = localReminderDays ?? userSettings?.reminderDays ?? 3
  const budgetCapInput =
    budgetCapDraft ??
    (userSettings?.monthlyBudgetCap !== undefined && userSettings.monthlyBudgetCap !== null
      ? String(userSettings.monthlyBudgetCap)
      : "")

  const handleCurrencyChange = async (curr: string) => {
    await setPrimaryCurrency(curr)
    setCurrencyModalOpen(false)
    showToast(`Currency set to ${curr}`, "success")
  }

  const handleReminderDaysChange = async (days: number) => {
    setLocalReminderDays(days)
    try {
      await updateSettings({ reminderDays: days })
      showToast(
        days === 0 ? "Alert set to same day" : `Alert set to ${days}d before`,
        "success"
      )
    } catch {
      showAlert({
        title: "Error",
        message: "Failed to update reminder timing.",
        icon: "error",
      })
    }
  }

  const handleSaveBudgetCap = async () => {
    const trimmed = budgetCapInput.trim()
    let val: number | undefined
    if (trimmed) {
      const parsed = Number(trimmed)
      if (Number.isNaN(parsed) || !Number.isFinite(parsed) || parsed <= 0) {
        showAlert({
          title: "Invalid cap",
          message: "Enter a positive number for the monthly cap.",
          icon: "error",
        })
        return
      }
      val = parsed
    }
    setSavingBudget(true)
    try {
      await updateSettings({ monthlyBudgetCap: val })
      showToast(
        val
          ? `Monthly cap set to ${getSymbol(primaryCurrency)}${val.toLocaleString()}`
          : "Monthly cap cleared",
        "success"
      )
    } catch {
      showAlert({
        title: "Error",
        message: "Failed to save monthly cap.",
        icon: "error",
      })
    } finally {
      setSavingBudget(false)
    }
  }

  const handleTestNotification = () => {
    showAlert({
      title: "Alert preview",
      message: `Renewal of ${getSymbol(primaryCurrency)}14.99 due ${
        reminderDays === 0 ? "today" : `in ${reminderDays} days`
      }.`,
      icon: "info",
    })
  }

  const filteredCurrencies = currencies.filter(
    (c) =>
      c.label.toLowerCase().includes(currencySearch.toLowerCase()) ||
      c.value.toLowerCase().includes(currencySearch.toLowerCase())
  )

  return (
    <SafeAreaView
      edges={["top", "bottom", "left", "right"]}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <View
        style={{
          height: 52,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 16,
          borderBottomWidth: 1,
          borderBottomColor: colors.borderLight,
        }}
      >
        <Text style={{ fontSize: 18, fontWeight: "500", color: colors.text }}>
          Preferences
        </Text>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => router.back()}
          style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 4 }}
        >
          <Text style={{ fontSize: 13, color: colors.mutedText }}>Done</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingVertical: 16,
          gap: 28,
          paddingBottom: 48,
        }}
      >
        <View>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setCurrencyModalOpen(true)}
            style={{
              minHeight: 54,
              paddingVertical: 12,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottomWidth: 1,
              borderBottomColor: colors.borderLight,
            }}
          >
            <Text style={{ fontSize: 14, color: colors.text }}>Currency</Text>
            <Text
              style={{
                fontSize: 13,
                color: colors.mutedText,
                fontVariant: ["tabular-nums"],
              }}
            >
              {primaryCurrency} {getSymbol(primaryCurrency)}
            </Text>
          </TouchableOpacity>

          <View
            style={{
              minHeight: 54,
              paddingVertical: 14,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              borderBottomWidth: 1,
              borderBottomColor: colors.borderLight,
            }}
          >
            <Text style={{ fontSize: 14, color: colors.text }}>Reminders</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              {[0, 1, 3, 5, 7].map((days) => {
                const isSelected = reminderDays === days
                return (
                  <TouchableOpacity
                    key={days}
                    onPress={() => handleReminderDaysChange(days)}
                    hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                    style={{
                      borderBottomWidth: 1,
                      borderBottomColor: isSelected ? colors.text : "transparent",
                      paddingBottom: 2,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: isSelected ? "500" : "400",
                        color: isSelected ? colors.text : colors.subtleText,
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      {days}d
                    </Text>
                  </TouchableOpacity>
                )
              })}
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={handleTestNotification}
            style={{
              minHeight: 50,
              paddingVertical: 12,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottomWidth: 1,
              borderBottomColor: colors.borderLight,
            }}
          >
            <Text style={{ fontSize: 14, color: colors.text }}>Preview alert</Text>
            <Text style={{ fontSize: 12, color: colors.mutedText }}>Send</Text>
          </TouchableOpacity>
        </View>

        <View style={{ gap: 12 }}>
          <Input
            label={`Monthly cap ${primaryCurrency}`}
            placeholder={`Amount in ${getSymbol(primaryCurrency)}`}
            value={budgetCapInput}
            onChangeText={setBudgetCapDraft}
            keyboardType="numeric"
            style={Type.numeral}
          />
          <Button
            onPress={handleSaveBudgetCap}
            loading={savingBudget}
            disabled={savingBudget}
            style={{ alignSelf: "flex-start" }}
          >
            Save cap
          </Button>
        </View>
      </ScrollView>

      <Modal
        visible={currencyModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCurrencyModalOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(10,10,15,0.72)",
            justifyContent: "center",
            alignItems: "center",
            padding: 20,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 360,
              maxHeight: "80%",
              backgroundColor: colors.card,
              borderRadius: Radii.overlay,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 18,
              gap: 14,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Text style={{ fontSize: 15, fontWeight: "500", color: colors.text }}>
                Primary currency
              </Text>
              <TouchableOpacity
                onPress={() => setCurrencyModalOpen(false)}
                accessibilityLabel="Close dialog"
              >
                <X size={16} color={colors.mutedText} />
              </TouchableOpacity>
            </View>

            <TextInput
              placeholder="Search currencies"
              placeholderTextColor={colors.subtleText}
              value={currencySearch}
              onChangeText={setCurrencySearch}
              style={{
                minHeight: 44,
                backgroundColor: colors.well,
                borderRadius: Radii.control,
                paddingHorizontal: 12,
                fontSize: 13,
                color: colors.text,
              }}
            />

            <ScrollView style={{ maxHeight: 300 }}>
              {filteredCurrencies.map((c) => {
                const isSelected = primaryCurrency === c.value
                return (
                  <TouchableOpacity
                    key={c.value}
                    onPress={() => handleCurrencyChange(c.value)}
                    style={{
                      minHeight: 44,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      paddingHorizontal: 8,
                      borderBottomWidth: 1,
                      borderBottomColor: colors.borderLight,
                    }}
                  >
                    <Text style={{ fontSize: 13, color: colors.text }}>
                      {c.value}, {getSymbol(c.value)}
                    </Text>
                    {isSelected ? <Check size={15} color={colors.signal} /> : null}
                  </TouchableOpacity>
                )
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  )
}
