"use client"

import React, { useState, useMemo } from "react"
import { useQuery, useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { convertCurrency, formatCurrencyAmount } from "@/lib/currency"
import { toast } from "sonner"

export interface ReimbursementMember {
  index: number
  name: string
  shareAmount: number
}

export interface ReimbursementSubscription {
  _id: Id<"subscriptions">
  name: string
  currency: string
  icon?: string
  color?: string
  accountId?: Id<"accounts">
  splitMembers?: Array<{
    name: string
    shareAmount: number
    isPaid?: boolean
  }>
}

export interface RecordReimbursementDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  member: ReimbursementMember | null
  subscription: ReimbursementSubscription | null
  rates?: Record<string, number>
  onSuccess?: () => void
}

interface AccountItem {
  _id: string
  name: string
  type: string
  balance: number
  currency: string
  isArchived?: boolean
}

function RecordReimbursementForm({
  member,
  subscription,
  activeAccounts,
  rates,
  onClose,
  onSuccess,
}: {
  member: ReimbursementMember
  subscription: ReimbursementSubscription
  activeAccounts: AccountItem[]
  rates?: Record<string, number>
  onClose: () => void
  onSuccess?: () => void
}) {
  const createTransactionMutation = useMutation(api.transactions.create)
  const updateSubscriptionMutation = useMutation(api.subscriptions.update)

  const defaultAccountId = useMemo(() => {
    if (
      subscription.accountId &&
      activeAccounts.some((a) => a._id === subscription.accountId)
    ) {
      return subscription.accountId
    }
    return activeAccounts.length > 0 ? activeAccounts[0]._id : ""
  }, [subscription.accountId, activeAccounts])

  const [amount, setAmount] = useState(() => member.shareAmount.toString())
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0])
  const [accountId, setAccountId] = useState(defaultAccountId)
  const [note, setNote] = useState(
    () => `${member.name} share for ${subscription.name}`
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  const selectedAccount = activeAccounts.find((a) => a._id === accountId)
  const parsedAmount = parseFloat(amount || "0")
  const convertedAccountAmount =
    selectedAccount && selectedAccount.currency !== subscription.currency
      ? convertCurrency(
          parsedAmount,
          subscription.currency,
          selectedAccount.currency,
          rates
        )
      : parsedAmount

  const handleRecordIncome = async (e: React.FormEvent) => {
    e.preventDefault()
    const numAmount = parseFloat(amount)
    if (isNaN(numAmount) || numAmount <= 0) {
      toast.error("Enter a valid amount")
      return
    }
    if (!date) {
      toast.error("Select a date")
      return
    }

    setIsSubmitting(true)
    try {
      const isConverted = Boolean(
        selectedAccount && selectedAccount.currency !== subscription.currency
      )
      const finalAmount = isConverted
        ? Math.round(convertedAccountAmount * 100) / 100
        : numAmount
      const finalCurrency =
        isConverted && selectedAccount
          ? selectedAccount.currency
          : subscription.currency

      await createTransactionMutation({
        type: "income",
        amount: finalAmount,
        currency: finalCurrency,
        category: "other-income",
        date,
        note: note.trim() || undefined,
        accountId: accountId ? (accountId as Id<"accounts">) : undefined,
        subscriptionId: subscription._id,
        icon: "Plus",
        color: "#86bf96",
      })

      const currentMembers = subscription.splitMembers
        ? [...subscription.splitMembers]
        : []
      const updatedMembers = currentMembers.map((m, idx) => ({
        name: m.name,
        shareAmount: m.shareAmount,
        isPaid: idx === member.index ? true : Boolean(m.isPaid),
      }))

      await updateSubscriptionMutation({
        id: subscription._id,
        splitMembers: updatedMembers,
      })

      toast.success(`Marked ${member.name} paid`)
      onClose()
      onSuccess?.()
    } catch {
      toast.error("Failed to record reimbursement")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleMarkPaidOnly = async () => {
    setIsSubmitting(true)
    try {
      const currentMembers = subscription.splitMembers
        ? [...subscription.splitMembers]
        : []
      const updatedMembers = currentMembers.map((m, idx) => ({
        name: m.name,
        shareAmount: m.shareAmount,
        isPaid: idx === member.index ? true : Boolean(m.isPaid),
      }))

      await updateSubscriptionMutation({
        id: subscription._id,
        splitMembers: updatedMembers,
      })

      toast.success(`Marked ${member.name} paid`)
      onClose()
      onSuccess?.()
    } catch {
      toast.error("Failed to mark paid")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleRecordIncome} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] text-fg-muted">
            Amount {subscription.currency}
          </span>
          <Input
            type="number"
            step="0.01"
            min="0"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="numeral"
            required
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] text-fg-muted">Date</span>
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="numeral"
            required
          />
        </label>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-[12px] text-fg-muted">Deposit to account</span>
        <select
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
          className="flex h-[38px] w-full rounded-[6px] border-0 bg-bg-well px-3 text-[13px] text-fg"
        >
          {activeAccounts.length === 0 ? (
            <option value="">No accounts</option>
          ) : (
            <>
              {activeAccounts.map((acc) => (
                <option key={acc._id} value={acc._id}>
                  {acc.name}, {formatCurrencyAmount(acc.balance, acc.currency)}
                </option>
              ))}
              <option value="">None</option>
            </>
          )}
        </select>
        {selectedAccount && selectedAccount.currency !== subscription.currency && (
          <span className="numeral text-[11px] text-fg-muted">
            Deposits{" "}
            {formatCurrencyAmount(
              convertedAccountAmount,
              selectedAccount.currency
            )}{" "}
            into {selectedAccount.name}
          </span>
        )}
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-[12px] text-fg-muted">Note</span>
        <Input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={`${member.name} share`}
        />
      </label>

      <DialogFooter className="gap-2 pt-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={handleMarkPaidOnly}
          disabled={isSubmitting}
        >
          {isSubmitting ? "Saving..." : "Mark paid only"}
        </Button>
        <Button type="submit" size="sm" disabled={isSubmitting || !amount || !date}>
          {isSubmitting ? "Saving..." : "Record income"}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function RecordReimbursementDialog({
  open,
  onOpenChange,
  member,
  subscription,
  rates,
  onSuccess,
}: RecordReimbursementDialogProps) {
  const accounts = useQuery(api.accounts.list, {})
  const activeAccounts = useMemo(() => {
    return ((accounts as AccountItem[] | undefined)?.filter(
      (a) => !a.isArchived
    ) || []) as AccountItem[]
  }, [accounts])

  if (!member || !subscription) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle>Record reimbursement</DialogTitle>
          <DialogDescription>
            {member.name},{" "}
            <span className="numeral">
              {formatCurrencyAmount(member.shareAmount, subscription.currency)}
            </span>{" "}
            for {subscription.name}
          </DialogDescription>
        </DialogHeader>

        {open && (
          <RecordReimbursementForm
            key={`${subscription._id}-${member.index}-${open}`}
            member={member}
            subscription={subscription}
            activeAccounts={activeAccounts}
            rates={rates}
            onClose={() => onOpenChange(false)}
            onSuccess={onSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
