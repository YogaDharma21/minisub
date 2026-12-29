"use client"

import { useState } from "react"
import { useMutation, useQuery } from "convex/react"
import { useAuth } from "@clerk/nextjs"
import { api } from "@/convex/_generated/api"
import { X } from "lucide-react"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import {
  expenseCategories,
  financeCategoryMeta,
  currentMonthKey,
} from "@/lib/finance"
import { toast } from "sonner"

interface AddBudgetSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AddBudgetSheet({ open, onOpenChange }: AddBudgetSheetProps) {
  const { isSignedIn } = useAuth()
  const { primaryCurrency } = usePrimaryCurrency()
  const month = currentMonthKey()

  const budgets = useQuery(
    api.budgets.list,
    isSignedIn && open ? { month } : "skip"
  )
  const upsertMutation = useMutation(api.budgets.upsert)

  const [category, setCategory] = useState("food")
  const [amount, setAmount] = useState("")
  const [isSaving, setIsSaving] = useState(false)

  const usedCategories = new Set((budgets || []).map((b) => b.category))
  const availableCategories = expenseCategories.filter(
    (c) => !usedCategories.has(c.value)
  )
  const categoryOptions =
    availableCategories.length > 0 ? availableCategories : expenseCategories

  const resetForm = () => {
    setCategory("food")
    setAmount("")
  }

  const handleSave = async () => {
    const parsed = parseFloat(amount)
    if (isNaN(parsed) || parsed <= 0) {
      toast.error("Enter a valid amount")
      return
    }
    setIsSaving(true)
    try {
      await upsertMutation({
        category,
        amount: parsed,
        currency: primaryCurrency,
        month,
      })
      const meta = financeCategoryMeta(category)
      toast.success(`Budget set for ${meta.label}`)
      resetForm()
      onOpenChange(false)
    } catch {
      toast.error("Failed to save budget")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        if (!o) resetForm()
        onOpenChange(o)
      }}
    >
      <SheetContent
        side="bottom"
        className="flex max-h-[90vh] flex-col overflow-hidden rounded-t-[10px]"
        showCloseButton={false}
      >
        <SheetHeader className="flex-row items-center justify-between border-b border-border-subtle px-5 py-4">
          <SheetTitle>Set budget</SheetTitle>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => {
              resetForm()
              onOpenChange(false)
            }}
            aria-label="Close"
          >
            <X className="size-4" />
          </Button>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] text-fg-muted">Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="flex h-[38px] w-full rounded-[6px] border-0 bg-bg-well px-3 text-[13px] text-fg"
            >
              {categoryOptions.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] text-fg-muted">
              Monthly cap {primaryCurrency}
            </span>
            <Input
              type="number"
              inputMode="decimal"
              placeholder="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="numeral"
            />
          </label>
        </div>

        <div className="shrink-0 border-t border-border-subtle px-5 py-4">
          <Button
            className="w-full"
            onClick={handleSave}
            disabled={isSaving || !amount}
          >
            {isSaving ? "Saving..." : "Save budget"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
