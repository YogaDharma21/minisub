"use client"

import * as React from "react"
import { Loader2 } from "lucide-react"
import { type ParsedBackup } from "@/lib/backup"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"

export interface RestorePreviewDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  backup: ParsedBackup | null
  onConfirm: () => Promise<void> | void
  isRestoring: boolean
}

function getVersionLabel(version: number): string {
  switch (version) {
    case 3:
      return "v3 full backup"
    case 2:
      return "v2 bills and payments"
    case 1:
      return "v1 bills only"
    default:
      return `v${version}`
  }
}

export function RestorePreviewDialog({
  open,
  onOpenChange,
  backup,
  onConfirm,
  isRestoring,
}: RestorePreviewDialogProps) {
  if (!backup) {
    return null
  }

  const breakdownItems = [
    {
      label: "Bills",
      value: backup.summary.counts.subscriptions.toLocaleString(),
    },
    {
      label: "Accounts",
      value: backup.summary.counts.accounts.toLocaleString(),
    },
    {
      label: "Entries",
      value: backup.summary.counts.transactions.toLocaleString(),
    },
    {
      label: "Budgets",
      value: backup.summary.counts.budgets.toLocaleString(),
    },
    {
      label: "Cards",
      value: backup.summary.counts.paymentMethods.toLocaleString(),
    },
    {
      label: "Payments",
      value: backup.summary.counts.payments.toLocaleString(),
    },
  ]

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (isRestoring) return
        onOpenChange(nextOpen)
      }}
    >
      <DialogContent className="max-w-md" showCloseButton={!isRestoring}>
        <DialogHeader className="text-left">
          <DialogTitle>Import preview</DialogTitle>
          <DialogDescription>
            Format {getVersionLabel(backup.version)}. Restoring replaces existing records.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col">
          {breakdownItems.map((item) => (
            <div
              key={item.label}
              className="zen-row min-h-[42px] py-2 last:border-b-0"
            >
              <span className="text-[13px] text-fg-muted">{item.label}</span>
              <span className="numeral text-[13px] text-fg">{item.value}</span>
            </div>
          ))}
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isRestoring}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isRestoring}
            onClick={() => void onConfirm()}
          >
            {isRestoring && <Loader2 className="size-3.5 animate-spin" />}
            Confirm restore
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
