"use client"

import { X } from "lucide-react"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"

export type QuickAddKind = "transaction" | "subscription" | "account" | "budget"

interface QuickAddSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelect: (kind: QuickAddKind) => void
}

const options: Array<{
  kind: QuickAddKind
  label: string
  detail: string
}> = [
  { kind: "subscription", label: "Bill", detail: "Recurring bill or trial" },
  { kind: "transaction", label: "Entry", detail: "Expense, income, transfer" },
  { kind: "account", label: "Account", detail: "Bank, cash, savings" },
  { kind: "budget", label: "Budget", detail: "Monthly category cap" },
]

export function QuickAddSheet({ open, onOpenChange, onSelect }: QuickAddSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="rounded-t-[10px]"
        showCloseButton={false}
      >
        <SheetHeader className="flex-row items-center justify-between border-b border-border-subtle px-5 py-4">
          <SheetTitle>New</SheetTitle>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => onOpenChange(false)}
            aria-label="Close"
          >
            <X className="size-4" />
          </Button>
        </SheetHeader>

        <div className="flex flex-col px-5 pb-5">
          {options.map((opt) => (
            <button
              key={opt.kind}
              type="button"
              onClick={() => onSelect(opt.kind)}
              className="zen-row zen-row-click last:border-b-0"
            >
              <span className="text-[14px] text-fg">{opt.label}</span>
              <span className="text-[12px] text-fg-subtle">{opt.detail}</span>
            </button>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  )
}
