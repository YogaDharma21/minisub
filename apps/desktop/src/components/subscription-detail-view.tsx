import { useState, useRef } from "react"
import { useQuery, useMutation } from "convex/react"
import { useAuth } from "@clerk/clerk-react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { Check, ChevronLeft, ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { IconPicker } from "@/components/icon-picker"
import { toast } from "sonner"
import { cn, isCardExpired } from "@/lib/utils"
import {
  categories,
  currencies,
  billingCycles,
  getSymbol,
} from "@/lib/constants"
import { format } from "date-fns"
import { convertAndFormat, formatCurrencyAmount } from "@/lib/currency"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { SubscriptionDetailSkeleton } from "@/components/subscription-detail-skeleton"
import { RecordPaymentDialog } from "@/components/record-payment-dialog"

function safeHttpUrl(raw?: string | null): string | null {
  if (!raw) return null
  try {
    const u = new URL(raw)
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null
  } catch {
    return null
  }
}

interface SubscriptionDetailViewProps {
  subscriptionId: string
  onBack: () => void
  onSelectSubscription?: (id: string) => void
}

export function SubscriptionDetailView({
  subscriptionId,
  onBack,
  onSelectSubscription,
}: SubscriptionDetailViewProps) {
  const { isSignedIn } = useAuth()
  const [editing, setEditing] = useState(false)
  const [showMore, setShowMore] = useState(false)
  const [iconOpen, setIconOpen] = useState(false)
  const [recordPaymentOpen, setRecordPaymentOpen] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [uploadingReceipt, setUploadingReceipt] = useState(false)
  const receiptInputRef = useRef<HTMLInputElement>(null)

  const sub = useQuery(
    api.subscriptions.get,
    subscriptionId ? { id: subscriptionId as Id<"subscriptions"> } : "skip"
  )
  const subPayments = useQuery(
    api.payments.listBySubscription,
    isSignedIn && subscriptionId ? { subscriptionId: subscriptionId as Id<"subscriptions"> } : "skip"
  )
  const paymentMethods = useQuery(
    api.paymentMethods.list,
    isSignedIn ? {} : "skip"
  ) as Array<{ _id: string; name: string; type: string; last4?: string; expiryMonth?: number; expiryYear?: number }> | undefined
  const accounts = useQuery(
    api.accounts.list,
    isSignedIn ? {} : "skip"
  ) as Array<{ _id: string; name: string; type: string; balance: number; currency: string; isArchived?: boolean }> | undefined

  const updateMutation = useMutation(api.subscriptions.update)
  const suspendMutation = useMutation(api.subscriptions.suspend)
  const cloneMutation = useMutation(api.subscriptions.clone)
  const removeMutation = useMutation(api.subscriptions.remove)
  const updatePaymentMutation = useMutation(api.payments.update)
  const removePaymentMutation = useMutation(api.payments.remove)
  const generateUploadUrl = useMutation(api.subscriptions.generateUploadUrl)

  const { primaryCurrency, rates } = usePrimaryCurrency()

  const [editName, setEditName] = useState("")
  const [editPrice, setEditPrice] = useState("")
  const [editCurrency, setEditCurrency] = useState("USD")
  const [editCycle, setEditCycle] = useState("monthly")
  const [editCategory, setEditCategory] = useState("entertainment")
  const [editIcon, setEditIcon] = useState<string | null>(null)
  const [editEndDate, setEditEndDate] = useState("")
  const [editAccount, setEditAccount] = useState("")
  const [editAccountId, setEditAccountId] = useState("")
  const [editWebsite, setEditWebsite] = useState("")
  const [editIsTrial, setEditIsTrial] = useState(false)
  const [editTrialEndDate, setEditTrialEndDate] = useState("")
  const [editCancelUrl, setEditCancelUrl] = useState("")
  const [editIsShared, setEditIsShared] = useState(false)
  const [editTotalPlanPrice, setEditTotalPlanPrice] = useState("")
  const [editTotalMembers, setEditTotalMembers] = useState("4")
  const [editPaymentMethodId, setEditPaymentMethodId] = useState("")
  const [editSplitMembers, setEditSplitMembers] = useState<
    Array<{ name: string; shareAmount: number; isPaid?: boolean }>
  >([])

  const [cancelUrlModalOpen, setCancelUrlModalOpen] = useState(false)
  const [tempCancelUrl, setTempCancelUrl] = useState("")
  const [savingCancelUrl, setSavingCancelUrl] = useState(false)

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
  const [confirmDeletePayment, setConfirmDeletePayment] = useState(false)

  const handleOpenEditPayment = (p: {
    _id: string
    name: string
    amount: number
    currency: string
    date: string
  }) => {
    setEditingPayment(p)
    setConfirmDeletePayment(false)
    setEditPaymentAmount(p.amount.toString())
    setEditPaymentCurrency(p.currency)
    setEditPaymentDate(p.date)
  }

  const handleSaveEditPayment = async () => {
    if (!editingPayment) return
    const parsedAmount = parseFloat(editPaymentAmount)
    if (isNaN(parsedAmount) || parsedAmount < 0) {
      toast.error("Enter a valid amount")
      return
    }
    if (!editPaymentDate) {
      toast.error("Select a date")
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
      toast.success("Payment updated")
      setEditingPayment(null)
    } catch {
      toast.error("Failed to update payment")
    } finally {
      setIsUpdatingPayment(false)
    }
  }

  const handleConfirmDeletePayment = async () => {
    if (!editingPayment) return
    setIsUpdatingPayment(true)
    try {
      await removePaymentMutation({
        id: editingPayment._id as Id<"payments">,
      })
      toast.success("Payment deleted")
      setConfirmDeletePayment(false)
      setEditingPayment(null)
    } catch {
      toast.error("Failed to delete payment")
    } finally {
      setIsUpdatingPayment(false)
    }
  }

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
    setEditAccountId(sub.accountId || "")
    setEditWebsite(sub.website || "")
    setEditIsTrial(!!sub.isTrial)
    setEditTrialEndDate(sub.trialEndDate || "")
    setEditCancelUrl(sub.cancelUrl || "")
    setEditIsShared(!!sub.isShared)
    setEditTotalPlanPrice(sub.totalPlanPrice?.toString() || "")
    setEditTotalMembers(sub.totalMembers?.toString() || "4")
    setEditPaymentMethodId(sub.paymentMethodId || "")
    setEditSplitMembers(sub.splitMembers ? [...sub.splitMembers] : [])
    setEditing(true)
  }

  const saveEdit = async () => {
    if (!sub || !subscriptionId) return
    try {
      await updateMutation({
        id: subscriptionId as Id<"subscriptions">,
        name: editName,
        price: parseFloat(editPrice || "0"),
        currency: editCurrency,
        cycle: editCycle,
        category: editCategory,
        icon: editIcon || sub.icon,
        endDate: editEndDate,
        account: editAccount,
        accountId: editAccountId ? (editAccountId as Id<"accounts">) : null,
        website: editWebsite,
        isTrial: editIsTrial,
        trialEndDate: editTrialEndDate,
        cancelUrl: editCancelUrl,
        isShared: editIsShared,
        totalPlanPrice: editTotalPlanPrice ? parseFloat(editTotalPlanPrice) : undefined,
        totalMembers: editTotalMembers ? parseInt(editTotalMembers) : undefined,
        paymentMethodId: editPaymentMethodId || "",
        splitMembers: editIsShared && editSplitMembers.length > 0 ? editSplitMembers : undefined,
      })
      toast.success("Bill updated")
      setEditing(false)
    } catch {
      toast.error("Failed to update bill")
    }
  }

  const handleSuspend = async () => {
    if (!subscriptionId || !sub) return
    try {
      await suspendMutation({ id: subscriptionId as Id<"subscriptions"> })
      toast.success(sub.isActive ? "Bill paused" : "Bill resumed")
    } catch {
      toast.error("Failed to update status")
    }
  }

  const handleClone = async () => {
    if (!subscriptionId) return
    try {
      const newId = await cloneMutation({ id: subscriptionId as Id<"subscriptions"> })
      toast.success("Bill duplicated")
      onSelectSubscription?.(newId)
    } catch {
      toast.error("Failed to duplicate bill")
    }
  }

  const handleDelete = async () => {
    if (!subscriptionId) return
    try {
      await removeMutation({ id: subscriptionId as Id<"subscriptions"> })
      toast.success("Bill deleted")
      onBack()
    } catch {
      toast.error("Failed to delete bill")
    }
  }

  const handleToggleMemberPaid = async (idx: number) => {
    if (!sub || !sub.splitMembers || !subscriptionId) return
    const updated = [...sub.splitMembers]
    updated[idx] = {
      ...updated[idx],
      isPaid: !updated[idx].isPaid,
    }
    await updateMutation({
      id: subscriptionId as Id<"subscriptions">,
      splitMembers: updated,
    })
    toast.success(`Updated ${updated[idx].name}`)
  }

  const handleCopyPaymentReminder = (member: { name: string; shareAmount: number }) => {
    const formattedAmount = `${getSymbol(sub?.currency || "USD")}${member.shareAmount}`
    const text = `Hey ${member.name}, your share for ${sub?.name || "this bill"} this month is ${formattedAmount}.`
    navigator.clipboard.writeText(text)
    toast.success(`Copied reminder for ${member.name}`)
  }

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !subscriptionId) return

    setUploadingReceipt(true)
    try {
      const postUrl = await generateUploadUrl()
      const result = await fetch(postUrl, {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      })
      const { storageId } = await result.json()

      await updateMutation({
        id: subscriptionId as Id<"subscriptions">,
        receiptStorageId: storageId,
        receiptFileName: file.name,
      })
      toast.success("Receipt uploaded")
    } catch {
      toast.error("Failed to upload receipt")
    } finally {
      setUploadingReceipt(false)
      if (e.target) e.target.value = ""
    }
  }

  const handleRemoveReceipt = async () => {
    if (!subscriptionId) return
    try {
      await updateMutation({
        id: subscriptionId as Id<"subscriptions">,
        receiptStorageId: undefined,
        receiptFileName: "",
      })
      toast.success("Receipt removed")
    } catch {
      toast.error("Failed to remove receipt")
    }
  }

  const handleOpenCancelUrlModal = () => {
    setTempCancelUrl(sub?.cancelUrl || "")
    setCancelUrlModalOpen(true)
  }

  const handleSaveCancelUrlModal = async () => {
    if (!sub || !subscriptionId) return
    setSavingCancelUrl(true)
    try {
      await updateMutation({
        id: subscriptionId as Id<"subscriptions">,
        cancelUrl: tempCancelUrl.trim(),
      })
      toast.success("Cancel link saved")
      setCancelUrlModalOpen(false)
    } catch {
      toast.error("Failed to save cancel link")
    } finally {
      setSavingCancelUrl(false)
    }
  }

  const openUrl = (url: string) => {
    const safe = safeHttpUrl(url)
    if (!safe) {
      toast.error("Invalid URL scheme")
      return
    }
    if (window.electronAPI?.openExternal) {
      window.electronAPI.openExternal(safe)
    } else {
      window.open(safe, "_blank", "noopener,noreferrer")
    }
  }

  if (sub === null) {
    return (
      <div className="mx-auto max-w-[880px] py-16 text-center">
        <p className="text-[13px] text-[var(--fg-muted)]">Bill not found</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={onBack}>
          Back to bills
        </Button>
      </div>
    )
  }

  if (!sub) {
    return <SubscriptionDetailSkeleton />
  }

  const linkedCard = paymentMethods?.find((pm) => pm._id === sub.paymentMethodId)
  const linkedAccount = accounts?.find((acc) => acc._id === sub.accountId)
  const priceHistory = sub.priceHistory || []
  const cycleLabel = sub.cycle.charAt(0).toUpperCase() + sub.cycle.slice(1)
  const statusLabel = sub.isActive === false ? "Canceled" : sub.isTrial ? "Trial" : "Active"
  const nextDate = sub.isTrial && sub.trialEndDate ? sub.trialEndDate : sub.nextBilling

  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-col gap-9 pb-16">
      <input
        ref={receiptInputRef}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        onChange={handleReceiptUpload}
      />

      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex cursor-pointer items-center gap-1 text-[12px] text-[var(--fg-muted)] transition-colors hover:text-[var(--fg)]"
        >
          <ChevronLeft className="size-3.5" strokeWidth={1.5} />
          <span>Bills</span>
        </button>
      </div>

      <section className="flex flex-col gap-2.5">
        <h1 className="page-title">{sub.name}</h1>
        <div className="balance-lg">
          {formatCurrencyAmount(sub.price, sub.currency)}
        </div>
        <div className="mono flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[var(--fg-muted)]">
          <span>{cycleLabel}</span>
          <span>{sub.isActive === false ? "Canceled" : `Next ${nextDate}`}</span>
          <span>{statusLabel}</span>
        </div>
      </section>

      <section className="focal-slab flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <Button onClick={() => setRecordPaymentOpen(true)}>
          Mark paid
        </Button>

        <div className="flex flex-wrap items-center gap-5">
          <button
            type="button"
            onClick={editing ? () => setEditing(false) : startEditing}
            className="cursor-pointer text-[12px] text-[var(--pigment-fg)] hover:opacity-80"
          >
            {editing ? "Done" : "Edit"}
          </button>
          <button
            type="button"
            onClick={handleSuspend}
            className="cursor-pointer text-[12px] text-[var(--pigment-fg)] hover:opacity-80"
          >
            {sub.isActive === false ? "Resume" : "Pause"}
          </button>
          <button
            type="button"
            onClick={sub.cancelUrl ? () => openUrl(sub.cancelUrl!) : handleOpenCancelUrlModal}
            className="inline-flex cursor-pointer items-center gap-1 text-[12px] text-[var(--pigment-fg)] hover:opacity-80"
          >
            <span>Cancel URL</span>
            {sub.cancelUrl && <ExternalLink className="size-3" strokeWidth={1.5} />}
          </button>
        </div>
      </section>

      {editing && (
        <section className="surface-inset flex flex-col gap-4 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Name</span>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="bg-[var(--surface)]"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Amount</span>
              <Input
                type="text"
                inputMode="decimal"
                value={editPrice}
                onChange={(e) => setEditPrice(e.target.value)}
                className="mono bg-[var(--surface)]"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Currency</span>
              <select
                value={editCurrency}
                onChange={(e) => setEditCurrency(e.target.value)}
                className="flex h-9 w-full rounded-[6px] border-0 bg-[var(--surface)] px-3 text-[13px] text-[var(--fg)]"
              >
                {currencies.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.value}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Cycle</span>
              <select
                value={editCycle}
                onChange={(e) => setEditCycle(e.target.value)}
                className="flex h-9 w-full rounded-[6px] border-0 bg-[var(--surface)] px-3 text-[13px] text-[var(--fg)]"
              >
                {billingCycles.map((bc) => (
                  <option key={bc.value} value={bc.value}>
                    {bc.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Category</span>
              <select
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
                className="flex h-9 w-full rounded-[6px] border-0 bg-[var(--surface)] px-3 text-[13px] text-[var(--fg)]"
              >
                {categories
                  .filter((c) => c.value !== "all")
                  .map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Account</span>
              <select
                value={editAccountId}
                onChange={(e) => setEditAccountId(e.target.value)}
                className="flex h-9 w-full rounded-[6px] border-0 bg-[var(--surface)] px-3 text-[13px] text-[var(--fg)]"
              >
                <option value="">Default</option>
                {accounts
                  ?.filter((a) => !a.isArchived)
                  .map((acc) => (
                    <option key={acc._id} value={acc._id}>
                      {acc.name}
                    </option>
                  ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Card</span>
              <select
                value={editPaymentMethodId}
                onChange={(e) => setEditPaymentMethodId(e.target.value)}
                className="flex h-9 w-full rounded-[6px] border-0 bg-[var(--surface)] px-3 text-[13px] text-[var(--fg)]"
              >
                <option value="">None</option>
                {paymentMethods?.map((pm) => (
                  <option key={pm._id} value={pm._id}>
                    {pm.name}
                    {pm.last4 ? ` ${pm.last4}` : ""}
                    {isCardExpired(pm.expiryMonth, pm.expiryYear) ? " expired" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Cancel URL</span>
              <Input
                value={editCancelUrl}
                onChange={(e) => setEditCancelUrl(e.target.value)}
                placeholder="https://service.com/cancel"
                className="bg-[var(--surface)]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button variant="signal" size="sm" onClick={saveEdit}>
              Save changes
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setIconOpen(true)}>
              Change icon
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </section>
      )}

      <section className="flex flex-col">
        <div className="zen-row-compact">
          <span className="text-[var(--fg-muted)]">Account</span>
          <span className="mono text-[var(--fg)]">
            {linkedAccount ? linkedAccount.name : sub.account || "None"}
          </span>
        </div>
        <div className="zen-row-compact">
          <span className="text-[var(--fg-muted)]">Card</span>
          <span className="mono text-[var(--fg)]">
            {linkedCard ? `${linkedCard.name}${linkedCard.last4 ? ` ${linkedCard.last4}` : ""}` : "None"}
          </span>
        </div>
        <div className="zen-row-compact">
          <span className="text-[var(--fg-muted)]">Category</span>
          <span className="capitalize text-[var(--fg)]">{sub.category}</span>
        </div>
        <div className="zen-row-compact">
          <span className="text-[var(--fg-muted)]">Cancel URL</span>
          <button
            type="button"
            onClick={handleOpenCancelUrlModal}
            className="mono cursor-pointer truncate max-w-[320px] text-[12px] text-[var(--fg-muted)] transition-colors hover:text-[var(--fg)]"
          >
            {sub.cancelUrl || "Set link"}
          </button>
        </div>
      </section>

      {sub.isShared && sub.splitMembers && sub.splitMembers.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="label">Shared with</h2>
          <div className="flex flex-col">
            {sub.splitMembers.map(
              (
                member: { name: string; shareAmount: number; isPaid?: boolean },
                idx: number
              ) => (
                <div key={idx} className="zen-row-compact">
                  <button
                    type="button"
                    onClick={() => handleToggleMemberPaid(idx)}
                    className="flex cursor-pointer items-center gap-3 text-left"
                  >
                    <span
                      role="checkbox"
                      aria-checked={!!member.isPaid}
                      className={cn(
                        "flex size-[18px] shrink-0 items-center justify-center rounded-[4px] transition-colors",
                        member.isPaid
                          ? "bg-[var(--signal)] text-[var(--signal-fg)]"
                          : "bg-[var(--surface)] text-transparent"
                      )}
                    >
                      <Check className="size-3" strokeWidth={2} />
                    </span>
                    <span className={cn("text-[13px]", member.isPaid ? "text-[var(--fg-subtle)]" : "text-[var(--fg)]")}>
                      {member.name}
                    </span>
                  </button>

                  <div className="flex items-center gap-4">
                    <span className={cn("mono text-[12px]", member.isPaid ? "text-[var(--fg-subtle)]" : "text-[var(--fg)]")}>
                      {getSymbol(sub.currency)}{member.shareAmount} {member.isPaid ? "Paid" : "Open"}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyPaymentReminder(member)}
                      className="cursor-pointer text-[12px] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                    >
                      Copy
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="label">History</h2>
        {subPayments && subPayments.length > 0 ? (
          <div className="flex flex-col">
            {subPayments.map((p) => (
              <button
                key={p._id}
                type="button"
                onClick={() => handleOpenEditPayment(p)}
                className="zen-row-compact zen-row-hover cursor-pointer"
              >
                <span className="mono text-[12px] text-[var(--fg-muted)]">
                  {format(new Date(p.date), "yyyy-MM-dd")}
                </span>
                <span className="mono text-[13px] text-[var(--fg)]">
                  {convertAndFormat(p.amount, p.currency, primaryCurrency, rates)}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="py-2 text-[13px] text-[var(--fg-subtle)]">
            No payments recorded
          </p>
        )}
      </section>

      {showMore && (
        <section className="flex flex-col gap-4 border-t border-[var(--border-subtle)] pt-6">
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={handleClone}
              className="cursor-pointer text-[12px] text-[var(--fg-muted)] hover:text-[var(--fg)]"
            >
              Duplicate bill
            </button>
            <button
              type="button"
              onClick={() => receiptInputRef.current?.click()}
              disabled={uploadingReceipt}
              className="cursor-pointer text-[12px] text-[var(--fg-muted)] hover:text-[var(--fg)]"
            >
              {uploadingReceipt ? "Uploading" : sub.receiptStorageId ? "Replace receipt" : "Upload receipt"}
            </button>
            {sub.receiptUrl && (
              <>
                <button
                  type="button"
                  onClick={() => openUrl(sub.receiptUrl!)}
                  className="cursor-pointer text-[12px] text-[var(--fg)] hover:opacity-80"
                >
                  Open {sub.receiptFileName || "receipt"}
                </button>
                <button
                  type="button"
                  onClick={handleRemoveReceipt}
                  className="cursor-pointer text-[12px] text-[var(--err)] hover:opacity-80"
                >
                  Remove receipt
                </button>
              </>
            )}
          </div>

          {priceHistory.length > 0 && (
            <div className="flex flex-col gap-1">
              <h3 className="label">Price history</h3>
              {priceHistory.map((ph: { price: number; currency: string; changedAt: string }, idx: number) => (
                <div key={idx} className="zen-row-compact">
                  <span className="mono text-[12px] text-[var(--fg-muted)]">
                    {format(new Date(ph.changedAt), "yyyy-MM-dd")}
                  </span>
                  <span className="mono text-[12px] text-[var(--fg)]">
                    {formatCurrencyAmount(ph.price, ph.currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
        {deleteConfirm ? (
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleDelete}
              className="cursor-pointer text-[12px] font-medium text-[var(--err)] hover:opacity-80"
            >
              Confirm delete
            </button>
            <button
              type="button"
              onClick={() => setDeleteConfirm(false)}
              className="cursor-pointer text-[12px] text-[var(--fg-muted)] hover:text-[var(--fg)]"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setDeleteConfirm(true)}
            className="cursor-pointer text-[12px] text-[var(--err)] hover:opacity-80"
          >
            Delete bill
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowMore((prev) => !prev)}
          className="cursor-pointer text-[12px] text-[var(--fg-subtle)] hover:text-[var(--fg-muted)]"
        >
          {showMore ? "Hide more" : "More"}
        </button>
      </div>

      <Dialog open={cancelUrlModalOpen} onOpenChange={setCancelUrlModalOpen}>
        <DialogContent className="max-w-sm" onClose={() => setCancelUrlModalOpen(false)}>
          <DialogHeader>
            <DialogTitle>Cancel URL</DialogTitle>
            <DialogDescription>
              Direct billing or cancel page for {sub.name}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <Input
              placeholder="https://service.com/account/cancel"
              value={tempCancelUrl}
              onChange={(e) => setTempCancelUrl(e.target.value)}
              autoFocus
            />
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" size="sm" onClick={() => setCancelUrlModalOpen(false)}>
                Cancel
              </Button>
              <Button size="sm" onClick={handleSaveCancelUrlModal} disabled={savingCancelUrl}>
                {savingCancelUrl ? "Saving" : "Save"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingPayment} onOpenChange={(open) => !open && setEditingPayment(null)}>
        <DialogContent className="max-w-sm" onClose={() => setEditingPayment(null)}>
          <DialogHeader>
            <DialogTitle>Edit payment</DialogTitle>
            <DialogDescription>{editingPayment?.name}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] text-[var(--fg-muted)]">Amount</span>
                <Input
                  type="text"
                  inputMode="decimal"
                  value={editPaymentAmount}
                  onChange={(e) => setEditPaymentAmount(e.target.value)}
                  className="mono"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] text-[var(--fg-muted)]">Currency</span>
                <select
                  value={editPaymentCurrency}
                  onChange={(e) => setEditPaymentCurrency(e.target.value)}
                  className="flex h-9 w-full rounded-[6px] border-0 bg-[var(--bg-well)] px-3 text-[13px] text-[var(--fg)]"
                >
                  {currencies.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.value}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Date</span>
              <Input
                type="date"
                value={editPaymentDate}
                onChange={(e) => setEditPaymentDate(e.target.value)}
                className="mono"
              />
            </label>
            <div className="flex items-center justify-between gap-2 pt-2">
              <div className="flex items-center gap-2">
                <Button size="sm" onClick={handleSaveEditPayment} disabled={isUpdatingPayment}>
                  {isUpdatingPayment ? "Saving" : "Save"}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setEditingPayment(null)}>
                  Cancel
                </Button>
              </div>
              {confirmDeletePayment ? (
                <button
                  type="button"
                  onClick={handleConfirmDeletePayment}
                  disabled={isUpdatingPayment}
                  className="cursor-pointer text-[12px] font-medium text-[var(--err)]"
                >
                  Confirm
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeletePayment(true)}
                  className="cursor-pointer text-[12px] text-[var(--err)]"
                >
                  Delete
                </button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <IconPicker
        selected={editIcon}
        onSelect={(icon) => setEditIcon(icon)}
        open={iconOpen}
        onClose={() => setIconOpen(false)}
        defaultDomain={editWebsite || editName || sub.website || sub.name}
      />

      <RecordPaymentDialog
        open={recordPaymentOpen}
        onOpenChange={setRecordPaymentOpen}
        subscription={sub ? { ...sub, _id: sub._id } : null}
        rates={rates}
      />
    </div>
  )
}
