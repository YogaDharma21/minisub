"use client"

import React, { useState } from "react"
import { useMutation } from "convex/react"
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
import { formatCurrencyAmount } from "@/lib/currency"
import { todayKey } from "@/lib/finance"
import { toast } from "sonner"
import { cn } from "@/lib/utils"

export interface ReconcileAccountDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  account: {
    _id: string
    name: string
    balance: number
    currency: string
    icon?: string
    color?: string
  } | null
}

function ReconcileAccountForm({
  account,
  onClose,
}: {
  account: NonNullable<ReconcileAccountDialogProps["account"]>
  onClose: () => void
}) {
  const createTransaction = useMutation(api.transactions.create)
  const [actualBalance, setActualBalance] = useState(String(account.balance))
  const [note, setNote] = useState("Reconciliation adjustment")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const parsedActual = parseFloat(actualBalance)
  const isInputValid = actualBalance.trim() !== "" && !isNaN(parsedActual)
  const rawDelta = isInputValid ? parsedActual - account.balance : 0
  const roundedDelta = Math.round(rawDelta * 100) / 100
  const delta = Math.abs(roundedDelta) < 0.000001 ? 0 : roundedDelta
  const hasDiscrepancy = isInputValid && delta !== 0

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isInputValid || delta === 0) return

    setIsSubmitting(true)
    try {
      await createTransaction({
        type: delta > 0 ? "income" : "expense",
        amount: Math.abs(delta),
        currency: account.currency,
        category: "Adjustment",
        date: todayKey(),
        note: note.trim() || "Reconciliation adjustment",
        accountId: account._id as Id<"accounts">,
      })
      toast.success("Account reconciled")
      onClose()
    } catch {
      toast.error("Failed to reconcile account")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="zen-row min-h-[44px] py-2">
        <span className="text-fg-muted">Current</span>
        <span className="numeral text-fg">
          {formatCurrencyAmount(account.balance, account.currency)}
        </span>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-[12px] text-fg-muted">
          Verified balance {account.currency}
        </span>
        <Input
          id="actual-balance"
          type="number"
          step="any"
          inputMode="decimal"
          value={actualBalance}
          onChange={(e) => setActualBalance(e.target.value)}
          className="numeral"
          autoFocus
        />
      </label>

      <div className="zen-row min-h-[44px] py-2">
        <span className="text-fg-muted">Delta</span>
        <span
          className={cn(
            "numeral",
            delta > 0 ? "text-ok" : delta < 0 ? "text-err" : "text-fg-muted"
          )}
        >
          {delta > 0 ? "+" : ""}
          {formatCurrencyAmount(delta, account.currency)}
        </span>
      </div>

      {hasDiscrepancy && (
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] text-fg-muted">Note</span>
          <Input
            id="reconcile-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
      )}

      <DialogFooter className="gap-2">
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
          type="submit"
          size="sm"
          disabled={isSubmitting || !isInputValid || delta === 0}
        >
          {isSubmitting ? "Applying..." : "Apply"}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function ReconcileAccountDialog({
  open,
  onOpenChange,
  account,
}: ReconcileAccountDialogProps) {
  if (!account) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle>Reconcile {account.name}</DialogTitle>
          <DialogDescription>{account.currency}</DialogDescription>
        </DialogHeader>

        {open && (
          <ReconcileAccountForm
            key={`${account._id}-${open}`}
            account={account}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
