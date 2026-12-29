"use client"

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
import { currencies, colorPresets } from "@/lib/constants"
import { accountTypes } from "@/lib/finance"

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

export function AddAccountSheet({
  open,
  onOpenChange,
  editing,
}: AddAccountSheetProps) {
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
      <SheetContent
        side="bottom"
        className="flex max-h-[90vh] flex-col overflow-hidden rounded-t-[10px]"
        showCloseButton={false}
      >
        <SheetHeader className="flex-row items-center justify-between border-b border-border-subtle px-5 py-4">
          <SheetTitle>{editing ? "Edit account" : "Add account"}</SheetTitle>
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
            <span className="text-[12px] text-fg-muted">Name</span>
            <Input
              placeholder="BCA Checking"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-fg-muted">Type</span>
              <select
                value={type}
                onChange={(e) => {
                  const next = e.target.value
                  setType(next)
                  const match = accountTypes.find((t) => t.value === next)
                  if (match) setSelectedIcon(match.icon)
                }}
                className="flex h-[38px] w-full rounded-[6px] border-0 bg-bg-well px-3 text-[13px] text-fg"
              >
                {accountTypes.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-fg-muted">Currency</span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="flex h-[38px] w-full rounded-[6px] border-0 bg-bg-well px-3 text-[13px] text-fg"
              >
                {currencies.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-fg-muted">Balance</span>
              <Input
                type="number"
                inputMode="decimal"
                placeholder="0"
                step="0.01"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                className="numeral"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-fg-muted">Last 4 digits</span>
              <Input
                placeholder="4242"
                maxLength={4}
                inputMode="numeric"
                value={last4}
                onChange={(e) => setLast4(e.target.value.replace(/[^0-9]/g, ""))}
                className="numeral"
              />
            </label>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[12px] text-fg-muted">Swatch</span>
            <div className="flex flex-wrap gap-2">
              {colorPresets.slice(0, 8).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSelectedColor(c)}
                  aria-label={`Select color ${c}`}
                  aria-pressed={selectedColor.toLowerCase() === c.toLowerCase()}
                  className={cn(
                    "size-6 rounded-[6px] transition-all",
                    selectedColor.toLowerCase() === c.toLowerCase() &&
                      "outline-2 outline-offset-2 outline-fg"
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="shrink-0 border-t border-border-subtle px-5 py-4">
          <Button
            className="w-full"
            onClick={handleSubmit}
            disabled={isSaving || !name.trim()}
          >
            {isSaving ? "Saving..." : editing ? "Save changes" : "Add account"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
