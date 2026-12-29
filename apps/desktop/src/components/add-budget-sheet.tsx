import { useState } from "react"
import { useMutation, useQuery } from "convex/react"
import { useAuth } from "@clerk/clerk-react"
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
import { expenseCategories, financeCategoryMeta, currentMonthKey } from "@/lib/finance"
import { toast } from "sonner"

interface AddBudgetSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AddBudgetSheet({ open, onOpenChange }: AddBudgetSheetProps) {
  const { isSignedIn } = useAuth()
  const { primaryCurrency } = usePrimaryCurrency()
  const month = currentMonthKey()

  const budgets = useQuery(api.budgets.list, isSignedIn && open ? { month } : "skip")
  const upsertMutation = useMutation(api.budgets.upsert)

  const [category, setCategory] = useState("food")
  const [amount, setAmount] = useState("")
  const [isSaving, setIsSaving] = useState(false)

  const usedCategories = new Set((budgets || []).map((b) => b.category))
  const availableCategories = expenseCategories.filter((c) => !usedCategories.has(c.value))
  const categoryOptions = availableCategories.length > 0 ? availableCategories : expenseCategories

  const resetForm = () => {
    setCategory("food")
    setAmount("")
  }

  const handleSave = async () => {
    const parsed = parseFloat(amount)
    if (isNaN(parsed) || parsed <= 0) {
      toast.error("Enter a valid cap")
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
      <SheetContent className="flex flex-col p-0">
        <SheetHeader className="mb-0 flex-row items-center justify-between px-5 py-4">
          <SheetTitle>Set budget</SheetTitle>
          <button
            type="button"
            aria-label="Close panel"
            onClick={() => {
              resetForm()
              onOpenChange(false)
            }}
            className="flex size-8 cursor-pointer items-center justify-center rounded-[6px] text-[var(--fg-muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)]"
          >
            <X className="size-4" strokeWidth={1.5} />
          </button>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] text-[var(--fg-muted)]">Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="flex h-9 w-full rounded-[6px] border-0 bg-[var(--bg-well)] px-3 text-[13px] text-[var(--fg)]"
            >
              {categoryOptions.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] text-[var(--fg-muted)]">
              Monthly cap {primaryCurrency}
            </span>
            <Input
              type="text"
              inputMode="decimal"
              placeholder="1000000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="mono"
            />
          </label>
        </div>

        <div className="shrink-0 border-t border-[var(--border-subtle)] px-5 py-4">
          <Button
            className="w-full"
            onClick={handleSave}
            disabled={isSaving || !amount}
          >
            {isSaving ? "Saving" : "Save budget"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
