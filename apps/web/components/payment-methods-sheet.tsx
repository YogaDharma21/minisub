"use client"

import { useState, useMemo } from "react"
import { useQuery, useMutation } from "convex/react"
import { useAuth } from "@clerk/nextjs"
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
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { convertAndFormat } from "@/lib/currency"
import { cn } from "@/lib/utils"

export interface PaymentMethodItem {
  _id: Id<"paymentMethods">
  userId?: string
  name: string
  type: string
  last4?: string
  color: string
  expiryMonth?: number
  expiryYear?: number
}

interface PaymentMethodsSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const CARD_TYPES = [
  { value: "visa", label: "Visa" },
  { value: "mastercard", label: "Mastercard" },
  { value: "amex", label: "American Express" },
  { value: "paypal", label: "PayPal" },
  { value: "applepay", label: "Apple Pay" },
  { value: "bank", label: "Bank Account" },
  { value: "other", label: "Other" },
]

const COLOR_OPTIONS = ["#506384", "#3e4252", "#76756f", "#4d6b57"]

export function PaymentMethodsSheet({
  open,
  onOpenChange,
}: PaymentMethodsSheetProps) {
  const { isSignedIn } = useAuth()
  const { primaryCurrency, rates } = usePrimaryCurrency()
  const paymentMethods = useQuery(
    api.paymentMethods.list,
    isSignedIn && open ? {} : "skip"
  ) as PaymentMethodItem[] | undefined
  const subscriptions = useQuery(
    api.subscriptions.list,
    isSignedIn && open ? {} : "skip"
  )
  const createMutation = useMutation(api.paymentMethods.create)
  const removeMutation = useMutation(api.paymentMethods.remove)

  const [name, setName] = useState("")
  const [type, setType] = useState("visa")
  const [last4, setLast4] = useState("")
  const [color, setColor] = useState(COLOR_OPTIONS[0])
  const [expiryMonth, setExpiryMonth] = useState("")
  const [expiryYear, setExpiryYear] = useState("")

  const cardSpendStats = useMemo(() => {
    const map: Record<string, { totalMonthly: number; subCount: number }> = {}
    if (!subscriptions) return map

    subscriptions.forEach((sub) => {
      if (!sub.isActive || !sub.paymentMethodId) return
      if (!map[sub.paymentMethodId]) {
        map[sub.paymentMethodId] = { totalMonthly: 0, subCount: 0 }
      }
      const cycle = (sub.cycle || "monthly").toLowerCase()
      let m = sub.price
      if (cycle === "quarterly") m = sub.price / 3
      else if (cycle === "semi-annual") m = sub.price / 6
      else if (cycle === "yearly") m = sub.price / 12
      else if (cycle === "weekly") m = sub.price * 4.33
      else if (cycle === "daily") m = sub.price * 30
      else if (cycle === "none") m = 0

      map[sub.paymentMethodId].totalMonthly += m
      map[sub.paymentMethodId].subCount += 1
    })
    return map
  }, [subscriptions])

  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() + 1

  const checkExpiryStatus = (month?: number, year?: number) => {
    if (!year || !month) return null
    if (year < currentYear || (year === currentYear && month < currentMonth)) {
      return "expired"
    }
    const monthsUntil = (year - currentYear) * 12 + (month - currentMonth)
    if (monthsUntil <= 2) return "expiring_soon"
    return null
  }

  const handleCreate = async () => {
    if (!name.trim()) {
      toast.error("Enter a card name")
      return
    }

    try {
      await createMutation({
        name: name.trim(),
        type,
        last4: last4.trim() ? last4.trim().slice(-4) : undefined,
        color,
        expiryMonth: expiryMonth ? parseInt(expiryMonth) : undefined,
        expiryYear: expiryYear ? parseInt(expiryYear) : undefined,
      })
      toast.success("Card added")
      setName("")
      setLast4("")
      setExpiryMonth("")
      setExpiryYear("")
    } catch {
      toast.error("Failed to add card")
    }
  }

  const handleDelete = async (id: Id<"paymentMethods">, cardName: string) => {
    try {
      await removeMutation({ id })
      toast.success(`Removed ${cardName}`)
    } catch {
      toast.error("Failed to remove card")
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="max-h-[85vh] overflow-y-auto rounded-t-[10px]"
        showCloseButton={false}
      >
        <SheetHeader className="flex-row items-center justify-between border-b border-border-subtle px-5 py-4">
          <SheetTitle>Cards</SheetTitle>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => onOpenChange(false)}
            aria-label="Close"
          >
            <X className="size-4" />
          </Button>
        </SheetHeader>

        <div className="flex flex-col gap-6 p-5">
          {/* Existing cards list */}
          {paymentMethods && paymentMethods.length > 0 ? (
            <div className="flex flex-col">
              {paymentMethods.map((pm) => {
                const stats = cardSpendStats[pm._id] || {
                  totalMonthly: 0,
                  subCount: 0,
                }
                const expiryStatus = checkExpiryStatus(
                  pm.expiryMonth,
                  pm.expiryYear
                )
                return (
                  <div
                    key={pm._id}
                    className="zen-row min-h-[52px] py-2.5 flex-wrap"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="inline-block h-6 w-2.5 shrink-0 rounded-[2px]"
                        style={{ backgroundColor: pm.color }}
                      />
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="truncate text-[14px] text-fg">
                          {pm.name}
                        </span>
                        <span className="numeral text-[12px] text-fg-subtle">
                          {pm.type}
                          {pm.last4 ? ` ${pm.last4}` : ""}
                          {pm.expiryMonth && pm.expiryYear
                            ? `, exp ${String(pm.expiryMonth).padStart(2, "0")}/${pm.expiryYear}`
                            : ""}
                          {expiryStatus === "expired"
                            ? ", expired"
                            : expiryStatus === "expiring_soon"
                              ? ", expiring soon"
                              : ""}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="numeral text-[12px] text-fg-muted">
                        {convertAndFormat(
                          stats.totalMonthly,
                          primaryCurrency,
                          primaryCurrency,
                          rates
                        )}
                        /mo
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDelete(pm._id, pm.name)}
                        className="text-[12px] text-err transition-opacity hover:opacity-80"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="py-2 text-[13px] text-fg-subtle">No cards saved yet.</p>
          )}

          {/* Add new card form */}
          <div className="flex flex-col gap-3 border-t border-border-subtle pt-4">
            <h3 className="label">Add card</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] text-fg-muted">Label</span>
                <Input
                  placeholder="BCA Everyday Visa"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] text-fg-muted">Type</span>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="flex h-[38px] w-full rounded-[6px] border-0 bg-bg-well px-3 text-[13px] text-fg"
                >
                  {CARD_TYPES.map((ct) => (
                    <option key={ct.value} value={ct.value}>
                      {ct.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] text-fg-muted">Last 4</span>
                <Input
                  placeholder="4821"
                  maxLength={4}
                  inputMode="numeric"
                  value={last4}
                  onChange={(e) => setLast4(e.target.value.replace(/\D/g, ""))}
                  className="numeral"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] text-fg-muted">Month</span>
                  <Input
                    type="number"
                    placeholder="08"
                    min={1}
                    max={12}
                    value={expiryMonth}
                    onChange={(e) => setExpiryMonth(e.target.value)}
                    className="numeral"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] text-fg-muted">Year</span>
                  <Input
                    type="number"
                    placeholder="2028"
                    min={2024}
                    max={2040}
                    value={expiryYear}
                    onChange={(e) => setExpiryYear(e.target.value)}
                    className="numeral"
                  />
                </label>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              {COLOR_OPTIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`Color ${c}`}
                  aria-pressed={color === c}
                  className={cn(
                    "size-6 rounded-[6px]",
                    color === c && "outline-2 outline-offset-2 outline-fg"
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>

            <div className="pt-1">
              <Button size="sm" onClick={handleCreate}>
                Add card
              </Button>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
