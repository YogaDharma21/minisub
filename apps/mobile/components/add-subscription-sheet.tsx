import React, { useState } from "react"
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
  Modal,
} from "react-native"
import { useMutation, useQuery } from "convex/react"
import { useAuth } from "@clerk/expo"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { ArrowLeft, X, Trash2 } from "lucide-react-native"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { TemplateList } from "@/components/template-list"
import { IconPickerModal } from "@/components/icon-picker-modal"
import { Radii, Type } from "@/constants/theme"
import { SubscriptionTemplate } from "@/constants/default-templates"
import { categories, billingCycles } from "@/constants/categories"
import { currencies } from "@/constants/currencies"
import { useThemeColor } from "@/hooks/use-theme-color"
import { useAlert } from "@/hooks/use-alert"

interface AddSubscriptionSheetProps {
  visible: boolean
  onClose: () => void
}

export function AddSubscriptionSheet({ visible, onClose }: AddSubscriptionSheetProps) {
  const { colors } = useThemeColor()
  const { isSignedIn } = useAuth()
  const { showToast } = useAlert()

  const create = useMutation(api.subscriptions.create)
  const paymentMethods = useQuery(api.paymentMethods.list, isSignedIn && visible ? {} : "skip")
  const accounts = useQuery(api.accounts.list, isSignedIn && visible ? {} : "skip")

  const [step, setStep] = useState<1 | 2>(1)
  const [iconPickerOpen, setIconPickerOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  const [name, setName] = useState("")
  const [price, setPrice] = useState("")
  const [currency, setCurrency] = useState("USD")
  const [cycle, setCycle] = useState("monthly")
  const [category, setCategory] = useState("entertainment")
  const [startDate, setStartDate] = useState(new Date().toISOString().split("T")[0])
  const [endDate, setEndDate] = useState("")
  const [account, setAccount] = useState("")
  const [website, setWebsite] = useState("")
  const [selectedIcon, setSelectedIcon] = useState<string | null>(null)
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState<string>("")
  const [selectedAccountId, setSelectedAccountId] = useState<string>("")
  const [isTrial, setIsTrial] = useState(false)
  const [trialEndDate, setTrialEndDate] = useState("")
  const [cancelUrl, setCancelUrl] = useState("")
  const [isShared, setIsShared] = useState(false)
  const [totalPlanPrice, setTotalPlanPrice] = useState("")
  const [totalMembers, setTotalMembers] = useState("4")
  const [splitMembersList, setSplitMembersList] = useState<{ name: string; shareAmount: number }[]>([])

  const handleClose = () => {
    setStep(1)
    setName("")
    setPrice("")
    setCurrency("USD")
    setCycle("monthly")
    setCategory("entertainment")
    setStartDate(new Date().toISOString().split("T")[0])
    setEndDate("")
    setAccount("")
    setWebsite("")
    setSelectedIcon(null)
    setSelectedPaymentMethodId("")
    setSelectedAccountId("")
    setIsTrial(false)
    setTrialEndDate("")
    setCancelUrl("")
    setIsShared(false)
    setTotalPlanPrice("")
    setTotalMembers("4")
    setSplitMembersList([])
    onClose()
  }

  const handleTemplateSelect = (template: SubscriptionTemplate) => {
    setName(template.name)
    setPrice(template.defaultPrice.toString())
    setCurrency(template.defaultCurrency)
    setCategory(template.category)
    setSelectedIcon(template.icon)
    if (template.cancelUrl) setCancelUrl(template.cancelUrl)
    setStep(2)
  }

  const handleTotalPlanPriceChange = (val: string) => {
    setTotalPlanPrice(val)
    const total = parseFloat(val)
    const members = parseInt(totalMembers, 10) || 1
    if (!isNaN(total) && members > 0) {
      setPrice(parseFloat((total / members).toFixed(2)).toString())
    }
  }

  const handleTotalMembersChange = (val: string) => {
    setTotalMembers(val)
    const total = parseFloat(totalPlanPrice)
    const members = parseInt(val, 10) || 1
    if (!isNaN(total) && members > 0) {
      setPrice(parseFloat((total / members).toFixed(2)).toString())
    }
  }

  const addSplitMember = () => {
    const total = parseFloat(totalPlanPrice) || parseFloat(price) || 0
    const count = splitMembersList.length + 2
    setSplitMembersList([
      ...splitMembersList,
      { name: `Member ${splitMembersList.length + 1}`, shareAmount: parseFloat((total / count).toFixed(2)) },
    ])
  }

  const handleSave = async () => {
    if (!name.trim()) {
      showToast("Enter a bill name", "error")
      return
    }
    setLoading(true)
    try {
      await create({
        name: name.trim(),
        price: parseFloat(price || "0"),
        currency,
        cycle,
        category,
        icon: selectedIcon || "Receipt",
        startDate: startDate || new Date().toISOString().split("T")[0],
        nextBilling: startDate || new Date().toISOString().split("T")[0],
        endDate: endDate.trim() ? endDate.trim() : undefined,
        account: account.trim() ? account.trim() : undefined,
        website: website.trim() ? website.trim() : undefined,
        isTrial,
        trialEndDate: isTrial && trialEndDate.trim() ? trialEndDate.trim() : undefined,
        cancelUrl: cancelUrl.trim() ? cancelUrl.trim() : undefined,
        isShared,
        totalPlanPrice: isShared && totalPlanPrice.trim() ? parseFloat(totalPlanPrice.trim()) : undefined,
        totalMembers: isShared && totalMembers.trim() ? parseInt(totalMembers.trim(), 10) : undefined,
        paymentMethodId: selectedPaymentMethodId || undefined,
        accountId: selectedAccountId ? (selectedAccountId as Id<"accounts">) : undefined,
        splitMembers: isShared && splitMembersList.length > 0 ? splitMembersList : undefined,
      })
      showToast("Bill added", "success")
      handleClose()
    } catch {
      showToast("Failed to add bill", "error")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(10,10,15,0.72)", justifyContent: "flex-end" }}>
        <TouchableOpacity activeOpacity={1} onPress={handleClose} style={{ flex: 1 }} />
        <View
          style={{
            backgroundColor: colors.card,
            borderTopWidth: 1,
            borderColor: colors.border,
            borderTopLeftRadius: Radii.overlay,
            borderTopRightRadius: Radii.overlay,
            maxHeight: "92%",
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
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              {step === 2 ? (
                <TouchableOpacity onPress={() => setStep(1)} style={{ padding: 4 }}>
                  <ArrowLeft size={16} color={colors.mutedText} />
                </TouchableOpacity>
              ) : null}
              <Text style={{ fontSize: 15, fontWeight: "500", color: colors.text }}>
                {step === 1 ? "Add bill" : "Bill details"}
              </Text>
            </View>
            <TouchableOpacity
              onPress={handleClose}
              accessibilityLabel="Close dialog"
              style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", marginRight: -10 }}
            >
              <X size={16} color={colors.mutedText} />
            </TouchableOpacity>
          </View>

          {step === 1 ? (
            <View style={{ height: 460 }}>
              <TemplateList onSelect={handleTemplateSelect} onCustomCreate={() => setStep(2)} />
            </View>
          ) : (
            <ScrollView contentContainerStyle={{ padding: 18, gap: 16 }} keyboardShouldPersistTaps="handled">
              <Input label="Name" placeholder="Spotify" value={name} onChangeText={setName} />

              <View style={{ flexDirection: "row", gap: 12 }}>
                <Input
                  label="Price"
                  placeholder="9.99"
                  value={price}
                  onChangeText={setPrice}
                  keyboardType="numeric"
                  style={Type.numeral}
                  containerStyle={{ flex: 1 }}
                />
                <Input
                  label="Start date"
                  placeholder="YYYY-MM-DD"
                  value={startDate}
                  onChangeText={setStartDate}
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
                        <Text style={{ fontSize: 12, color: active ? colors.text : colors.mutedText }}>
                          {c.value}
                        </Text>
                      </TouchableOpacity>
                    )
                  })}
                </ScrollView>
              </View>

              <View style={{ gap: 8 }}>
                <Text style={[Type.label, { color: colors.mutedText }]}>Cycle</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {billingCycles.map((bc) => {
                    const active = cycle === bc.value
                    return (
                      <TouchableOpacity
                        key={bc.value}
                        onPress={() => setCycle(bc.value)}
                        style={{
                          minHeight: 36,
                          justifyContent: "center",
                          paddingHorizontal: 12,
                          borderRadius: Radii.control,
                          backgroundColor: active ? colors.surfaceHover : colors.well,
                        }}
                      >
                        <Text style={{ fontSize: 12, color: active ? colors.text : colors.mutedText }}>
                          {bc.label}
                        </Text>
                      </TouchableOpacity>
                    )
                  })}
                </ScrollView>
              </View>

              <View style={{ gap: 8 }}>
                <Text style={[Type.label, { color: colors.mutedText }]}>Category</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {categories.filter((c) => c.value !== "all").map((cat) => {
                    const active = category === cat.value
                    return (
                      <TouchableOpacity
                        key={cat.value}
                        onPress={() => setCategory(cat.value)}
                        style={{
                          minHeight: 36,
                          justifyContent: "center",
                          paddingHorizontal: 12,
                          borderRadius: Radii.control,
                          backgroundColor: active ? colors.surfaceHover : colors.well,
                        }}
                      >
                        <Text style={{ fontSize: 12, color: active ? colors.text : colors.mutedText }}>
                          {cat.label}
                        </Text>
                      </TouchableOpacity>
                    )
                  })}
                </ScrollView>
              </View>

              <Input label="Account or email" placeholder="name@example.com" value={account} onChangeText={setAccount} />
              <Input label="Cancel link" placeholder="https://service.com/account" value={cancelUrl} onChangeText={setCancelUrl} autoCapitalize="none" />

              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6 }}>
                <Text style={{ fontSize: 13, color: colors.text }}>Free trial</Text>
                <Switch value={isTrial} onValueChange={setIsTrial} />
              </View>
              {isTrial ? (
                <Input label="Trial end date" placeholder="YYYY-MM-DD" value={trialEndDate} onChangeText={setTrialEndDate} style={Type.numeral} />
              ) : null}

              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6 }}>
                <Text style={{ fontSize: 13, color: colors.text }}>Shared plan</Text>
                <Switch value={isShared} onValueChange={setIsShared} />
              </View>
              {isShared ? (
                <View style={{ gap: 12 }}>
                  <View style={{ flexDirection: "row", gap: 12 }}>
                    <Input label="Total cost" value={totalPlanPrice} onChangeText={handleTotalPlanPriceChange} keyboardType="numeric" style={Type.numeral} containerStyle={{ flex: 1 }} />
                    <Input label="Members" value={totalMembers} onChangeText={handleTotalMembersChange} keyboardType="number-pad" style={Type.numeral} containerStyle={{ flex: 1 }} />
                  </View>
                  <TouchableOpacity onPress={addSplitMember} style={{ alignSelf: "flex-start" }}>
                    <Text style={{ fontSize: 12, color: colors.signal }}>Add member</Text>
                  </TouchableOpacity>
                  {splitMembersList.map((m, idx) => (
                    <View key={idx} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Input
                        placeholder="Name"
                        value={m.name}
                        onChangeText={(v) => {
                          const next = [...splitMembersList]
                          next[idx].name = v
                          setSplitMembersList(next)
                        }}
                        containerStyle={{ flex: 2 }}
                      />
                      <Input
                        placeholder="Share"
                        value={String(m.shareAmount)}
                        onChangeText={(v) => {
                          const next = [...splitMembersList]
                          next[idx].shareAmount = parseFloat(v) || 0
                          setSplitMembersList(next)
                        }}
                        keyboardType="numeric"
                        style={Type.numeral}
                        containerStyle={{ flex: 1 }}
                      />
                      <TouchableOpacity
                        onPress={() => setSplitMembersList(splitMembersList.filter((_, i) => i !== idx))}
                        style={{ padding: 6 }}
                      >
                        <Trash2 size={14} color={colors.negative} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              ) : null}

              {accounts && accounts.length > 0 ? (
                <View style={{ gap: 8 }}>
                  <Text style={[Type.label, { color: colors.mutedText }]}>Financial account</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    <TouchableOpacity
                      onPress={() => setSelectedAccountId("")}
                      style={{ minHeight: 36, justifyContent: "center", paddingHorizontal: 12, borderRadius: Radii.control, backgroundColor: !selectedAccountId ? colors.surfaceHover : colors.well }}
                    >
                      <Text style={{ fontSize: 12, color: !selectedAccountId ? colors.text : colors.mutedText }}>None</Text>
                    </TouchableOpacity>
                    {accounts.map((acc) => {
                      const active = selectedAccountId === acc._id
                      return (
                        <TouchableOpacity
                          key={acc._id}
                          onPress={() => setSelectedAccountId(acc._id)}
                          style={{ minHeight: 36, justifyContent: "center", paddingHorizontal: 12, borderRadius: Radii.control, backgroundColor: active ? colors.surfaceHover : colors.well }}
                        >
                          <Text style={{ fontSize: 12, color: active ? colors.text : colors.mutedText }}>{acc.name}</Text>
                        </TouchableOpacity>
                      )
                    })}
                  </ScrollView>
                </View>
              ) : null}

              {paymentMethods && paymentMethods.length > 0 ? (
                <View style={{ gap: 8 }}>
                  <Text style={[Type.label, { color: colors.mutedText }]}>Card</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    <TouchableOpacity
                      onPress={() => setSelectedPaymentMethodId("")}
                      style={{ minHeight: 36, justifyContent: "center", paddingHorizontal: 12, borderRadius: Radii.control, backgroundColor: !selectedPaymentMethodId ? colors.surfaceHover : colors.well }}
                    >
                      <Text style={{ fontSize: 12, color: !selectedPaymentMethodId ? colors.text : colors.mutedText }}>None</Text>
                    </TouchableOpacity>
                    {paymentMethods.map((pm) => {
                      const active = selectedPaymentMethodId === pm._id
                      return (
                        <TouchableOpacity
                          key={pm._id}
                          onPress={() => setSelectedPaymentMethodId(pm._id)}
                          style={{ minHeight: 36, justifyContent: "center", paddingHorizontal: 12, borderRadius: Radii.control, backgroundColor: active ? colors.surfaceHover : colors.well }}
                        >
                          <Text style={{ fontSize: 12, color: active ? colors.text : colors.mutedText }}>{pm.name}</Text>
                        </TouchableOpacity>
                      )
                    })}
                  </ScrollView>
                </View>
              ) : null}

              <TouchableOpacity onPress={() => setIconPickerOpen(true)} style={{ alignSelf: "flex-start" }}>
                <Text style={{ fontSize: 12, color: colors.mutedText }}>Choose icon</Text>
              </TouchableOpacity>

              <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10, paddingTop: 4 }}>
                <Button variant="ghost" onPress={handleClose}>Cancel</Button>
                <Button onPress={handleSave} loading={loading}>Add bill</Button>
              </View>
            </ScrollView>
          )}
        </View>
      </View>

      <IconPickerModal
        visible={iconPickerOpen}
        selected={selectedIcon}
        onSelect={(icon) => setSelectedIcon(icon)}
        onClose={() => setIconPickerOpen(false)}
        defaultDomain={website}
      />
    </Modal>
  )
}
