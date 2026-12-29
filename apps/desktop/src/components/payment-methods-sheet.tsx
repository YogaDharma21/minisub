import { useState, useMemo } from "react"
import { useQuery, useMutation } from "convex/react"
import { useAuth } from "@clerk/clerk-react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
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
  { value: "amex", label: "Amex" },
  { value: "paypal", label: "PayPal" },
  { value: "applepay", label: "Apple Pay" },
  { value: "bank", label: "Bank" },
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

    subscriptions.forEach((sub: { isActive?: boolean; paymentMethodId?: string; cycle?: string; price: number }) => {
      if (sub.isActive === false || !sub.paymentMethodId) return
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
    if (year < currentYear || (year === currentYear && month < currentMonth)) return "expired"
    const monthsUntil = (year - currentYear) * 12 + (month - currentMonth)
    if (monthsUntil <= 2) return "expiring_soon"
    return null
  }

  const handleCreate = async () => {
    if (!name.trim()) {
      toast.error("Enter a card label")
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
      <SheetContent onClose={() => onOpenChange(false)} className="flex flex-col gap-6">
        <SheetHeader className="mb-0 pr-8">
          <SheetTitle>Cards</SheetTitle>
        </SheetHeader>

        <div className="flex flex-col">
          {paymentMethods && paymentMethods.length > 0 ? (
            paymentMethods.map((pm) => {
              const stats = cardSpendStats[pm._id] || { totalMonthly: 0, subCount: 0 }
              const expiryStatus = checkExpiryStatus(pm.expiryMonth, pm.expiryYear)
              const expiryText =
                pm.expiryMonth && pm.expiryYear
                  ? `exp ${String(pm.expiryMonth).padStart(2, "0")}/${pm.expiryYear}`
                  : ""
              return (
                <div key={pm._id} className="zen-row-compact">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="inline-block h-6 w-2.5 shrink-0 rounded-[2px]"
                      style={{ backgroundColor: pm.color || "#506384" }}
                    />
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate text-[14px] text-[var(--fg)]">
                        {pm.name}
                      </span>
                      <span className="mono truncate text-[11px] text-[var(--fg-subtle)]">
                        {pm.type}
                        {pm.last4 ? ` ${pm.last4}` : ""}
                        {expiryText ? `, ${expiryText}` : ""}
                        {stats.totalMonthly > 0
                          ? `, ${convertAndFormat(stats.totalMonthly, primaryCurrency, primaryCurrency, rates)} monthly`
                          : ""}
                        {expiryStatus === "expired"
                          ? ", expired"
                          : expiryStatus === "expiring_soon"
                            ? ", expiring soon"
                            : ""}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(pm._id, pm.name)}
                    className="cursor-pointer shrink-0 text-[12px] text-[var(--err)] hover:opacity-80"
                  >
                    Remove
                  </button>
                </div>
              )
            })
          ) : (
            <p className="py-2 text-[13px] text-[var(--fg-subtle)]">No cards added</p>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-5">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Label</span>
              <Input
                placeholder="Jenius Debit"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Type</span>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="flex h-9 w-full rounded-[6px] border-0 bg-[var(--bg-well)] px-3 text-[13px] text-[var(--fg)]"
              >
                {CARD_TYPES.map((ct) => (
                  <option key={ct.value} value={ct.value}>
                    {ct.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Last 4</span>
              <Input
                placeholder="2490"
                maxLength={4}
                inputMode="numeric"
                value={last4}
                onChange={(e) => setLast4(e.target.value.replace(/\D/g, ""))}
                className="mono"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Month</span>
              <Input
                placeholder="09"
                maxLength={2}
                inputMode="numeric"
                value={expiryMonth}
                onChange={(e) => setExpiryMonth(e.target.value.replace(/\D/g, ""))}
                className="mono"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Year</span>
              <Input
                placeholder="2029"
                maxLength={4}
                inputMode="numeric"
                value={expiryYear}
                onChange={(e) => setExpiryYear(e.target.value.replace(/\D/g, ""))}
                className="mono"
              />
            </label>
          </div>

          <div className="flex items-center gap-2 pt-1">
            {COLOR_OPTIONS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Card color ${c}`}
                aria-pressed={color === c}
                className={cn(
                  "size-6 cursor-pointer rounded-[6px]",
                  color === c && "outline-2 outline-offset-2 outline-[var(--fg)]"
                )}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>

          <div className="pt-1">
            <Button onClick={handleCreate} className="w-fit">
              Add card
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
