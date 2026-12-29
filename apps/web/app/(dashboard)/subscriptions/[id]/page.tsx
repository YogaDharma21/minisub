"use client"

import { use, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useQuery, useMutation } from "convex/react"
import { useAuth } from "@clerk/nextjs"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { Check, ChevronLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { toast } from "sonner"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { cn, isCardExpired } from "@/lib/utils"
import { categories, currencies, billingCycles } from "@/lib/constants"
import { format } from "date-fns"
import { convertAndFormat, formatCurrencyAmount } from "@/lib/currency"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { SubscriptionDetailSkeleton } from "@/components/subscription-detail-skeleton"
import { RecordPaymentDialog } from "@/components/record-payment-dialog"
import { CancellationGuideDialog } from "@/components/cancellation-guide-dialog"
import {
  RecordReimbursementDialog,
  ReimbursementMember,
} from "@/components/record-reimbursement-dialog"

function safeHttpUrl(raw?: string | null): string | null {
  if (!raw) return null
  try {
    const u = new URL(raw)
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null
  } catch {
    return null
  }
}

export default function SubscriptionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const router = useRouter()
  const { isSignedIn } = useAuth()
  const [editing, setEditing] = useState(false)
  const [recordPaymentOpen, setRecordPaymentOpen] = useState(false)
  const [cancellationGuideOpen, setCancellationGuideOpen] = useState(false)
  const [reimbursementMember, setReimbursementMember] =
    useState<ReimbursementMember | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState(false)

  const sub = useQuery(
    api.subscriptions.get,
    id ? { id: id as Id<"subscriptions"> } : "skip"
  )
  useDocumentTitle(sub?.name ?? "Bill")
  const subPayments = useQuery(
    api.payments.listBySubscription,
    isSignedIn && id ? { subscriptionId: id as Id<"subscriptions"> } : "skip"
  )
  const paymentMethods = useQuery(
    api.paymentMethods.list,
    isSignedIn ? {} : "skip"
  ) as
    | Array<{
        _id: string
        name: string
        type: string
        last4?: string
        expiryMonth?: number
        expiryYear?: number
      }>
    | undefined
  const accounts = useQuery(api.accounts.list, isSignedIn ? {} : "skip") as
    | Array<{
        _id: string
        name: string
        type: string
        balance: number
        currency: string
        isArchived?: boolean
      }>
    | undefined

  const updateMutation = useMutation(api.subscriptions.update)
  const suspendMutation = useMutation(api.subscriptions.suspend)
  const removeMutation = useMutation(api.subscriptions.remove)
  const updatePaymentMutation = useMutation(api.payments.update)
  const removePaymentMutation = useMutation(api.payments.remove)

  const { primaryCurrency, rates } = usePrimaryCurrency()

  const [editName, setEditName] = useState("")
  const [editPrice, setEditPrice] = useState("")
  const [editCurrency, setEditCurrency] = useState("USD")
  const [editCycle, setEditCycle] = useState("monthly")
  const [editCategory, setEditCategory] = useState("entertainment")
  const [editAccountId, setEditAccountId] = useState("")
  const [editPaymentMethodId, setEditPaymentMethodId] = useState("")
  const [editCancelUrl, setEditCancelUrl] = useState("")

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

  const [deletingPayment, setDeletingPayment] = useState<{
    _id: string
    name: string
    amount: number
    currency: string
    date: string
  } | null>(null)
  const [isDeletingPayment, setIsDeletingPayment] = useState(false)

  const startEditing = () => {
    if (!sub) return
    setEditName(sub.name)
    setEditPrice(sub.price.toString())
    setEditCurrency(sub.currency)
    setEditCycle(sub.cycle)
    setEditCategory(sub.category)
    setEditAccountId(sub.accountId || "")
    setEditPaymentMethodId(sub.paymentMethodId || "")
    setEditCancelUrl(sub.cancelUrl || "")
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
        accountId: editAccountId ? (editAccountId as Id<"accounts">) : null,
        paymentMethodId: editPaymentMethodId || "",
        cancelUrl: editCancelUrl,
      })
      toast.success("Bill updated")
      setEditing(false)
    } catch {
      toast.error("Failed to update bill")
    }
  }

  const handleSuspend = async () => {
    if (!id || !sub) return
    try {
      await suspendMutation({ id: id as Id<"subscriptions"> })
      toast.success(sub.isActive ? "Bill paused" : "Bill resumed")
    } catch {
      toast.error("Failed to update status")
    }
  }

  const handleDelete = async () => {
    if (!id) return
    try {
      await removeMutation({ id: id as Id<"subscriptions"> })
      toast.success("Bill deleted")
      router.push("/subscriptions")
    } catch {
      toast.error("Failed to delete bill")
    }
  }

  const handleToggleMemberPaid = async (idx: number) => {
    if (!sub || !sub.splitMembers || !id) return
    const member = sub.splitMembers[idx]
    if (!member) return
    if (member.isPaid) {
      const updated = [...sub.splitMembers]
      updated[idx] = { ...updated[idx], isPaid: false }
      try {
        await updateMutation({
          id: id as Id<"subscriptions">,
          splitMembers: updated,
        })
        toast.success(`Marked ${member.name} unpaid`)
      } catch {
        toast.error("Failed to update split member")
      }
    } else {
      setReimbursementMember({
        index: idx,
        name: member.name,
        shareAmount: member.shareAmount,
      })
    }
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
    if (!deletingPayment) return
    setIsDeletingPayment(true)
    try {
      await removePaymentMutation({
        id: deletingPayment._id as Id<"payments">,
      })
      toast.success("Payment deleted")
      setDeletingPayment(null)
    } catch {
      toast.error("Failed to delete payment")
    } finally {
      setIsDeletingPayment(false)
    }
  }

  useEffect(() => {
    if (sub === null) {
      router.replace("/subscriptions")
    }
  }, [sub, router])

  if (sub === null) {
    return null
  }

  if (!sub) {
    return <SubscriptionDetailSkeleton />
  }

  const linkedCard = paymentMethods?.find((pm) => pm._id === sub.paymentMethodId)
  const linkedAccount = accounts?.find((acc) => acc._id === sub.accountId)
  const cycleLabel = sub.cycle
    ? sub.cycle.charAt(0).toUpperCase() + sub.cycle.slice(1)
    : "Monthly"
  const nextBillingDate = new Date(sub.nextBilling)
  const nextDateLabel = sub.isActive
    ? Number.isNaN(nextBillingDate.getTime())
      ? sub.nextBilling || "Unknown"
      : format(nextBillingDate, "yyyy-MM-dd")
    : "Canceled"
  const safeCancelUrl = safeHttpUrl(sub.cancelUrl)

  return (
    <div className="flex flex-col gap-9">
      <div>
        <Link
          href="/subscriptions"
          className="inline-flex min-h-[28px] items-center gap-1 text-[12px] text-fg-muted transition-colors hover:text-fg"
        >
          <ChevronLeft className="size-3.5" />
          <span>Bills</span>
        </Link>
      </div>

      {/* Header metric */}
      <section className="flex flex-col gap-2.5">
        <h1 className="page-title text-fg">{sub.name}</h1>
        <p className="numeral text-[clamp(24px,3vw,32px)] font-normal leading-[1.1] tracking-[-0.025em] text-fg">
          {convertAndFormat(sub.price, sub.currency, primaryCurrency, rates)}
        </p>
        <div className="numeral flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-fg-muted">
          <span>{cycleLabel}</span>
          <span>{sub.isActive ? `Next ${nextDateLabel}` : "Canceled"}</span>
          {sub.isTrial && <span>Trial</span>}
        </div>
      </section>

      {/* Single flat #506384 action slab */}
      <section className="focal-strip flex-row flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setRecordPaymentOpen(true)}
          className="inline-flex min-h-[36px] items-center justify-center rounded-[6px] bg-stone px-3.5 text-[12px] font-semibold text-stone-fg transition-all hover:brightness-105"
        >
          Mark paid
        </button>

        <div className="flex flex-wrap items-center gap-5 text-[12px] text-pigment-fg">
          <button
            type="button"
            onClick={() => (editing ? setEditing(false) : startEditing())}
            className="transition-opacity hover:opacity-80"
          >
            {editing ? "Done" : "Edit"}
          </button>
          <button
            type="button"
            onClick={handleSuspend}
            className="transition-opacity hover:opacity-80"
          >
            {sub.isActive ? "Pause" : "Resume"}
          </button>
          <button
            type="button"
            onClick={() => setCancellationGuideOpen(true)}
            className="transition-opacity hover:opacity-80"
          >
            How to cancel
          </button>
        </div>
      </section>

      {editing && (
        <section className="flex flex-col gap-3 rounded-[6px] bg-bg-well p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-fg-muted">Name</span>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="bg-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-fg-muted">Price</span>
              <Input
                type="number"
                step="0.01"
                inputMode="decimal"
                value={editPrice}
                onChange={(e) => setEditPrice(e.target.value)}
                className="numeral bg-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-fg-muted">Currency</span>
              <select
                value={editCurrency}
                onChange={(e) => setEditCurrency(e.target.value)}
                className="flex h-9 w-full rounded-[6px] border-0 bg-surface px-3 text-[13px] text-fg"
              >
                {currencies.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-fg-muted">Cycle</span>
              <select
                value={editCycle}
                onChange={(e) => setEditCycle(e.target.value)}
                className="flex h-9 w-full rounded-[6px] border-0 bg-surface px-3 text-[13px] text-fg"
              >
                {billingCycles.map((bc) => (
                  <option key={bc.value} value={bc.value}>
                    {bc.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-fg-muted">Category</span>
              <select
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
                className="flex h-9 w-full rounded-[6px] border-0 bg-surface px-3 text-[13px] text-fg"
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
              <span className="text-[12px] text-fg-muted">Account</span>
              <select
                value={editAccountId}
                onChange={(e) => setEditAccountId(e.target.value)}
                className="flex h-9 w-full rounded-[6px] border-0 bg-surface px-3 text-[13px] text-fg"
              >
                <option value="">None</option>
                {accounts
                  ?.filter((a) => !a.isArchived)
                  .map((acc) => (
                    <option key={acc._id} value={acc._id}>
                      {acc.name}
                    </option>
                  ))}
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] text-fg-muted">Card</span>
            <select
              value={editPaymentMethodId}
              onChange={(e) => setEditPaymentMethodId(e.target.value)}
              className="flex h-9 w-full rounded-[6px] border-0 bg-surface px-3 text-[13px] text-fg"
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
            <span className="text-[12px] text-fg-muted">Cancel URL</span>
            <Input
              value={editCancelUrl}
              onChange={(e) => setEditCancelUrl(e.target.value)}
              placeholder="https://example.com/cancel"
              className="bg-surface"
            />
          </label>
          <div className="pt-1">
            <Button size="sm" onClick={saveEdit}>
              Save changes
            </Button>
          </div>
        </section>
      )}

      {/* Key-value hairline rows */}
      <section className="flex flex-col">
        <div className="zen-row min-h-[46px] py-2.5">
          <span className="text-fg-muted">Account</span>
          <span className="numeral text-fg">
            {linkedAccount ? linkedAccount.name : sub.account || "None"}
          </span>
        </div>
        <div className="zen-row min-h-[46px] py-2.5">
          <span className="text-fg-muted">Card</span>
          <span className="numeral text-fg">
            {linkedCard
              ? `${linkedCard.name}${linkedCard.last4 ? ` ${linkedCard.last4}` : ""}`
              : "None"}
          </span>
        </div>
        <div className="zen-row min-h-[46px] py-2.5">
          <span className="text-fg-muted">Category</span>
          <span className="capitalize text-fg">{sub.category}</span>
        </div>
        <div className="zen-row min-h-[46px] py-2.5 gap-4">
          <span className="shrink-0 text-fg-muted">Cancel URL</span>
          {sub.cancelUrl ? (
            safeCancelUrl ? (
              <a
                href={safeCancelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="numeral truncate text-[12px] text-fg-muted transition-colors hover:text-fg"
              >
                {sub.cancelUrl}
              </a>
            ) : (
              <span className="numeral truncate text-[12px] text-fg-subtle">
                {sub.cancelUrl}
              </span>
            )
          ) : (
            <span className="text-[12px] text-fg-subtle">Not set</span>
          )}
        </div>
      </section>

      {/* SplitKeep checklist */}
      {sub.isShared && sub.splitMembers && sub.splitMembers.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="label">Shared with</h2>
          <div className="flex flex-col">
            {sub.splitMembers.map((member, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleToggleMemberPaid(idx)}
                className="zen-row zen-row-click min-h-[46px] py-2.5"
              >
                <span className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "inline-flex size-[18px] shrink-0 items-center justify-center rounded-[4px] transition-colors",
                      member.isPaid
                        ? "bg-signal text-signal-fg"
                        : "bg-surface text-transparent"
                    )}
                  >
                    <Check className="size-3" />
                  </span>
                  <span className="text-[14px] text-fg">{member.name}</span>
                </span>
                <span
                  className={cn(
                    "numeral whitespace-nowrap text-[13px]",
                    member.isPaid ? "text-fg-subtle" : "text-fg"
                  )}
                >
                  {formatCurrencyAmount(member.shareAmount, sub.currency)}{" "}
                  {member.isPaid ? "Paid" : "Open"}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Payment history */}
      <section className="flex flex-col gap-3">
        <h2 className="label">History</h2>
        {subPayments && subPayments.length > 0 ? (
          <div className="flex flex-col">
            {subPayments.map((p) => (
              <div
                key={p._id}
                className="zen-row min-h-[46px] py-2.5 flex-wrap"
              >
                <span className="numeral text-[13px] text-fg-muted">
                  {format(new Date(p.date), "yyyy-MM-dd")}
                </span>
                <div className="flex items-center gap-4">
                  <span className="numeral whitespace-nowrap text-[13px] text-fg">
                    {convertAndFormat(
                      p.amount,
                      p.currency,
                      primaryCurrency,
                      rates
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleOpenEditPayment(p)}
                    className="text-[12px] text-fg-muted transition-colors hover:text-fg"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingPayment(p)}
                    className="text-[12px] text-err transition-opacity hover:opacity-80"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-2 text-[13px] text-fg-subtle">
            No payments recorded.
          </p>
        )}
      </section>

      {/* Muted delete confirm */}
      <div className="pt-2">
        {deleteConfirm ? (
          <div className="flex items-center gap-4 text-[12px]">
            <button
              type="button"
              onClick={handleDelete}
              className="text-err transition-opacity hover:opacity-80"
            >
              Confirm delete
            </button>
            <button
              type="button"
              onClick={() => setDeleteConfirm(false)}
              className="text-fg-muted transition-colors hover:text-fg"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setDeleteConfirm(true)}
            className="text-[12px] text-err transition-opacity hover:opacity-80"
          >
            Delete bill
          </button>
        )}
      </div>

      {/* Edit payment dialog */}
      <Dialog
        open={!!editingPayment}
        onOpenChange={(open) => !open && setEditingPayment(null)}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader className="text-left">
            <DialogTitle>Edit payment</DialogTitle>
            <DialogDescription>
              Update details for {editingPayment?.name}.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 py-1">
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] text-fg-muted">Amount</span>
                <Input
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  value={editPaymentAmount}
                  onChange={(e) => setEditPaymentAmount(e.target.value)}
                  className="numeral"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] text-fg-muted">Currency</span>
                <select
                  value={editPaymentCurrency}
                  onChange={(e) => setEditPaymentCurrency(e.target.value)}
                  className="flex h-9 w-full rounded-[6px] border-0 bg-bg-well px-3 text-[13px] text-fg"
                >
                  {currencies.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-fg-muted">Date</span>
              <Input
                type="date"
                value={editPaymentDate}
                onChange={(e) => setEditPaymentDate(e.target.value)}
                className="numeral"
              />
            </label>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditingPayment(null)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSaveEditPayment}
              disabled={isUpdatingPayment}
            >
              {isUpdatingPayment ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete payment dialog */}
      <Dialog
        open={!!deletingPayment}
        onOpenChange={(open) => !open && setDeletingPayment(null)}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader className="text-left">
            <DialogTitle>Delete payment</DialogTitle>
            <DialogDescription>
              Remove {deletingPayment?.amount} {deletingPayment?.currency} on{" "}
              {deletingPayment?.date}.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeletingPayment(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleConfirmDeletePayment}
              disabled={isDeletingPayment}
            >
              {isDeletingPayment ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <RecordPaymentDialog
        open={recordPaymentOpen}
        onOpenChange={setRecordPaymentOpen}
        subscription={{ ...sub, _id: sub._id }}
        rates={rates}
      />

      <CancellationGuideDialog
        open={cancellationGuideOpen}
        onOpenChange={setCancellationGuideOpen}
        subscriptionName={sub.name}
        customCancelUrl={sub.cancelUrl}
      />

      <RecordReimbursementDialog
        open={Boolean(reimbursementMember)}
        onOpenChange={(open) => !open && setReimbursementMember(null)}
        member={reimbursementMember}
        subscription={sub}
        rates={rates}
      />
    </div>
  )
}
