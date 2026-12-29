import { useState } from "react"
import { useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { X } from "lucide-react"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { currencies } from "@/lib/constants"
import { accountTypes } from "@/lib/finance"

const CARD_SWATCHES = ["#506384", "#3e4252", "#76756f", "#4d6b57"]

interface AddAccountSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing?: {
    _id: string
    name: string
    type: string
    balance: number
    currency: string
    icon: string
    color: string
    last4?: string
  } | null
}

export function AddAccountSheet({ open, onOpenChange, editing }: AddAccountSheetProps) {
  const create = useMutation(api.accounts.create)
  const update = useMutation(api.accounts.update)

  const [name, setName] = useState(editing?.name || "")
  const [type, setType] = useState(editing?.type || "checking")
  const [balance, setBalance] = useState(editing ? String(editing.balance) : "")
  const [currency, setCurrency] = useState(editing?.currency || "IDR")
  const [last4, setLast4] = useState(editing?.last4 || "")
  const [selectedIcon, setSelectedIcon] = useState(editing?.icon || "Wallet")
  const [selectedColor, setSelectedColor] = useState(editing?.color || "#506384")
  const [isSaving, setIsSaving] = useState(false)

  const resetForm = () => {
    setName("")
    setType("checking")
    setBalance("")
    setCurrency("IDR")
    setLast4("")
    setSelectedIcon("Wallet")
    setSelectedColor("#506384")
  }

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error("Enter an account name")
      return
    }
    const parsed = parseFloat(balance || "0")
    if (isNaN(parsed)) {
      toast.error("Enter a valid balance")
      return
    }
    setIsSaving(true)
    try {
      if (editing) {
        await update({
          id: editing._id as Id<"accounts">,
          name: name.trim(),
          type,
          balance: parsed,
          currency,
          icon: selectedIcon,
          color: selectedColor,
          last4: last4 || undefined,
        })
        toast.success("Account updated")
      } else {
        await create({
          name: name.trim(),
          type,
          balance: parsed,
          currency,
          icon: selectedIcon,
          color: selectedColor,
          last4: last4 || undefined,
        })
        toast.success(`Added ${name.trim()}`)
      }
      resetForm()
      onOpenChange(false)
    } catch {
      toast.error("Failed to save account")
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
          <SheetTitle>{editing ? "Reconcile account" : "Add account"}</SheetTitle>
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
            <span className="text-[12px] text-[var(--fg-muted)]">Name</span>
            <Input
              placeholder="BCA Checking"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>

          <div className="flex flex-col gap-2">
            <span className="text-[12px] text-[var(--fg-muted)]">Type</span>
            <div className="flex flex-wrap gap-3">
              {accountTypes.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => {
                    setType(t.value)
                    setSelectedIcon(t.icon)
                  }}
                  aria-pressed={type === t.value}
                  className="inline-tab"
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Balance</span>
              <Input
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                className="mono"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Currency</span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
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
            <span className="text-[12px] text-[var(--fg-muted)]">Last 4 digits</span>
            <Input
              placeholder="4242"
              maxLength={4}
              inputMode="numeric"
              value={last4}
              onChange={(e) => setLast4(e.target.value.replace(/[^0-9]/g, ""))}
              className="mono"
            />
          </label>

          <div className="flex flex-col gap-2">
            <span className="text-[12px] text-[var(--fg-muted)]">Accent</span>
            <div className="flex items-center gap-2">
              {CARD_SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSelectedColor(c)}
                  aria-label={`Select color ${c}`}
                  aria-pressed={selectedColor.toLowerCase() === c.toLowerCase()}
                  className={cn(
                    "size-6 cursor-pointer rounded-[6px]",
                    selectedColor.toLowerCase() === c.toLowerCase() &&
                      "outline-2 outline-offset-2 outline-[var(--fg)]"
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="shrink-0 border-t border-[var(--border-subtle)] px-5 py-4">
          <Button
            className="w-full"
            onClick={handleSubmit}
            disabled={isSaving || !name.trim()}
          >
            {isSaving ? "Saving" : editing ? "Save changes" : "Add account"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
