import { useState, useCallback } from "react"
import { useMutation, useQuery } from "convex/react"
import { useAuth } from "@clerk/clerk-react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { ArrowLeft, Check } from "lucide-react"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { IconPicker } from "@/components/icon-picker"
import { TemplateList } from "@/components/template-list"
import { toast } from "sonner"
import { cn, isCardExpired } from "@/lib/utils"
import { categories, currencies, billingCycles } from "@/lib/constants"

interface AddSubscriptionSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AddSubscriptionSheet({
  open,
  onOpenChange,
}: AddSubscriptionSheetProps) {
  const { isSignedIn } = useAuth()
  const create = useMutation(api.subscriptions.create)
  const paymentMethods = useQuery(
    api.paymentMethods.list,
    isSignedIn && open ? {} : "skip"
  ) as Array<{ _id: string; name: string; type: string; last4?: string; expiryMonth?: number; expiryYear?: number }> | undefined
  const accounts = useQuery(
    api.accounts.list,
    isSignedIn && open ? {} : "skip"
  ) as Array<{ _id: string; name: string; type: string; balance: number; currency: string; isArchived?: boolean }> | undefined

  const [step, setStep] = useState(1)
  const [iconOpen, setIconOpen] = useState(false)

  const [name, setName] = useState("")
  const [price, setPrice] = useState("")
  const [currency, setCurrency] = useState("IDR")
  const [cycle, setCycle] = useState("monthly")
  const [category, setCategory] = useState("entertainment")
  const [startDate, setStartDate] = useState(new Date().toISOString().split("T")[0])
  const [endDate, setEndDate] = useState("")
  const [account, setAccount] = useState("")
  const [website, setWebsite] = useState("")
  const [selectedIcon, setSelectedIcon] = useState<string | null>(null)
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState<string>("")
  const [selectedAccountId, setSelectedAccountId] = useState<string>("")

  const [isTrial, setIsTrial] = useState(false)
  const [trialEndDate, setTrialEndDate] = useState("")
  const [cancelUrl, setCancelUrl] = useState("")

  const [isShared, setIsShared] = useState(false)
  const [totalPlanPrice, setTotalPlanPrice] = useState("")
  const [totalMembers, setTotalMembers] = useState("4")
  const [splitMembersList, setSplitMembersList] = useState<Array<{ name: string; shareAmount: number }>>([])

  const resetForm = () => {
    setStep(1)
    setName("")
    setPrice("")
    setCurrency("IDR")
    setCycle("monthly")
    setCategory("entertainment")
    setStartDate(new Date().toISOString().split("T")[0])
    setEndDate("")
    setAccount("")
    setWebsite("")
    setSelectedIcon(null)
    setSelectedPaymentMethodId("")
    setSelectedAccountId("")
    setIsTrial(false)
    setTrialEndDate("")
    setCancelUrl("")
    setIsShared(false)
    setTotalPlanPrice("")
    setTotalMembers("4")
    setSplitMembersList([])
  }

  const handleTemplateSelect = useCallback(
    (template: {
      name: string
      icon: string
      color: string
      category: string
      price: number
      currency: string
      cancelUrl?: string
    }) => {
      setName(template.name)
      setPrice(template.price.toString())
      setCurrency(template.currency)
      setCategory(template.category)
      setSelectedIcon(template.icon)
      if (template.cancelUrl) setCancelUrl(template.cancelUrl)
      setStep(2)
    },
    []
  )

  const handleTotalPlanPriceChange = (val: string) => {
    setTotalPlanPrice(val)
    const total = parseFloat(val)
    const members = parseInt(totalMembers) || 1
    if (!isNaN(total) && members > 0) {
      setPrice(parseFloat((total / members).toFixed(2)).toString())
    }
  }

  const handleTotalMembersChange = (val: string) => {
    setTotalMembers(val)
    const total = parseFloat(totalPlanPrice)
    const members = parseInt(val) || 1
    if (!isNaN(total) && members > 0) {
      setPrice(parseFloat((total / members).toFixed(2)).toString())
    }
  }

  const addSplitMember = () => {
    const total = parseFloat(totalPlanPrice) || parseFloat(price) || 0
    const count = splitMembersList.length + 1
    const share = count > 0 ? parseFloat((total / count).toFixed(2)) : 0
    setSplitMembersList([...splitMembersList, { name: `Member ${count}`, shareAmount: share }])
  }

  const removeSplitMember = (index: number) => {
    setSplitMembersList(splitMembersList.filter((_, i) => i !== index))
  }

  const updateSplitMemberName = (index: number, val: string) => {
    const updated = [...splitMembersList]
    updated[index].name = val
    setSplitMembersList(updated)
  }

  const handleSubmit = async () => {
    if (!name || (!price && !isTrial)) return
    try {
      await create({
        name,
        icon: selectedIcon || "Receipt",
        price: price ? parseFloat(price) : 0,
        currency,
        cycle,
        category,
        startDate,
        nextBilling: isTrial && trialEndDate ? trialEndDate : startDate,
        endDate: endDate || undefined,
        account: account || undefined,
        website: website || undefined,
        isTrial,
        trialEndDate: trialEndDate || undefined,
        cancelUrl: cancelUrl || undefined,
        isShared,
        totalPlanPrice: totalPlanPrice ? parseFloat(totalPlanPrice) : undefined,
        totalMembers: totalMembers ? parseInt(totalMembers) : undefined,
        paymentMethodId: selectedPaymentMethodId || undefined,
        accountId: selectedAccountId ? (selectedAccountId as Id<"accounts">) : undefined,
        splitMembers: isShared && splitMembersList.length > 0 ? splitMembersList : undefined,
      })
      toast.success(`Added ${name}`)
      resetForm()
      onOpenChange(false)
    } catch {
      toast.error("Failed to add bill")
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
        onClose={() => {
          resetForm()
          onOpenChange(false)
        }}
        className="flex flex-col"
      >
        <SheetHeader className="flex-row items-center gap-2 pr-8">
          {step === 2 && (
            <button
              type="button"
              onClick={() => setStep(1)}
              aria-label="Back to templates"
              className="flex size-7 cursor-pointer items-center justify-center rounded-[6px] text-[var(--fg-muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)]"
            >
              <ArrowLeft className="size-4" strokeWidth={1.5} />
            </button>
          )}
          <SheetTitle>{step === 1 ? "Add bill" : "Bill details"}</SheetTitle>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col">
          {step === 1 ? (
            <div className="flex min-h-0 flex-1 flex-col gap-4">
              <Button variant="outline" className="w-full shrink-0" onClick={() => setStep(2)}>
                Create custom
              </Button>
              <div className="min-h-0 flex-1">
                <TemplateList onSelect={handleTemplateSelect} />
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setIconOpen(true)}
                  className="cursor-pointer text-[12px] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                >
                  {selectedIcon ? `Icon ${selectedIcon}` : "Choose icon"}
                </button>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] text-[var(--fg-muted)]">Name</span>
                <Input placeholder="Spotify" value={name} onChange={(e) => setName(e.target.value)} />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] text-[var(--fg-muted)]">
                    {isShared ? "Your share" : "Amount"}
                  </span>
                  <Input
                    type="text"
                    inputMode="decimal"
                    placeholder="86900"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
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

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] text-[var(--fg-muted)]">Cycle</span>
                  <select
                    value={cycle}
                    onChange={(e) => setCycle(e.target.value)}
                    className="flex h-9 w-full rounded-[6px] border-0 bg-[var(--bg-well)] px-3 text-[13px] text-[var(--fg)]"
                  >
                    {billingCycles.map((bc) => (
                      <option key={bc.value} value={bc.value}>
                        {bc.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] text-[var(--fg-muted)]">Category</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="flex h-9 w-full rounded-[6px] border-0 bg-[var(--bg-well)] px-3 text-[13px] text-[var(--fg)]"
                  >
                    {categories
                      .filter((c) => c.value !== "all")
                      .map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] text-[var(--fg-muted)]">Account</span>
                  <select
                    value={selectedAccountId}
                    onChange={(e) => setSelectedAccountId(e.target.value)}
                    className="flex h-9 w-full rounded-[6px] border-0 bg-[var(--bg-well)] px-3 text-[13px] text-[var(--fg)]"
                  >
                    <option value="">Default</option>
                    {accounts
                      ?.filter((a) => !a.isArchived)
                      .map((acc) => (
                        <option key={acc._id} value={acc._id}>
                          {acc.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] text-[var(--fg-muted)]">Card</span>
                  <select
                    value={selectedPaymentMethodId}
                    onChange={(e) => setSelectedPaymentMethodId(e.target.value)}
                    className="flex h-9 w-full rounded-[6px] border-0 bg-[var(--bg-well)] px-3 text-[13px] text-[var(--fg)]"
                  >
                    <option value="">None</option>
                    {paymentMethods?.map((pm) => (
                      <option key={pm._id} value={pm._id}>
                        {pm.name}
                        {pm.last4 ? ` ${pm.last4}` : ""}
                        {isCardExpired(pm.expiryMonth, pm.expiryYear) ? " expired" : ""}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-6 py-1">
                <button
                  type="button"
                  onClick={() => setIsTrial((prev) => !prev)}
                  className="flex cursor-pointer items-center gap-2 text-[12px] text-[var(--fg-muted)]"
                >
                  <span
                    role="checkbox"
                    aria-checked={isTrial}
                    className={cn(
                      "flex size-[18px] items-center justify-center rounded-[4px]",
                      isTrial ? "bg-[var(--signal)] text-[var(--signal-fg)]" : "bg-[var(--surface)] text-transparent"
                    )}
                  >
                    <Check className="size-3" strokeWidth={2} />
                  </span>
                  <span>Free trial</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsShared((prev) => !prev)}
                  className="flex cursor-pointer items-center gap-2 text-[12px] text-[var(--fg-muted)]"
                >
                  <span
                    role="checkbox"
                    aria-checked={isShared}
                    className={cn(
                      "flex size-[18px] items-center justify-center rounded-[4px]",
                      isShared ? "bg-[var(--signal)] text-[var(--signal-fg)]" : "bg-[var(--surface)] text-transparent"
                    )}
                  >
                    <Check className="size-3" strokeWidth={2} />
                  </span>
                  <span>Split plan</span>
                </button>
              </div>

              {isTrial && (
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] text-[var(--fg-muted)]">Trial ends</span>
                  <Input
                    type="date"
                    value={trialEndDate}
                    onChange={(e) => setTrialEndDate(e.target.value)}
                    className="mono"
                  />
                </label>
              )}

              {isShared && (
                <div className="surface-inset flex flex-col gap-3 p-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-[12px] text-[var(--fg-muted)]">Total price</span>
                      <Input
                        type="text"
                        inputMode="decimal"
                        value={totalPlanPrice}
                        onChange={(e) => handleTotalPlanPriceChange(e.target.value)}
                        className="mono bg-[var(--surface)]"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="text-[12px] text-[var(--fg-muted)]">Members</span>
                      <Input
                        type="text"
                        inputMode="numeric"
                        value={totalMembers}
                        onChange={(e) => handleTotalMembersChange(e.target.value)}
                        className="mono bg-[var(--surface)]"
                      />
                    </label>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[12px] text-[var(--fg-muted)]">Split list</span>
                    <button
                      type="button"
                      onClick={addSplitMember}
                      className="cursor-pointer text-[12px] text-[var(--fg)] hover:opacity-80"
                    >
                      Add member
                    </button>
                  </div>

                  {splitMembersList.map((m, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Input
                        value={m.name}
                        onChange={(e) => updateSplitMemberName(idx, e.target.value)}
                        className="bg-[var(--surface)]"
                      />
                      <button
                        type="button"
                        onClick={() => removeSplitMember(idx)}
                        className="cursor-pointer shrink-0 text-[12px] text-[var(--err)]"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] text-[var(--fg-muted)]">Cancel URL</span>
                <Input
                  placeholder="https://service.com/cancel"
                  value={cancelUrl}
                  onChange={(e) => setCancelUrl(e.target.value)}
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] text-[var(--fg-muted)]">Email</span>
                  <Input
                    placeholder="user@domain.com"
                    value={account}
                    onChange={(e) => setAccount(e.target.value)}
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] text-[var(--fg-muted)]">Website</span>
                  <Input
                    placeholder="spotify.com"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] text-[var(--fg-muted)]">Start date</span>
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mono"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] text-[var(--fg-muted)]">End date</span>
                  <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mono"
                  />
                </label>
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)]">
                <Button
                  className="w-full"
                  onClick={handleSubmit}
                  disabled={!name || (!price && !isTrial)}
                >
                  Add bill
                </Button>
              </div>
            </div>
          )}
        </div>

        {iconOpen && (
          <IconPicker
            selected={selectedIcon}
            onSelect={(icon) => setSelectedIcon(icon)}
            open={iconOpen}
            onClose={() => setIconOpen(false)}
            defaultDomain={website || name}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}
