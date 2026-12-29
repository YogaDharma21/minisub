import React, { useState, useMemo } from "react"
import {
  Modal,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Linking,
  Share,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useLocalSearchParams, useRouter } from "expo-router"
import { useQuery, useMutation } from "convex/react"
import { useAuth } from "@clerk/expo"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { ChevronLeft, Check, X } from "lucide-react-native"
import { format } from "date-fns"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Numeral } from "@/components/ui/surface"
import { IconPickerModal } from "@/components/icon-picker-modal"
import { Radii, Type } from "@/constants/theme"
import { convertAndFormat, formatCycleLabel } from "@/lib/currency"
import { getSymbol, currencies } from "@/constants/currencies"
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
import { CancellationGuideModal } from "@/components/cancellation-guide-modal"

function safeHttpUrl(raw?: string | null): string | null {
  if (!raw) return null
  try {
    const u = new URL(raw)
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null
  } catch {
    return null
  }
}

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
  const linkedAccount = useMemo(
    () => accounts?.find((a) => a._id === sub?.accountId),
    [accounts, sub?.accountId]
  )

  const updateMutation = useMutation(api.subscriptions.update)
  const suspendMutation = useMutation(api.subscriptions.suspend)
  const removeMutation = useMutation(api.subscriptions.remove)
  const updatePaymentMutation = useMutation(api.payments.update)
  const removePaymentMutation = useMutation(api.payments.remove)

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
        paymentMethodId: editPaymentMethodId || "",
        accountId: editAccountId ? (editAccountId as Id<"accounts">) : null,
        splitMembers: editIsShared && editSplitMembers.length > 0 ? editSplitMembers : undefined,
      })
      setEditing(false)
      showToast("Bill updated", "success")
    } catch {
      showToast("Failed to update bill", "error")
    }
  }

  const handleToggleActive = async () => {
    if (!id || !sub) return
    try {
      await suspendMutation({ id: id as Id<"subscriptions"> })
      showToast(sub.isActive ? "Bill paused" : "Bill resumed", "info")
    } catch {
      showToast("Failed to update bill", "error")
    }
  }

  const handleDelete = () => {
    showAlert({
      title: "Delete bill",
      message: `Remove ${sub?.name}?`,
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
              showToast("Bill deleted", "info")
              router.replace("/(tabs)/subscriptions" as never)
            } catch {
              showToast("Failed to delete bill", "error")
            }
          },
        },
      ],
    })
  }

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
      showToast("Enter a valid amount", "error")
      return
    }
    if (!editPaymentDate) {
      showToast("Enter a valid date", "error")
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
      showToast("Payment updated", "success")
      setEditingPayment(null)
    } catch {
      showToast("Failed to update payment", "error")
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
      title: "Delete payment",
      message: `Remove payment on ${p.date}?`,
      icon: "warning",
      buttons: [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await removePaymentMutation({ id: p._id as Id<"payments"> })
              setEditingPayment(null)
              showToast("Payment deleted", "info")
            } catch {
              showToast("Failed to delete payment", "error")
            }
          },
        },
      ],
    })
  }

  const handleSaveCancelUrlModal = async () => {
    if (!sub || !id) return
    setSavingCancelUrl(true)
    try {
      await updateMutation({
        id: id as Id<"subscriptions">,
        cancelUrl: tempCancelUrl.trim(),
      })
      showToast("Cancel link saved", "success")
      setCancelUrlModalOpen(false)
    } catch {
      showToast("Failed to save cancel link", "error")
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
        showToast(`Marked ${member.name} unpaid`, "info")
      } catch {
        showToast("Failed to update member", "error")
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
    const text = `Reminder for your share of ${sub.name}, ${symbol}${member.shareAmount} ${formatCycleLabel(sub.cycle)}.`
    try {
      await Share.share({ message: text })
    } catch {
      showToast("Could not share reminder", "error")
    }
  }

  if (sub === undefined) {
    return <SubscriptionDetailSkeleton />
  }

  if (sub === null) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: colors.background,
          justifyContent: "center",
          alignItems: "center",
          padding: 20,
          gap: 12,
        }}
      >
        <Text style={{ fontSize: 15, fontWeight: "500", color: colors.text }}>
          Bill not found
        </Text>
        <Button onPress={() => router.back()}>Back to bills</Button>
      </SafeAreaView>
    )
  }

  const isShared = !!sub.isShared
  const matchedPaymentMethod = paymentMethods?.find(
    (pm) => pm._id === sub.paymentMethodId
  )
  const statusLabel = sub.isActive === false ? "Paused" : sub.isTrial ? "Trial" : "Active"
  const cycleText = sub.cycle
    ? sub.cycle.charAt(0).toUpperCase() + sub.cycle.slice(1)
    : "Monthly"
  const dateText =
    sub.isActive === false
      ? "Canceled"
      : sub.isTrial && sub.trialEndDate
      ? `Trial ends ${format(new Date(sub.trialEndDate), "MMM d, yyyy")}`
      : `Next ${format(new Date(sub.nextBilling), "MMM d, yyyy")}`

  const safeCancelUrl = safeHttpUrl(sub.cancelUrl)
  const kvRowStyle = {
    minHeight: 48,
    paddingVertical: 10,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    gap: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  }

  return (
    <SafeAreaView
      edges={["top", "bottom", "left", "right"]}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <View
        style={{
          height: 44,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 16,
        }}
      >
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => router.back()}
          style={{
            minHeight: 44,
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
          }}
        >
          <ChevronLeft size={16} color={colors.mutedText} />
          <Text style={{ fontSize: 13, color: colors.mutedText }}>Bills</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 48,
          gap: 30,
        }}
      >
        <View style={{ gap: 8 }}>
          <Text style={{ fontSize: 20, fontWeight: "500", color: colors.text }}>
            {sub.name}
          </Text>
          <Numeral
            style={{
              fontSize: 32,
              fontWeight: "400",
              letterSpacing: -0.8,
              lineHeight: 36,
            }}
          >
            {convertAndFormat(sub.price, sub.currency, primaryCurrency, rates)}
          </Numeral>
          <Text
            style={{
              fontSize: 12,
              color: colors.mutedText,
              fontVariant: ["tabular-nums"],
            }}
          >
            {cycleText}, {dateText}, {statusLabel}
          </Text>
        </View>

        <View
          style={{
            backgroundColor: colors.pigment,
            borderRadius: Radii.card,
            paddingHorizontal: 16,
            paddingVertical: 14,
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <Button
            size="sm"
            onPress={() => setRecordPaymentSheetVisible(true)}
            style={{ minHeight: 38 }}
          >
            Mark paid
          </Button>

          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 16 }}>
            <TouchableOpacity
              onPress={editing ? () => setEditing(false) : startEditing}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
            >
              <Text style={{ fontSize: 12, color: colors.pigmentForeground }}>
                {editing ? "Done" : "Edit"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleToggleActive}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
            >
              <Text style={{ fontSize: 12, color: colors.pigmentForeground }}>
                {sub.isActive === false ? "Resume" : "Pause"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setCancellationGuideOpen(true)}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
            >
              <Text style={{ fontSize: 12, color: colors.pigmentForeground }}>
                How to cancel
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {editing ? (
          <View
            style={{
              backgroundColor: colors.well,
              borderRadius: Radii.card,
              padding: 16,
              gap: 14,
            }}
          >
            <Input
              label="Name"
              value={editName}
              onChangeText={setEditName}
              style={{ backgroundColor: colors.surface, borderRadius: Radii.control, paddingHorizontal: 10 }}
            />
            <Input
              label="Amount"
              value={editPrice}
              onChangeText={setEditPrice}
              keyboardType="numeric"
              style={Type.numeral}
            />
            <View style={{ gap: 6 }}>
              <Text style={[Type.label, { color: colors.mutedText }]}>Currency</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                {currencies.map((c) => (
                  <TouchableOpacity
                    key={c.value}
                    onPress={() => setEditCurrency(c.value)}
                    style={{
                      minHeight: 34,
                      justifyContent: "center",
                      paddingHorizontal: 12,
                      borderRadius: Radii.control,
                      backgroundColor: editCurrency === c.value ? colors.surfaceHover : colors.surface,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: editCurrency === c.value ? "500" : "400",
                        color: editCurrency === c.value ? colors.text : colors.mutedText,
                      }}
                    >
                      {c.value}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
            <Input
              label="Account or email"
              value={editAccount}
              onChangeText={setEditAccount}
            />
            <Input
              label="Cancel link"
              value={editCancelUrl}
              onChangeText={setEditCancelUrl}
              autoCapitalize="none"
            />
            {accounts && accounts.length > 0 ? (
              <View style={{ gap: 6 }}>
                <Text style={[Type.label, { color: colors.mutedText }]}>Financial account</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8 }}
                >
                  <TouchableOpacity
                    onPress={() => setEditAccountId("")}
                    style={{
                      minHeight: 34,
                      justifyContent: "center",
                      paddingHorizontal: 12,
                      borderRadius: Radii.control,
                      backgroundColor: !editAccountId ? colors.surfaceHover : colors.surface,
                    }}
                  >
                    <Text style={{ fontSize: 12, color: !editAccountId ? colors.text : colors.mutedText }}>
                      None
                    </Text>
                  </TouchableOpacity>
                  {accounts.map((a) => (
                    <TouchableOpacity
                      key={a._id}
                      onPress={() => setEditAccountId(a._id)}
                      style={{
                        minHeight: 34,
                        justifyContent: "center",
                        paddingHorizontal: 12,
                        borderRadius: Radii.control,
                        backgroundColor: editAccountId === a._id ? colors.surfaceHover : colors.surface,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          color: editAccountId === a._id ? colors.text : colors.mutedText,
                        }}
                      >
                        {a.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            ) : null}
            <Button onPress={saveEdit}>Save changes</Button>
          </View>
        ) : null}

        <View>
          <View style={kvRowStyle}>
            <Text style={{ fontSize: 13, color: colors.mutedText }}>Account</Text>
            <Text style={{ fontSize: 13, color: colors.text }}>
              {linkedAccount ? linkedAccount.name : sub.account || "None"}
            </Text>
          </View>
          <View style={kvRowStyle}>
            <Text style={{ fontSize: 13, color: colors.mutedText }}>Card</Text>
            <Text style={{ fontSize: 13, color: colors.text }}>
              {matchedPaymentMethod
                ? `${matchedPaymentMethod.name}${matchedPaymentMethod.last4 ? ` ${matchedPaymentMethod.last4}` : ""}`
                : "None"}
            </Text>
          </View>
          <View style={kvRowStyle}>
            <Text style={{ fontSize: 13, color: colors.mutedText }}>Category</Text>
            <Text style={{ fontSize: 13, color: colors.text, textTransform: "capitalize" }}>
              {sub.category}
            </Text>
          </View>
          <View style={kvRowStyle}>
            <Text style={{ fontSize: 13, color: colors.mutedText }}>Original price</Text>
            <Numeral style={{ fontSize: 13 }}>
              {getSymbol(sub.currency)}{sub.price} {sub.currency}
            </Numeral>
          </View>
          <View style={kvRowStyle}>
            <Text style={{ fontSize: 13, color: colors.mutedText }}>Cancel link</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flexShrink: 1 }}>
              {sub.cancelUrl ? (
                <TouchableOpacity
                  disabled={!safeCancelUrl}
                  onPress={() => {
                    if (safeCancelUrl) Linking.openURL(safeCancelUrl)
                  }}
                  style={{ flexShrink: 1, opacity: safeCancelUrl ? 1 : 0.5 }}
                >
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: 12,
                      color: safeCancelUrl ? colors.signal : colors.mutedText,
                    }}
                  >
                    {safeCancelUrl ? "Open link" : "Invalid link"}
                  </Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                onPress={() => {
                  setTempCancelUrl(sub.cancelUrl || "")
                  setCancelUrlModalOpen(true)
                }}
              >
                <Text style={{ fontSize: 12, color: colors.mutedText }}>
                  {sub.cancelUrl ? "Change" : "Add link"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {isShared && sub.splitMembers && sub.splitMembers.length > 0 ? (
          <View style={{ gap: 6 }}>
            <Text style={{ fontSize: 12, fontWeight: "500", color: colors.mutedText, paddingBottom: 6 }}>
              Shared with
            </Text>
            {sub.splitMembers.map((member, idx) => (
              <View
                key={`${member.name}-${idx}`}
                style={{
                  minHeight: 50,
                  paddingVertical: 10,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.borderLight,
                }}
              >
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => handleToggleMemberPaid(idx)}
                  style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}
                >
                  <View
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: 4,
                      backgroundColor: member.isPaid ? colors.signal : colors.surface,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {member.isPaid ? (
                      <Check size={12} color={colors.signalForeground} strokeWidth={2.5} />
                    ) : null}
                  </View>
                  <Text style={{ fontSize: 14, color: colors.text }}>
                    {member.name}
                  </Text>
                </TouchableOpacity>

                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <Numeral
                    style={{
                      fontSize: 12,
                      color: member.isPaid ? colors.subtleText : colors.text,
                    }}
                  >
                    {getSymbol(sub.currency)}{member.shareAmount} {member.isPaid ? "Paid" : "Open"}
                  </Numeral>
                  {!member.isPaid ? (
                    <TouchableOpacity
                      onPress={() => handleShareSplitReminder(member)}
                      hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                    >
                      <Text style={{ fontSize: 12, color: colors.mutedText }}>
                        Remind
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        ) : null}

        <View style={{ gap: 6 }}>
          <Text style={{ fontSize: 12, fontWeight: "500", color: colors.mutedText, paddingBottom: 6 }}>
            History
          </Text>
          {subPayments && subPayments.length > 0 ? (
            subPayments.map((p) => (
              <TouchableOpacity
                key={p._id}
                activeOpacity={0.75}
                onPress={() => handleOpenEditPayment(p)}
                style={kvRowStyle}
              >
                <Text
                  style={{
                    fontSize: 13,
                    color: colors.mutedText,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {p.date}
                </Text>
                <Numeral style={{ fontSize: 13 }}>
                  {convertAndFormat(p.amount, p.currency, primaryCurrency, rates)}
                </Numeral>
              </TouchableOpacity>
            ))
          ) : (
            <Text style={{ fontSize: 13, color: colors.mutedText, paddingVertical: 10 }}>
              No payments recorded
            </Text>
          )}
        </View>

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={handleDelete}
          style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}
        >
          <Text style={{ fontSize: 13, color: colors.negative }}>
            Delete bill
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal
        visible={cancelUrlModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelUrlModalOpen(false)}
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
              backgroundColor: colors.card,
              borderRadius: Radii.overlay,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 20,
              width: "100%",
              maxWidth: 360,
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
                Cancel link
              </Text>
              <TouchableOpacity onPress={() => setCancelUrlModalOpen(false)}>
                <X size={16} color={colors.mutedText} />
              </TouchableOpacity>
            </View>
            <Input
              placeholder="https://service.com/account"
              value={tempCancelUrl}
              onChangeText={setTempCancelUrl}
              autoCapitalize="none"
              keyboardType="url"
              autoFocus
            />
            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10 }}>
              <Button variant="ghost" size="sm" onPress={() => setCancelUrlModalOpen(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                onPress={handleSaveCancelUrlModal}
                disabled={savingCancelUrl}
              >
                {savingCancelUrl ? "Saving" : "Save"}
              </Button>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={!!editingPayment}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingPayment(null)}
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
              backgroundColor: colors.card,
              borderRadius: Radii.overlay,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 20,
              gap: 14,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text style={{ fontSize: 15, fontWeight: "500", color: colors.text }}>
                Edit payment
              </Text>
              <TouchableOpacity onPress={() => setEditingPayment(null)}>
                <X size={16} color={colors.mutedText} />
              </TouchableOpacity>
            </View>

            <Input
              label="Amount"
              value={editPaymentAmount}
              onChangeText={setEditPaymentAmount}
              keyboardType="numeric"
              style={Type.numeral}
            />

            <View style={{ gap: 6 }}>
              <Text style={[Type.label, { color: colors.mutedText }]}>Currency</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {currencies.slice(0, 10).map((c) => (
                  <TouchableOpacity
                    key={c.value}
                    onPress={() => setEditPaymentCurrency(c.value)}
                    style={{
                      minHeight: 34,
                      justifyContent: "center",
                      paddingHorizontal: 10,
                      borderRadius: Radii.control,
                      backgroundColor: editPaymentCurrency === c.value ? colors.surfaceHover : colors.well,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        color: editPaymentCurrency === c.value ? colors.text : colors.mutedText,
                      }}
                    >
                      {c.value}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            <Input
              label="Date"
              value={editPaymentDate}
              onChangeText={setEditPaymentDate}
              placeholder="YYYY-MM-DD"
              style={Type.numeral}
            />

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingTop: 4,
              }}
            >
              {editingPayment ? (
                <TouchableOpacity onPress={() => handleDeletePayment(editingPayment)}>
                  <Text style={{ fontSize: 12, color: colors.negative }}>Delete</Text>
                </TouchableOpacity>
              ) : (
                <View />
              )}
              <View style={{ flexDirection: "row", gap: 10 }}>
                <Button variant="ghost" size="sm" onPress={() => setEditingPayment(null)}>
                  Cancel
                </Button>
                <Button size="sm" onPress={handleSaveEditPayment} disabled={isUpdatingPayment}>
                  {isUpdatingPayment ? "Saving" : "Save"}
                </Button>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      <IconPickerModal
        visible={iconPickerOpen}
        selected={editIcon || sub.icon || null}
        onClose={() => setIconPickerOpen(false)}
        onSelect={(iconName) => setEditIcon(iconName)}
      />

      <RecordPaymentSheet
        visible={recordPaymentSheetVisible}
        onClose={() => setRecordPaymentSheetVisible(false)}
        subscription={{
          _id: sub._id,
          name: sub.name,
          price: sub.price,
          currency: sub.currency,
          accountId: sub.accountId,
          cycle: sub.cycle,
          icon: sub.icon,
          color: sub.color,
          nextBilling: sub.nextBilling,
        }}
        rates={rates}
      />

      <RecordReimbursementSheet
        visible={Boolean(reimbursementMember)}
        onClose={() => setReimbursementMember(null)}
        member={reimbursementMember}
        subscription={{
          _id: sub._id,
          name: sub.name,
          currency: sub.currency,
          icon: sub.icon,
          color: sub.color,
          accountId: sub.accountId,
          splitMembers: sub.splitMembers,
        }}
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
