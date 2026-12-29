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
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

export interface RecordPaymentTarget {
  _id: string
  name: string
  price: number
  currency: string
  cycle?: string
  accountId?: string
  icon?: string
  color?: string
  nextBilling?: string
  lastPaymentDate?: string
}

interface RecordPaymentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  subscription: RecordPaymentTarget | null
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

function RecordPaymentForm({
  subscription,
  activeAccounts,
  rates,
  onClose,
  onSuccess,
}: {
  subscription: RecordPaymentTarget
  activeAccounts: AccountItem[]
  rates?: Record<string, number>
  onClose: () => void
  onSuccess?: () => void
}) {
  const recordPaymentMutation = useMutation(api.subscriptions.recordPayment)

  const defaultAccountId = useMemo(() => {
    if (subscription.accountId && activeAccounts.some((a) => a._id === subscription.accountId)) {
      return subscription.accountId
    }
    return activeAccounts.length > 0 ? activeAccounts[0]._id : ""
  }, [subscription.accountId, activeAccounts])

  const [amount, setAmount] = useState(() => subscription.price.toString())
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0])
  const [accountId, setAccountId] = useState(defaultAccountId)
  const [linkAccount, setLinkAccount] = useState(() =>
    Boolean(subscription.accountId && activeAccounts.some((a) => a._id === subscription.accountId))
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  const selectedAccount = activeAccounts.find((a) => a._id === accountId)
  const parsedAmount = parseFloat(amount || "0")
  const convertedAccountDeduction =
    selectedAccount && selectedAccount.currency !== subscription.currency
      ? convertCurrency(parsedAmount, subscription.currency, selectedAccount.currency, rates)
      : parsedAmount

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const numAmount = parseFloat(amount)
    if (isNaN(numAmount) || numAmount < 0) {
      toast.error("Enter a valid amount")
      return
    }
    if (!date) {
      toast.error("Select a date")
      return
    }

    setIsSubmitting(true)
    try {
      const res = await recordPaymentMutation({
        id: subscription._id as Id<"subscriptions">,
        amount: numAmount,
        date,
        accountId: accountId ? (accountId as Id<"accounts">) : undefined,
        linkAccount: Boolean(accountId && linkAccount),
      })

      toast.success(
        res.isActive
          ? `Payment saved. Next renewal ${res.nextBilling}`
          : "Final payment saved"
      )

      onClose()
      onSuccess?.()
    } catch {
      toast.error("Failed to record payment")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-[12px] text-[var(--fg-muted)]">Account</span>
        <select
          value={accountId}
          onChange={(e) => {
            const newAcc = e.target.value
            setAccountId(newAcc)
            if (!newAcc) setLinkAccount(false)
            else if (newAcc === subscription.accountId) setLinkAccount(true)
          }}
          className="flex h-9 w-full rounded-[6px] border-0 bg-[var(--bg-well)] px-3 text-[13px] text-[var(--fg)]"
        >
          {activeAccounts.length === 0 ? (
            <option value="">No accounts available</option>
          ) : (
            <>
              {activeAccounts.map((acc) => (
                <option key={acc._id} value={acc._id}>
                  {acc.name} {formatCurrencyAmount(acc.balance, acc.currency)}
                </option>
              ))}
              <option value="">None</option>
            </>
          )}
        </select>
        {selectedAccount && selectedAccount.currency !== subscription.currency && (
          <span className="mono text-[11px] text-[var(--warn)]">
            Deducts {formatCurrencyAmount(convertedAccountDeduction, selectedAccount.currency)} from {selectedAccount.name}
          </span>
        )}
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] text-[var(--fg-muted)]">
            Amount {subscription.currency}
          </span>
          <Input
            type="text"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="mono"
            required
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] text-[var(--fg-muted)]">Date</span>
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mono"
            required
          />
        </label>
      </div>

      {accountId && (
        <button
          type="button"
          onClick={() => setLinkAccount((prev) => !prev)}
          className="flex cursor-pointer items-center gap-2.5 text-left"
        >
          <span
            role="checkbox"
            aria-checked={linkAccount}
            className={cn(
              "flex size-[18px] shrink-0 items-center justify-center rounded-[4px]",
              linkAccount
                ? "bg-[var(--signal)] text-[var(--signal-fg)]"
                : "bg-[var(--surface)] text-transparent"
            )}
          >
            <Check className="size-3" strokeWidth={2} />
          </span>
          <span className="text-[12px] text-[var(--fg-muted)]">
            Use as default account for future renewals
          </span>
        </button>
      )}

      <DialogFooter>
        <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={isSubmitting || !amount || !date}>
          {isSubmitting ? "Saving" : "Save payment"}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function RecordPaymentDialog({
  open,
  onOpenChange,
  subscription,
  rates,
  onSuccess,
}: RecordPaymentDialogProps) {
  const accounts = useQuery(api.accounts.list, {})
  const activeAccounts = (accounts?.filter((a) => !a.isArchived) || []) as AccountItem[]

  if (!subscription) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" onClose={() => onOpenChange(false)}>
        <DialogHeader>
          <DialogTitle>Mark {subscription.name} paid</DialogTitle>
          <DialogDescription className="mono">
            {formatCurrencyAmount(subscription.price, subscription.currency)}
          </DialogDescription>
        </DialogHeader>

        {open && (
          <RecordPaymentForm
            key={`${subscription._id}-${open}`}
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
