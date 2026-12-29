import React, { useState, useMemo } from "react"
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useRouter } from "expo-router"
import { useQuery, useMutation } from "convex/react"
import { useAuth } from "@clerk/expo"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Numeral } from "@/components/ui/surface"
import { Radii, Type } from "@/constants/theme"
import { convertAndFormat, convertCurrency } from "@/lib/currency"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useThemeColor } from "@/hooks/use-theme-color"
import { useAlert } from "@/hooks/use-alert"

const CARD_TYPES = [
  { value: "visa", label: "Visa" },
  { value: "mastercard", label: "Mastercard" },
  { value: "amex", label: "Amex" },
  { value: "paypal", label: "PayPal" },
  { value: "applepay", label: "Apple Pay" },
  { value: "bank", label: "Bank" },
  { value: "other", label: "Other" },
]

const COLOR_OPTIONS = [
  { hex: "#506384", label: "Steel blue" },
  { hex: "#3e4252", label: "Slate" },
  { hex: "#76756f", label: "Stone" },
  { hex: "#4d6b57", label: "Sage" },
]

export default function CardsModal() {
  const router = useRouter()
  const { colors } = useThemeColor()
  const { isSignedIn } = useAuth()
  const { primaryCurrency, rates } = usePrimaryCurrency()
  const { showAlert, showToast } = useAlert()

  const paymentMethods = useQuery(
    api.paymentMethods.list,
    isSignedIn ? {} : "skip"
  )
  const subscriptions = useQuery(
    api.subscriptions.list,
    isSignedIn ? {} : "skip"
  )

  const createMutation = useMutation(api.paymentMethods.create)
  const removeMutation = useMutation(api.paymentMethods.remove)

  const [name, setName] = useState("")
  const [type, setType] = useState("visa")
  const [last4, setLast4] = useState("")
  const [color, setColor] = useState(COLOR_OPTIONS[0].hex)
  const [expiryMonth, setExpiryMonth] = useState("")
  const [expiryYear, setExpiryYear] = useState("")
  const [loading, setLoading] = useState(false)

  const cardSpendStats = useMemo(() => {
    const map: Record<string, { totalMonthly: number; subCount: number }> = {}
    if (!subscriptions) return map

    subscriptions.forEach((sub) => {
      if (!sub.paymentMethodId || sub.isActive === false) return
      const cycle = (sub.cycle || "monthly").toLowerCase()
      let nativeMonthly = sub.price
      if (cycle === "quarterly") nativeMonthly = sub.price / 3
      else if (cycle === "semi-annual") nativeMonthly = sub.price / 6
      else if (cycle === "yearly") nativeMonthly = sub.price / 12
      else if (cycle === "weekly") nativeMonthly = sub.price * 4.33
      else if (cycle === "daily") nativeMonthly = sub.price * 30
      else if (cycle === "none") nativeMonthly = 0

      const converted = convertCurrency(nativeMonthly, sub.currency, primaryCurrency, rates)
      if (!map[sub.paymentMethodId]) {
        map[sub.paymentMethodId] = { totalMonthly: 0, subCount: 0 }
      }
      map[sub.paymentMethodId].totalMonthly += converted
      map[sub.paymentMethodId].subCount += 1
    })

    return map
  }, [subscriptions, primaryCurrency, rates])

  const checkExpiryStatus = (month?: number, year?: number) => {
    if (!month || !year) return null
    const now = new Date()
    const currentYear = now.getFullYear()
    const currentMonth = now.getMonth() + 1

    if (year < currentYear || (year === currentYear && month < currentMonth)) {
      return "Expired"
    }

    const monthsUntil = (year - currentYear) * 12 + (month - currentMonth)
    if (monthsUntil <= 2) return "Expiring soon"
    return null
  }

  const handleCreate = async () => {
    if (!name.trim()) {
      showToast("Enter a card name", "error")
      return
    }

    setLoading(true)
    try {
      await createMutation({
        name: name.trim(),
        type,
        last4: last4.trim() ? last4.trim().slice(-4) : undefined,
        color,
        expiryMonth: expiryMonth ? parseInt(expiryMonth, 10) : undefined,
        expiryYear: expiryYear ? parseInt(expiryYear, 10) : undefined,
      })
      setName("")
      setLast4("")
      setExpiryMonth("")
      setExpiryYear("")
      showToast("Card added", "success")
    } catch {
      showToast("Failed to add card", "error")
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = (id: string, cardName: string) => {
    showAlert({
      title: "Remove card",
      message: `Remove ${cardName}?`,
      icon: "warning",
      buttons: [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              await removeMutation({ id: id as Id<"paymentMethods"> })
              showToast("Card removed", "info")
            } catch {
              showToast("Failed to remove card", "error")
            }
          },
        },
      ],
    })
  }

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
          Card vault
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
          {paymentMethods === undefined ? (
            <Text style={{ fontSize: 13, color: colors.mutedText, paddingVertical: 12 }}>
              Loading cards
            </Text>
          ) : paymentMethods.length === 0 ? (
            <Text style={{ fontSize: 13, color: colors.mutedText, paddingVertical: 12 }}>
              No cards saved
            </Text>
          ) : (
            paymentMethods.map((card) => {
              const stats = cardSpendStats[card._id] || { totalMonthly: 0, subCount: 0 }
              const expiryStatus = checkExpiryStatus(card.expiryMonth, card.expiryYear)
              const metaParts = [
                card.type,
                card.last4 || "",
                card.expiryMonth && card.expiryYear
                  ? `exp ${card.expiryMonth}/${card.expiryYear}`
                  : "",
              ].filter(Boolean)

              return (
                <View
                  key={card._id}
                  style={{
                    minHeight: 58,
                    paddingVertical: 12,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.borderLight,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}>
                    <View
                      style={{
                        width: 8,
                        height: 26,
                        borderRadius: Radii.cell,
                        backgroundColor: card.color || colors.pigment,
                      }}
                    />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text numberOfLines={1} style={{ fontSize: 14, color: colors.text }}>
                        {card.name}
                      </Text>
                      <Text
                        style={{
                          fontSize: 12,
                          color: expiryStatus ? colors.warning : colors.subtleText,
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {metaParts.join(", ")}
                        {expiryStatus ? `, ${expiryStatus}` : ""}
                      </Text>
                    </View>
                  </View>

                  <View style={{ alignItems: "flex-end", gap: 4 }}>
                    <Numeral style={{ fontSize: 12, color: colors.mutedText }}>
                      {convertAndFormat(stats.totalMonthly, primaryCurrency, primaryCurrency, rates)}
                    </Numeral>
                    <TouchableOpacity
                      onPress={() => handleDelete(card._id, card.name)}
                      hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                    >
                      <Text style={{ fontSize: 12, color: colors.negative }}>
                        Remove
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )
            })
          )}
        </View>

        <View style={{ gap: 14 }}>
          <Text style={{ fontSize: 12, fontWeight: "500", color: colors.mutedText }}>
            Add card
          </Text>

          <Input
            label="Label"
            placeholder="BCA Everyday Visa"
            value={name}
            onChangeText={setName}
          />

          <View style={{ gap: 6 }}>
            <Text style={[Type.label, { color: colors.mutedText }]}>Type</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {CARD_TYPES.map((t) => {
                const selected = type === t.value
                return (
                  <TouchableOpacity
                    key={t.value}
                    onPress={() => setType(t.value)}
                    style={{
                      minHeight: 36,
                      justifyContent: "center",
                      paddingHorizontal: 12,
                      borderRadius: Radii.control,
                      backgroundColor: selected ? colors.surfaceHover : colors.well,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: selected ? "500" : "400",
                        color: selected ? colors.text : colors.mutedText,
                      }}
                    >
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                )
              })}
            </ScrollView>
          </View>

          <View style={{ flexDirection: "row", gap: 12 }}>
            <Input
              label="Last 4"
              placeholder="4821"
              value={last4}
              onChangeText={setLast4}
              maxLength={4}
              keyboardType="number-pad"
              style={Type.numeral}
              containerStyle={{ flex: 1 }}
            />
            <Input
              label="Month"
              placeholder="11"
              value={expiryMonth}
              onChangeText={setExpiryMonth}
              maxLength={2}
              keyboardType="number-pad"
              style={Type.numeral}
              containerStyle={{ flex: 1 }}
            />
            <Input
              label="Year"
              placeholder="2028"
              value={expiryYear}
              onChangeText={setExpiryYear}
              maxLength={4}
              keyboardType="number-pad"
              style={Type.numeral}
              containerStyle={{ flex: 1 }}
            />
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            {COLOR_OPTIONS.map((sw) => {
              const selected = color === sw.hex
              return (
                <TouchableOpacity
                  key={sw.hex}
                  onPress={() => setColor(sw.hex)}
                  accessibilityLabel={sw.label}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: Radii.control,
                    backgroundColor: sw.hex,
                    borderWidth: selected ? 2 : 0,
                    borderColor: colors.text,
                  }}
                />
              )
            })}
          </View>

          <Button
            onPress={handleCreate}
            loading={loading}
            style={{ alignSelf: "flex-start" }}
          >
            Add card
          </Button>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}
