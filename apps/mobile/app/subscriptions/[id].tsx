import React, { useState, useMemo } from "react"
import {
  Modal,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Linking,
  Share,
  TextInput,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useLocalSearchParams, useRouter } from "expo-router"
import { useQuery, useMutation } from "convex/react"
import { useAuth } from "@clerk/expo"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import * as DocumentPicker from "expo-document-picker"
import {
  ArrowLeft,
  Pencil,
  Play,
  Pause,
  Copy,
  Trash2,
  ExternalLink,
  Users,
  Check,
  Sparkles,
  Paperclip,
  Upload,
  DollarSign,
  FileText,
  MessageSquare,
  X,
  History,
  TrendingUp,
  Compass,
} from "lucide-react-native"
import { DynamicIcon } from "@/components/dynamic-icon"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { IconPickerModal } from "@/components/icon-picker-modal"
import { convertAndFormat, formatCycleLabel } from "@/lib/currency"
import { getSymbol, currencies } from "@/constants/currencies"
import { format, differenceInDays } from "date-fns"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useThemeColor } from "@/hooks/use-theme-color"
import { useAlert } from "@/hooks/use-alert"
import { SubscriptionDetailSkeleton } from "@/components/subscription-detail-skeleton"
import { RecordPaymentSheet } from "@/components/record-payment-sheet"
import {
  RecordReimbursementSheet,
  type ReimbursementMember,
} from "@/components/record-reimbursement-sheet"
import { setSplitMemberPaid } from "@/lib/reimbursement"
import { calculatePriceHike } from "@/lib/price-hike"
import { CancellationGuideModal } from "@/components/cancellation-guide-modal"

export default function SubscriptionDetailPage() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { colors } = useThemeColor()
  const { isSignedIn } = useAuth()
  const { primaryCurrency, rates } = usePrimaryCurrency()
  const { showAlert, showToast } = useAlert()

  const [editing, setEditing] = useState(false)
  const [iconPickerOpen, setIconPickerOpen] = useState(false)
  const [recordPaymentSheetVisible, setRecordPaymentSheetVisible] = useState(false)
  const [reimbursementMember, setReimbursementMember] =
    useState<ReimbursementMember | null>(null)
  const [uploadingReceipt, setUploadingReceipt] = useState(false)
  const [cancelUrlModalOpen, setCancelUrlModalOpen] = useState(false)
  const [tempCancelUrl, setTempCancelUrl] = useState("")
  const [savingCancelUrl, setSavingCancelUrl] = useState(false)
  const [cancellationGuideOpen, setCancellationGuideOpen] = useState(false)

  const sub = useQuery(
    api.subscriptions.get,
    id ? { id: id as Id<"subscriptions"> } : "skip"
  )
  const subPayments = useQuery(
    api.payments.listBySubscription,
    isSignedIn && id ? { subscriptionId: id as Id<"subscriptions"> } : "skip"
  )
  const paymentMethods = useQuery(
    api.paymentMethods.list,
    isSignedIn ? {} : "skip"
  )
  const accounts = useQuery(
    api.accounts.list,
    isSignedIn ? {} : "skip"
  )
  const linkedAccount = useMemo(() => accounts?.find((a) => a._id === sub?.accountId), [accounts, sub?.accountId])

  const updateMutation = useMutation(api.subscriptions.update)
  const suspendMutation = useMutation(api.subscriptions.suspend)
  const cloneMutation = useMutation(api.subscriptions.clone)
  const removeMutation = useMutation(api.subscriptions.remove)
  const updatePaymentMutation = useMutation(api.payments.update)
  const removePaymentMutation = useMutation(api.payments.remove)
  const generateUploadUrl = useMutation(api.subscriptions.generateUploadUrl)

  // Payment History Edit/Delete State
  const [editingPayment, setEditingPayment] = useState<{
    _id: string
    name: string
    amount: number
    currency: string
    date: string
  } | null>(null)
  const [editPaymentAmount, setEditPaymentAmount] = useState("")
  const [editPaymentCurrency, setEditPaymentCurrency] = useState("USD")
  const [editPaymentDate, setEditPaymentDate] = useState("")
  const [isUpdatingPayment, setIsUpdatingPayment] = useState(false)

  const handleOpenEditPayment = (p: {
    _id: string
    name: string
    amount: number
    currency: string
    date: string
  }) => {
    setEditingPayment(p)
    setEditPaymentAmount(p.amount.toString())
    setEditPaymentCurrency(p.currency)
    setEditPaymentDate(p.date)
  }

  const handleSaveEditPayment = async () => {
    if (!editingPayment) return
    const parsedAmount = parseFloat(editPaymentAmount)
    if (isNaN(parsedAmount) || parsedAmount < 0) {
      showToast("Please enter a valid amount", "error")
      return
    }
    if (!editPaymentDate) {
      showToast("Please enter a valid date (YYYY-MM-DD)", "error")
      return
    }
    setIsUpdatingPayment(true)
    try {
      await updatePaymentMutation({
        id: editingPayment._id as Id<"payments">,
        amount: parsedAmount,
        currency: editPaymentCurrency,
        date: editPaymentDate,
      })
      showToast("Payment record updated", "success")
      setEditingPayment(null)
    } catch {
      showToast("Failed to update payment record", "error")
    } finally {
      setIsUpdatingPayment(false)
    }
  }

  const handleDeletePayment = (p: {
    _id: string
    name: string
    amount: number
    currency: string
    date: string
  }) => {
    showAlert({
      title: "Delete Payment Record",
      message: `Are you sure you want to delete this payment record of ${p.amount} ${p.currency} on ${p.date}?`,
      icon: "warning",
      buttons: [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await removePaymentMutation({ id: p._id as Id<"payments"> })
              showToast("Payment record deleted", "info")
            } catch {
              showToast("Failed to delete payment record", "error")
            }
          },
        },
      ],
    })
  }

  // Edit form state
  const [editName, setEditName] = useState("")
  const [editPrice, setEditPrice] = useState("")
  const [editCurrency, setEditCurrency] = useState("USD")
  const [editCycle, setEditCycle] = useState("monthly")
  const [editCategory, setEditCategory] = useState("entertainment")
  const [editIcon, setEditIcon] = useState<string | null>(null)
  const [editEndDate, setEditEndDate] = useState("")
  const [editAccount, setEditAccount] = useState("")
  const [editWebsite, setEditWebsite] = useState("")
  const [editIsTrial, setEditIsTrial] = useState(false)
  const [editTrialEndDate, setEditTrialEndDate] = useState("")
  const [editCancelUrl, setEditCancelUrl] = useState("")
  const [editIsShared, setEditIsShared] = useState(false)
  const [editTotalPlanPrice, setEditTotalPlanPrice] = useState("")
  const [editTotalMembers, setEditTotalMembers] = useState("4")
  const [editPaymentMethodId, setEditPaymentMethodId] = useState("")
  const [editAccountId, setEditAccountId] = useState("")
  const [editSplitMembers, setEditSplitMembers] = useState<
    { name: string; shareAmount: number; isPaid?: boolean }[]
  >([])


  const startEditing = () => {
    if (!sub) return
    setEditName(sub.name)
    setEditPrice(sub.price.toString())
    setEditCurrency(sub.currency)
    setEditCycle(sub.cycle)
    setEditCategory(sub.category)
    setEditIcon(sub.icon)
    setEditEndDate(sub.endDate || "")
    setEditAccount(sub.account || "")
    setEditWebsite(sub.website || "")
    setEditIsTrial(!!sub.isTrial)
    setEditTrialEndDate(sub.trialEndDate || "")
    setEditCancelUrl(sub.cancelUrl || "")
    setEditIsShared(!!sub.isShared)
    setEditTotalPlanPrice(sub.totalPlanPrice?.toString() || "")
    setEditTotalMembers(sub.totalMembers?.toString() || "4")
    setEditPaymentMethodId(sub.paymentMethodId || "")
    setEditAccountId(sub.accountId || "")
    setEditSplitMembers(sub.splitMembers ? [...sub.splitMembers] : [])
    setEditing(true)
  }

  const saveEdit = async () => {
    if (!sub || !id) return
    try {
      await updateMutation({
        id: id as Id<"subscriptions">,
        name: editName,
        price: parseFloat(editPrice || "0"),
        currency: editCurrency,
        cycle: editCycle,
        category: editCategory,
        icon: editIcon || sub.icon,
        endDate: editEndDate,
        account: editAccount,
        website: editWebsite,
        isTrial: editIsTrial,
        trialEndDate: editTrialEndDate,
        cancelUrl: editCancelUrl,
        isShared: editIsShared,
        totalPlanPrice: editTotalPlanPrice ? parseFloat(editTotalPlanPrice) : undefined,
        totalMembers: editTotalMembers ? parseInt(editTotalMembers) : undefined,
        paymentMethodId: editPaymentMethodId || undefined,
        accountId: editAccountId ? (editAccountId as Id<"accounts">) : null,
        splitMembers: editIsShared && editSplitMembers.length > 0 ? editSplitMembers : undefined,
      })
      setEditing(false)
      showToast("Subscription updated successfully", "success")
    } catch {
      showToast("Failed to update subscription", "error")
    }
  }

  const handleToggleActive = async () => {
    if (!id || !sub) return
    try {
      await suspendMutation({ id: id as Id<"subscriptions"> })
      showToast(sub.isActive ? "Subscription suspended" : "Subscription resumed", "info")
    } catch {
      showToast("Failed to change subscription state", "error")
    }
  }

  const handleClone = async () => {
    if (!id) return
    try {
      const newId = await cloneMutation({ id: id as Id<"subscriptions"> })
      showToast("Subscription cloned", "success")
      router.push(`/subscriptions/${newId}` as never)
    } catch {
      showToast("Failed to clone subscription", "error")
    }
  }

  const handleDelete = () => {
    showAlert({
      title: "Delete Subscription",
      message: `Are you sure you want to permanently remove ${sub?.name}?`,
      icon: "warning",
      buttons: [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            if (!id) return
            try {
              await removeMutation({ id: id as Id<"subscriptions"> })
              showToast("Subscription deleted", "info")
              router.replace("/(tabs)" as never)
            } catch {
              showToast("Failed to delete subscription", "error")
            }
          },
        },
      ],
    })
  }

  const handleRecordPayment = () => {
    if (!sub || !id) return
    setRecordPaymentSheetVisible(true)
  }

  const handlePickReceipt = async () => {
    if (!id) return
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["image/*", "application/pdf"],
        copyToCacheDirectory: true,
      })

      if (result.canceled || !result.assets || result.assets.length === 0) return

      const asset = result.assets[0]
      setUploadingReceipt(true)

      const postUrl = await generateUploadUrl()
      const response = await fetch(asset.uri)
      const blob = await response.blob()

      const uploadRes = await fetch(postUrl, {
        method: "POST",
        headers: { "Content-Type": asset.mimeType || "application/octet-stream" },
        body: blob,
      })
      const { storageId } = await uploadRes.json()

      await updateMutation({
        id: id as Id<"subscriptions">,
        receiptStorageId: storageId,
        receiptFileName: asset.name,
      })
      showToast("Receipt invoice uploaded successfully", "success")
    } catch (e) {
      console.error("Receipt upload error:", e)
      showToast("Failed to attach receipt", "error")
    } finally {
      setUploadingReceipt(false)
    }
  }

  const handleRemoveReceipt = async () => {
    if (!id) return
    try {
      await updateMutation({
        id: id as Id<"subscriptions">,
        receiptStorageId: undefined,
        receiptFileName: "",
      })
      showToast("Receipt invoice removed", "info")
    } catch {
      showToast("Failed to remove receipt", "error")
    }
  }

  const handleUpdateCancelUrl = async (subId: string, url: string) => {
    try {
      await updateMutation({
        id: subId as Id<"subscriptions">,
        cancelUrl: url.trim() || undefined,
      })
      showToast("Cancellation page URL updated", "success")
    } catch {
      showToast("Failed to update cancellation URL", "error")
    }
  }

  const handleOpenCancelUrlModal = () => {
    setTempCancelUrl(sub?.cancelUrl || "")
    setCancelUrlModalOpen(true)
  }

  const handleSaveCancelUrlModal = async () => {
    if (!sub || !id) return
    setSavingCancelUrl(true)
    try {
      await handleUpdateCancelUrl(id, tempCancelUrl)
      setCancelUrlModalOpen(false)
    } finally {
      setSavingCancelUrl(false)
    }
  }

  const handleToggleMemberPaid = async (memberIndex: number) => {
    if (!sub || !id || !sub.splitMembers) return
    const member = sub.splitMembers[memberIndex]
    if (!member) return

    if (member.isPaid) {
      const updated = setSplitMemberPaid(sub.splitMembers, memberIndex, false)
      try {
        await updateMutation({
          id: id as Id<"subscriptions">,
          splitMembers: updated,
        })
        showToast(`Marked ${member.name} as unpaid`, "info")
      } catch {
        showToast("Failed to update member status", "error")
      }
      return
    }

    setReimbursementMember({
      index: memberIndex,
      name: member.name,
      shareAmount: member.shareAmount,
    })
  }

  const handleShareSplitReminder = async (member: { name: string; shareAmount: number }) => {
    if (!sub) return
    const symbol = getSymbol(sub.currency)
    const text = `Hey ${member.name}! Friendly reminder for your share of our ${sub.name} subscription (${symbol}${member.shareAmount} ${formatCycleLabel(sub.cycle)}). Thanks!`
    try {
      await Share.share({ message: text })
    } catch (e) {
      console.error(e)
    }
  }

  if (sub === undefined) {
    return <SubscriptionDetailSkeleton />
  }

  if (sub === null) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, justifyContent: "center", alignItems: "center", padding: 20 }}>
        <Text style={{ fontSize: 16, fontWeight: "500", color: colors.text }}>Subscription not found</Text>
        <Button onPress={() => router.back()} style={{ marginTop: 12 }}>Go Back</Button>
      </SafeAreaView>
    )
  }

  const isTrial = !!sub.isTrial
  const isShared = !!sub.isShared
  const matchedPaymentMethod = paymentMethods?.find((pm) => pm._id === sub.paymentMethodId)
  const { hasPriceHike, priceHikeDiff } = calculatePriceHike(sub)

  // Trial Days Left
  let trialDaysLeft: number | null = null
  if (sub.isTrial && sub.trialEndDate) {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tEnd = new Date(sub.trialEndDate)
    tEnd.setHours(0, 0, 0, 0)
    trialDaysLeft = Math.max(0, differenceInDays(tEnd, today))
  }

  // Yearly Total Calculation
  const nativeYearlyCost =
    sub.cycle === "monthly"
      ? sub.price * 12
      : sub.cycle === "yearly"
      ? sub.price
      : sub.cycle === "weekly"
      ? sub.price * 52
      : sub.cycle === "quarterly"
      ? sub.price * 4
      : sub.cycle === "none"
      ? 0
      : sub.price * 365

  return (
    <SafeAreaView edges={["top", "bottom", "left", "right"]} style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header Bar */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 16,
          paddingVertical: 12,
        }}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={{
            width: 34,
            height: 34,
            borderRadius: 999,
            backgroundColor: colors.surfaceInset,
            borderWidth: 1,
            borderColor: colors.border,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ArrowLeft size={17} color={colors.text} />
        </TouchableOpacity>

        <Text style={{ fontSize: 14, fontWeight: "500", color: colors.mutedText }}>
          Subscription
        </Text>

        <TouchableOpacity
          onPress={editing ? () => setEditing(false) : startEditing}
          style={{
            width: 34,
            height: 34,
            borderRadius: 999,
            backgroundColor: colors.surfaceInset,
            borderWidth: 1,
            borderColor: colors.border,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Pencil size={15} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, gap: 14 }}>
        {/* Active Free Trial Banner */}
        {isTrial && (
          <View
            style={{
              backgroundColor: colors.emeraldBackground,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 16,
              padding: 14,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
              <Sparkles size={18} color={colors.emerald} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: "500", color: colors.emerald }}>
                  Active free trial
                </Text>
                <Text style={{ fontSize: 11, color: colors.emerald, opacity: 0.9, marginTop: 1 }}>
                  {sub.trialEndDate
                    ? `Expires on ${format(new Date(sub.trialEndDate), "MMM d, yyyy")} (${trialDaysLeft ?? 0} days left)`
                    : "Trial subscription active"}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Hero Card Header */}
        <View
          style={{
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 24,
            padding: 18,
            flexDirection: "row",
            alignItems: "center",
            gap: 14,
          }}
        >
          <TouchableOpacity
            onPress={() => editing && setIconPickerOpen(true)}
            disabled={!editing}
            style={{
              width: 52,
              height: 52,
              borderRadius: 16,
              backgroundColor: colors.surfaceInset,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <DynamicIcon
              name={editing ? editIcon || sub.icon : sub.icon}
              size={24}
              color={colors.text}
            />
          </TouchableOpacity>

          <View style={{ flex: 1, gap: 6 }}>
            <Text style={{ fontSize: 18, fontWeight: "600", letterSpacing: -0.5, color: colors.text }}>
              {sub.name}
            </Text>

            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
              {/* Category badge */}
              <View
                style={{
                  backgroundColor: colors.surfaceInset,
                  borderWidth: 1,
                  borderColor: colors.border,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: 999,
                }}
              >
                <Text style={{ fontSize: 10, fontWeight: "500", color: colors.mutedText }}>
                  {sub.category}
                </Text>
              </View>

              {/* Free trial badge */}
              {sub.isTrial && (
                <View
                  style={{
                    backgroundColor: colors.emeraldBackground,
                    borderWidth: 1,
                    borderColor: colors.border,
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    borderRadius: 999,
                  }}
                >
                  <Text style={{ fontSize: 9, fontWeight: "500", letterSpacing: 0.8, color: colors.emerald }}>
                    FREE TRIAL
                  </Text>
                </View>
              )}

              {/* Split plan badge */}
              {sub.isShared && (
                <View
                  style={{
                    backgroundColor: colors.blueBackground,
                    borderWidth: 1,
                    borderColor: colors.border,
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    borderRadius: 999,
                  }}
                >
                  <Text style={{ fontSize: 9, fontWeight: "500", letterSpacing: 0.8, color: colors.blue }}>
                    SPLIT {sub.totalMembers ? `(1/${sub.totalMembers})` : ""}
                  </Text>
                </View>
              )}

              {/* Price hike badge */}
              {hasPriceHike && (
                <View
                  style={{
                    backgroundColor: colors.amberBackground,
                    borderWidth: 1,
                    borderColor: colors.border,
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    borderRadius: 999,
                  }}
                >
                  <Text style={{ fontSize: 9, fontWeight: "500", letterSpacing: 0.8, color: colors.amber, fontVariant: ["tabular-nums"] }}>
                    +{priceHikeDiff}% PRICE HIKE
                  </Text>
                </View>
              )}

              {/* Active / Suspended badge */}
              <View
                style={{
                  backgroundColor: sub.isActive ? colors.primary : colors.destructiveBackground,
                  borderWidth: 1,
                  borderColor: sub.isActive ? colors.primary : colors.border,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: 999,
                }}
              >
                <Text
                  style={{
                    fontSize: 9,
                    fontWeight: "500",
                    letterSpacing: 0.8,
                    color: sub.isActive ? colors.primaryForeground : colors.negative,
                  }}
                >
                  {sub.isActive ? "Active" : "Suspended"}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* 3 KPI Summary Cards */}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View
            style={{
              flex: 1,
              backgroundColor: colors.surfaceInset,
              borderRadius: 14,
              paddingVertical: 14,
              paddingHorizontal: 8,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              numberOfLines={1}
              style={{ fontSize: 13, fontWeight: "500", color: colors.text, textAlign: "center", fontVariant: ["tabular-nums"] }}
            >
              {convertAndFormat(sub.price, sub.currency, primaryCurrency, rates)}
            </Text>
            <Text style={{ fontSize: 9, fontWeight: "500", letterSpacing: 1.1, color: colors.mutedText, textTransform: "uppercase", marginTop: 4 }}>
              PRICE ({primaryCurrency})
            </Text>
          </View>

          <View
            style={{
              flex: 1,
              backgroundColor: colors.surfaceInset,
              borderRadius: 14,
              paddingVertical: 14,
              paddingHorizontal: 8,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              numberOfLines={1}
              style={{ fontSize: 13, fontWeight: "500", color: colors.text, textAlign: "center", fontVariant: ["tabular-nums"] }}
            >
              {sub.cycle ? sub.cycle.charAt(0).toUpperCase() + sub.cycle.slice(1) : "None"}
            </Text>
            <Text style={{ fontSize: 9, fontWeight: "500", letterSpacing: 1.1, color: colors.mutedText, textTransform: "uppercase", marginTop: 4 }}>
              CYCLE
            </Text>
          </View>

          <View
            style={{
              flex: 1,
              backgroundColor: colors.surfaceInset,
              borderRadius: 14,
              paddingVertical: 14,
              paddingHorizontal: 8,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              numberOfLines={1}
              style={{ fontSize: 13, fontWeight: "500", color: colors.text, textAlign: "center", fontVariant: ["tabular-nums"] }}
            >
              {convertAndFormat(nativeYearlyCost, sub.currency, primaryCurrency, rates)}
            </Text>
            <Text style={{ fontSize: 9, fontWeight: "500", letterSpacing: 1.1, color: colors.mutedText, textTransform: "uppercase", marginTop: 4 }}>
              YEARLY TOTAL
            </Text>
          </View>
        </View>

        {/* Editing Mode Form */}
        {editing ? (
          <View
            style={{
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 20,
              padding: 16,
              gap: 14,
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: "600", color: colors.text }}>
              Edit Subscription
            </Text>

            <Input
              label="Service Name"
              value={editName}
              onChangeText={setEditName}
            />

            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1.5 }}>
                <Input
                  label="Price"
                  value={editPrice}
                  onChangeText={setEditPrice}
                  keyboardType="numeric"
                />
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={{ fontSize: 11, fontWeight: "500", color: colors.mutedText, textTransform: "uppercase" }}>
                  Currency
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 4 }}>
                  {currencies.map((c) => c.value).map((curr) => (
                    <TouchableOpacity
                      key={curr}
                      onPress={() => setEditCurrency(curr)}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 8,
                        backgroundColor: editCurrency === curr ? colors.primary : colors.surface,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "500",
                          color: editCurrency === curr ? colors.primaryForeground : colors.mutedText,
                        }}
                      >
                        {curr}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            </View>

            <Input
              label="Account / Email"
              placeholder="e.g. user@gmail.com"
              value={editAccount}
              onChangeText={setEditAccount}
            />

            <Input
              label="Direct Cancellation Link"
              placeholder="https://service.com/account"
              value={editCancelUrl}
              onChangeText={setEditCancelUrl}
            />

            {/* Financial Account Selector */}
            {accounts && accounts.length > 0 && (
              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 11, fontWeight: "500", color: colors.mutedText, textTransform: "uppercase" }}>
                  Financial Account
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 6 }}>
                  <TouchableOpacity
                    onPress={() => setEditAccountId("")}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 8,
                      backgroundColor: !editAccountId ? colors.primary : colors.surface,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: "500",
                        color: !editAccountId ? colors.primaryForeground : colors.mutedText,
                      }}
                    >
                      None
                    </Text>
                  </TouchableOpacity>
                  {accounts.map((a) => (
                    <TouchableOpacity
                      key={a._id}
                      onPress={() => setEditAccountId(a._id)}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 8,
                        backgroundColor: editAccountId === a._id ? colors.primary : colors.surface,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "500",
                          color: editAccountId === a._id ? colors.primaryForeground : colors.text,
                        }}
                      >
                        {a.name} ({a.currency} {a.balance.toLocaleString()})
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            <Button onPress={saveEdit} style={{ marginTop: 6 }}>
              Save Changes
            </Button>
          </View>
        ) : (
          <>
            {/* SUBSCRIPTION INFORMATION Section Card */}
            <View
              style={{
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 20,
                padding: 16,
                gap: 12,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: "500", color: colors.mutedText, textTransform: "uppercase", letterSpacing: 0.8 }}>
                SUBSCRIPTION INFORMATION
              </Text>

              <View style={{ gap: 10 }}>
                {/* Original Price */}
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 4 }}>
                  <Text style={{ fontSize: 13, color: colors.mutedText }}>
                    Original Price
                  </Text>
                  <Text style={{ fontSize: 13, fontWeight: "500", color: colors.text }}>
                    {getSymbol(sub.currency)}{sub.price} ({sub.currency})
                  </Text>
                </View>
                <View style={{ height: 1, backgroundColor: colors.border }} />

                {/* Financial Account */}
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 4 }}>
                  <Text style={{ fontSize: 13, color: colors.mutedText }}>
                    Financial Account
                  </Text>
                  <Text style={{ fontSize: 13, fontWeight: "600", color: linkedAccount ? colors.text : colors.mutedText }}>
                    {linkedAccount ? `${linkedAccount.name} (${linkedAccount.currency} ${linkedAccount.balance.toLocaleString()})` : "None linked"}
                  </Text>
                </View>
                <View style={{ height: 1, backgroundColor: colors.border }} />

                {/* Payment Method */}
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 4 }}>
                  <Text style={{ fontSize: 13, color: colors.mutedText }}>
                    Payment Method
                  </Text>
                  <Text style={{ fontSize: 13, fontWeight: "600", color: matchedPaymentMethod ? colors.text : colors.mutedText }}>
                    {matchedPaymentMethod ? matchedPaymentMethod.name : "None linked"}
                  </Text>
                </View>
                <View style={{ height: 1, backgroundColor: colors.border }} />

                {/* Next Billing */}
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 4 }}>
                  <Text style={{ fontSize: 13, color: colors.mutedText }}>
                    Next Billing
                  </Text>
                  <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text }}>
                    {format(new Date(sub.nextBilling), "MMMM d, yyyy")}
                  </Text>
                </View>
                <View style={{ height: 1, backgroundColor: colors.border }} />

                {/* Account / Email */}
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 4 }}>
                  <Text style={{ fontSize: 13, color: colors.mutedText }}>
                    Account / Email
                  </Text>
                  <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text }}>
                    {sub.account || "Not specified"}
                  </Text>
                </View>
                <View style={{ height: 1, backgroundColor: colors.border }} />

                {/* Direct Cancel Page */}
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 4 }}>
                  <Text style={{ fontSize: 13, color: colors.mutedText }}>
                    Direct Cancel Page
                  </Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    {sub.cancelUrl ? (
                      <TouchableOpacity
                        onPress={() => Linking.openURL(sub.cancelUrl!)}
                        style={{ flexDirection: "row", alignItems: "center", gap: 4, maxWidth: 140 }}
                      >
                        <ExternalLink size={12} color={colors.blue} />
                        <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: "600", color: colors.blue }}>
                          Cancellation Page
                        </Text>
                      </TouchableOpacity>
                    ) : (
                      <Text style={{ fontSize: 12, fontWeight: "600", color: colors.mutedText }}>
                        Standard Search
                      </Text>
                    )}
                    <TouchableOpacity
                      onPress={handleOpenCancelUrlModal}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 3,
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        backgroundColor: colors.surfaceInset,
                        borderRadius: 6,
                        borderWidth: 1,
                        borderColor: colors.border,
                      }}
                    >
                      <Pencil size={11} color={colors.primary} />
                      <Text style={{ fontSize: 11, fontWeight: "600", color: colors.text }}>
                        {sub.cancelUrl ? "Change" : "Set URL"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={{ height: 1, backgroundColor: colors.border }} />

                {/* Cancellation Guide */}
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 4 }}>
                  <Text style={{ fontSize: 13, color: colors.mutedText }}>
                    Cancellation Guide
                  </Text>
                  <Button
                    variant="outline"
                    size="sm"
                    onPress={() => setCancellationGuideOpen(true)}
                    icon={<Compass size={13} color={colors.text} />}
                  >
                    How to Cancel
                  </Button>
                </View>
              </View>
            </View>

            {/* SplitKeep Section (if shared) */}
            {isShared && sub.splitMembers && sub.splitMembers.length > 0 && (
              <View
                style={{
                  backgroundColor: "rgba(59, 130, 246, 0.06)",
                  borderWidth: 1,
                  borderColor: "rgba(59, 130, 246, 0.2)",
                  borderRadius: 20,
                  padding: 16,
                  gap: 12,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Users size={16} color={colors.blue} />
                    <Text style={{ fontSize: 12, fontWeight: "500", color: colors.blue, textTransform: "uppercase" }}>
                      SplitKeep Tracker
                    </Text>
                  </View>
                  <Text style={{ fontSize: 11, color: colors.mutedText }}>
                    Total: {getSymbol(sub.currency)}{sub.totalPlanPrice || sub.price * (sub.totalMembers || 1)}
                  </Text>
                </View>

                <View style={{ gap: 8 }}>
                  {sub.splitMembers.map((member, idx) => (
                    <View
                      key={idx}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        backgroundColor: colors.surfaceInset,
                        borderRadius: 10,
                        padding: 10,
                        borderWidth: 1,
                        borderColor: colors.border,
                      }}
                    >
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <TouchableOpacity
                          onPress={() => handleToggleMemberPaid(idx)}
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: 6,
                            backgroundColor: member.isPaid ? colors.emerald : "transparent",
                            borderWidth: 1,
                            borderColor: member.isPaid ? colors.emerald : colors.border,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          {member.isPaid && <Check size={14} color="#ffffff" />}
                        </TouchableOpacity>
                        <View>
                          <Text
                            style={{
                              fontSize: 13,
                              fontWeight: "600",
                              color: colors.text,
                              textDecorationLine: member.isPaid ? "line-through" : "none",
                              opacity: member.isPaid ? 0.6 : 1,
                            }}
                          >
                            {member.name}
                          </Text>
                          <Text style={{ fontSize: 10, color: colors.mutedText }}>
                            {getSymbol(sub.currency)}{member.shareAmount} · {member.isPaid ? "Paid this month" : "Pending transfer"}
                          </Text>
                        </View>
                      </View>

                      <TouchableOpacity
                        onPress={() => handleShareSplitReminder(member)}
                        style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4 }}
                      >
                        <MessageSquare size={12} color={colors.blue} />
                        <Text style={{ fontSize: 11, fontWeight: "600", color: colors.blue }}>
                          Reminder
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* PRICE HISTORY & INFLATION LOG Section Card */}
            {sub.priceHistory && sub.priceHistory.length > 0 && (
              <View
                style={{
                  backgroundColor: colors.card,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 20,
                  padding: 16,
                  gap: 12,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
                    <TrendingUp size={14} color={colors.text} />
                    <Text style={{ fontSize: 11, fontWeight: "500", color: colors.text, textTransform: "uppercase", letterSpacing: 0.8 }}>
                      PRICE HISTORY & INFLATION LOG
                    </Text>
                  </View>
                  {hasPriceHike && (
                    <Text style={{ fontSize: 11, fontWeight: "500", color: colors.amber, fontVariant: ["tabular-nums"] }}>
                      +{priceHikeDiff}% overall increase
                    </Text>
                  )}
                </View>

                <View style={{ gap: 8 }}>
                  {sub.priceHistory.map((ph, idx) => (
                    <View
                      key={`${ph.changedAt}-${idx}`}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        paddingVertical: 6,
                        borderBottomWidth: idx === sub.priceHistory!.length - 1 ? 0 : 1,
                        borderBottomColor: colors.border,
                      }}
                    >
                      <Text style={{ fontSize: 12, color: colors.mutedText, fontVariant: ["tabular-nums"] }}>
                        {format(new Date(ph.changedAt), "MMM d, yyyy")}
                      </Text>
                      <Text style={{ fontSize: 12, fontWeight: "600", color: colors.text, fontVariant: ["tabular-nums"] }}>
                        {getSymbol(ph.currency)}{ph.price} ({ph.currency})
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* INVOICE & WARRANTY RECEIPT Section Card */}
            <View
              style={{
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 20,
                padding: 16,
                gap: 10,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Paperclip size={14} color={colors.text} />
                  <Text style={{ fontSize: 11, fontWeight: "500", color: colors.text, textTransform: "uppercase", letterSpacing: 0.8 }}>
                    INVOICE & WARRANTY RECEIPT
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={handlePickReceipt}
                  disabled={uploadingReceipt}
                  activeOpacity={0.7}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                    backgroundColor: colors.surfaceInset,
                    borderWidth: 1,
                    borderColor: colors.border,
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                    borderRadius: 6,
                  }}
                >
                  <Upload size={11} color={colors.text} />
                  <Text style={{ fontSize: 11, fontWeight: "600", color: colors.text }}>
                    {uploadingReceipt ? "Uploading..." : sub.receiptStorageId ? "Replace File" : "Attach File"}
                  </Text>
                </TouchableOpacity>
              </View>

              {sub.receiptUrl ? (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    backgroundColor: colors.surfaceInset,
                    borderRadius: 10,
                    padding: 10,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                    <FileText size={18} color={colors.primary} />
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: "600", color: colors.text }}>
                        {sub.receiptFileName || "Attached Invoice"}
                      </Text>
                      <TouchableOpacity onPress={() => Linking.openURL(sub.receiptUrl!)}>
                        <Text style={{ fontSize: 11, color: colors.blue }}>
                          View / Download Document
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  <TouchableOpacity onPress={handleRemoveReceipt} style={{ padding: 4 }}>
                    <Trash2 size={14} color={colors.destructive} />
                  </TouchableOpacity>
                </View>
              ) : (
                <Text style={{ fontSize: 11, color: colors.mutedText, lineHeight: 16 }}>
                  No invoice attached yet. Upload a PDF or image receipt to keep tax and warranty records safe.
                </Text>
              )}
            </View>

            {/* Payment History Log */}
            <View
              style={{
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 20,
                padding: 16,
                gap: 12,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <History size={14} color={colors.text} />
                  <Text style={{ fontSize: 11, fontWeight: "500", color: colors.text, textTransform: "uppercase", letterSpacing: 0.8 }}>
                    PAYMENT HISTORY & BILLING LOGS
                  </Text>
                </View>
                <Text style={{ fontSize: 11, color: colors.mutedText, fontWeight: "600" }}>
                  {subPayments?.length || 0} {subPayments?.length === 1 ? "record" : "records"}
                </Text>
              </View>

              {subPayments && subPayments.length > 0 ? (
                <View style={{ gap: 8 }}>
                  {subPayments.map((p) => {
                    const paymentDate = new Date(p.date)
                    return (
                      <View
                        key={p._id}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          backgroundColor: colors.surfaceInset,
                          borderRadius: 10,
                          padding: 10,
                          borderWidth: 1,
                          borderColor: colors.border,
                          gap: 10,
                        }}
                      >
                        <View
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 8,
                            backgroundColor: colors.surfaceInset,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text }}>
                            {p.name.charAt(0).toUpperCase()}
                          </Text>
                        </View>

                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 12, fontWeight: "500", color: colors.text }}>
                            {format(paymentDate, "MMM d, yyyy")}
                          </Text>
                          <Text style={{ fontSize: 10, color: colors.mutedText }}>
                            {getSymbol(p.currency)}{p.amount} ({p.currency})
                          </Text>
                        </View>

                        <View style={{ alignItems: "flex-end", gap: 3 }}>
                          <Text style={{ fontSize: 12, fontWeight: "500", color: colors.destructive }}>
                            -{convertAndFormat(p.amount, p.currency, primaryCurrency, rates)}
                          </Text>
                          <View style={{ flexDirection: "row", gap: 6, marginTop: 2 }}>
                            <TouchableOpacity
                              onPress={() => handleOpenEditPayment(p)}
                              style={{
                                padding: 4,
                                borderRadius: 6,
                                backgroundColor: colors.card,
                              }}
                            >
                              <Pencil size={12} color={colors.text} />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => handleDeletePayment(p)}
                              style={{
                                padding: 4,
                                borderRadius: 6,
                                backgroundColor: colors.card,
                              }}
                            >
                              <Trash2 size={12} color={colors.destructive} />
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                    )
                  })}
                </View>
              ) : (
                <Text style={{ fontSize: 11, color: colors.mutedText, lineHeight: 16 }}>
                  No payments logged yet. Use &ldquo;Record Payment&rdquo; below to log each billing transaction.
                </Text>
              )}
            </View>

            {/* Action Buttons */}
            <View style={{ gap: 10, paddingTop: 4 }}>
              {/* Suspend & Clone Row */}
              <View style={{ flexDirection: "row", gap: 10 }}>
                <TouchableOpacity
                  onPress={handleToggleActive}
                  activeOpacity={0.7}
                  style={{
                    flex: 1,
                    height: 44,
                    backgroundColor: colors.surfaceInset,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 12,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                  }}
                >
                  {sub.isActive ? (
                    <>
                      <Pause size={15} color={colors.text} />
                      <Text style={{ fontSize: 13, fontWeight: "500", color: colors.text }}>Suspend</Text>
                    </>
                  ) : (
                    <>
                      <Play size={15} color={colors.text} />
                      <Text style={{ fontSize: 13, fontWeight: "500", color: colors.text }}>Resume</Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleClone}
                  activeOpacity={0.7}
                  style={{
                    flex: 1,
                    height: 44,
                    backgroundColor: colors.surfaceInset,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 12,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                  }}
                >
                  <Copy size={15} color={colors.text} />
                  <Text style={{ fontSize: 13, fontWeight: "500", color: colors.text }}>Clone</Text>
                </TouchableOpacity>
              </View>

              {/* Record Payment Button */}
              <TouchableOpacity
                onPress={handleRecordPayment}
                activeOpacity={0.7}
                style={{
                  height: 44,
                  backgroundColor: colors.surfaceInset,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 12,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                <DollarSign size={15} color={colors.text} />
                <Text style={{ fontSize: 13, fontWeight: "500", color: colors.text }}>
                  Record Payment
                </Text>
              </TouchableOpacity>

              {/* Delete Subscription Button */}
              <TouchableOpacity
                onPress={handleDelete}
                activeOpacity={0.7}
                style={{
                  height: 44,
                  backgroundColor: "rgba(239, 68, 68, 0.12)",
                  borderWidth: 1,
                  borderColor: "rgba(239, 68, 68, 0.3)",
                  borderRadius: 12,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                <Trash2 size={15} color={colors.destructive} />
                <Text style={{ fontSize: 13, fontWeight: "500", color: colors.destructive }}>
                  Delete Subscription
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </ScrollView>

      {/* Change Cancel URL Modal */}
      <Modal
        visible={cancelUrlModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelUrlModalOpen(false)}
      >
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", alignItems: "center", padding: 20 }}>
          <View style={{ backgroundColor: colors.card, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: 18, width: "100%", maxWidth: 360, gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={{ fontSize: 16, fontWeight: "500", color: colors.text }}>
                Change Cancellation Page
              </Text>
              <TouchableOpacity onPress={() => setCancelUrlModalOpen(false)}>
                <X size={18} color={colors.mutedText} />
              </TouchableOpacity>
            </View>
            <Text style={{ fontSize: 12, color: colors.mutedText, lineHeight: 16 }}>
              Provide the direct account cancellation or subscription management URL for {sub?.name}.
            </Text>
            <Input
              placeholder="https://service.com/account/cancel"
              value={tempCancelUrl}
              onChangeText={setTempCancelUrl}
              autoCapitalize="none"
              keyboardType="url"
              autoFocus
            />
            <Text style={{ fontSize: 11, color: colors.mutedText }}>
              Leave empty to use the standard search guide.
            </Text>
            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
              <Button
                variant="ghost"
                size="sm"
                onPress={() => setCancelUrlModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onPress={handleSaveCancelUrlModal}
                disabled={savingCancelUrl}
              >
                {savingCancelUrl ? "Saving..." : "Save URL"}
              </Button>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Payment Modal */}
      <Modal
        visible={!!editingPayment}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setEditingPayment(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0, 0, 0, 0.7)",
            justifyContent: "center",
            alignItems: "center",
            paddingHorizontal: 20,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 360,
              backgroundColor: colors.card,
              borderRadius: 20,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 20,
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 10 },
              shadowOpacity: 0.35,
              shadowRadius: 20,
              elevation: 12,
            }}
          >
            {/* Header */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 16,
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text }}>
                Edit Payment Record
              </Text>
              <TouchableOpacity
                onPress={() => setEditingPayment(null)}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 20,
                  backgroundColor: colors.surfaceInset,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <X size={16} color={colors.mutedText} />
              </TouchableOpacity>
            </View>

            {/* Amount input */}
            <View style={{ marginBottom: 12 }}>
              <Text style={{ fontSize: 12, fontWeight: "600", color: colors.mutedText, marginBottom: 6 }}>
                Amount
              </Text>
              <TextInput
                value={editPaymentAmount}
                onChangeText={setEditPaymentAmount}
                keyboardType="numeric"
                style={{
                  backgroundColor: colors.surfaceInset,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  fontSize: 14,
                  color: colors.text,
                }}
                placeholder="0.00"
                placeholderTextColor={colors.mutedText}
              />
            </View>

            {/* Currency selector chips */}
            <View style={{ marginBottom: 12 }}>
              <Text style={{ fontSize: 12, fontWeight: "600", color: colors.mutedText, marginBottom: 6 }}>
                Currency
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexDirection: "row" }}>
                {currencies.slice(0, 10).map((c) => (
                  <TouchableOpacity
                    key={c.value}
                    onPress={() => setEditPaymentCurrency(c.value)}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 8,
                      backgroundColor: editPaymentCurrency === c.value ? colors.primary : colors.surface,
                      marginRight: 6,
                      borderWidth: 1,
                      borderColor: editPaymentCurrency === c.value ? colors.primary : colors.border,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: "500",
                        color: editPaymentCurrency === c.value ? colors.primaryForeground : colors.text,
                      }}
                    >
                      {c.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Date input */}
            <View style={{ marginBottom: 20 }}>
              <Text style={{ fontSize: 12, fontWeight: "600", color: colors.mutedText, marginBottom: 6 }}>
                Payment Date (YYYY-MM-DD)
              </Text>
              <TextInput
                value={editPaymentDate}
                onChangeText={setEditPaymentDate}
                style={{
                  backgroundColor: colors.surfaceInset,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  fontSize: 14,
                  color: colors.text,
                }}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.mutedText}
              />
            </View>

            {/* Action Buttons */}
            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity
                onPress={() => setEditingPayment(null)}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  borderRadius: 12,
                  backgroundColor: colors.surfaceInset,
                  borderWidth: 1,
                  borderColor: colors.border,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: "500", color: colors.text }}>
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleSaveEditPayment}
                disabled={isUpdatingPayment}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  borderRadius: 12,
                  backgroundColor: colors.primary,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: "500", color: colors.primaryForeground }}>
                  {isUpdatingPayment ? "Saving..." : "Save Changes"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Icon Picker Modal for editing */}
      <IconPickerModal
        visible={iconPickerOpen}
        selected={editIcon || sub?.icon || null}
        onClose={() => setIconPickerOpen(false)}
        onSelect={(iconName) => setEditIcon(iconName)}
      />

      <RecordPaymentSheet
        visible={recordPaymentSheetVisible}
        onClose={() => setRecordPaymentSheetVisible(false)}
        subscription={
          sub
            ? {
                _id: sub._id,
                name: sub.name,
                price: sub.price,
                currency: sub.currency,
                accountId: sub.accountId,
                cycle: sub.cycle,
                icon: sub.icon,
                color: sub.color,
                nextBilling: sub.nextBilling,
              }
            : null
        }
        rates={rates}
      />

      <RecordReimbursementSheet
        visible={Boolean(reimbursementMember)}
        onClose={() => setReimbursementMember(null)}
        member={reimbursementMember}
        subscription={
          sub
            ? {
                _id: sub._id,
                name: sub.name,
                currency: sub.currency,
                icon: sub.icon,
                color: sub.color,
                accountId: sub.accountId,
                splitMembers: sub.splitMembers,
              }
            : null
        }
        rates={rates}
      />

      <CancellationGuideModal
        visible={cancellationGuideOpen}
        onClose={() => setCancellationGuideOpen(false)}
        subscriptionName={sub.name}
        customCancelUrl={sub.cancelUrl}
      />
    </SafeAreaView>
  )
}
