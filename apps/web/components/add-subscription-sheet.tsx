"use client"

import { useState, useCallback } from "react"
import { useMutation, useQuery } from "convex/react"
import { useAuth } from "@clerk/nextjs"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { ArrowLeft, Plus, X, Trash2 } from "lucide-react"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import dynamic from "next/dynamic"
import { TemplateList } from "@/components/template-list"
import { DynamicIcon } from "@/components/dynamic-icon"
import { toast } from "sonner"
import { cn, isCardExpired } from "@/lib/utils"
import { categories, currencies, billingCycles } from "@/lib/constants"

const IconPicker = dynamic(
  () => import("@/components/icon-picker").then((m) => m.IconPicker),
  { ssr: false }
)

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
  ) as
    | Array<{
        _id: string
        name: string
        type: string
        last4?: string
        expiryMonth?: number
        expiryYear?: number
      }>
    | undefined
  const accounts = useQuery(
    api.accounts.list,
    isSignedIn && open ? {} : "skip"
  ) as
    | Array<{
        _id: string
        name: string
        type: string
        balance: number
        currency: string
        isArchived?: boolean
      }>
    | undefined

  const [step, setStep] = useState(1)
  const [iconOpen, setIconOpen] = useState(false)

  const [name, setName] = useState("")
  const [price, setPrice] = useState("")
  const [currency, setCurrency] = useState("USD")
  const [cycle, setCycle] = useState("monthly")
  const [category, setCategory] = useState("entertainment")
  const [startDate, setStartDate] = useState(
    new Date().toISOString().split("T")[0]
  )
  const [endDate, setEndDate] = useState("")
  const [account, setAccount] = useState("")
  const [website, setWebsite] = useState("")
  const [selectedIcon, setSelectedIcon] = useState<string | null>(null)
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState("")
  const [selectedAccountId, setSelectedAccountId] = useState("")

  const [isTrial, setIsTrial] = useState(false)
  const [trialEndDate, setTrialEndDate] = useState("")
  const [cancelUrl, setCancelUrl] = useState("")

  const [isShared, setIsShared] = useState(false)
  const [totalPlanPrice, setTotalPlanPrice] = useState("")
  const [totalMembers, setTotalMembers] = useState("4")
  const [splitMembersList, setSplitMembersList] = useState<
    Array<{ name: string; shareAmount: number }>
  >([])

  const resetForm = () => {
    setStep(1)
    setName("")
    setPrice("")
    setCurrency("USD")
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
    setSplitMembersList([
      ...splitMembersList,
      { name: `Member ${count}`, shareAmount: share },
    ])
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
        accountId: selectedAccountId
          ? (selectedAccountId as Id<"accounts">)
          : undefined,
        splitMembers:
          isShared && splitMembersList.length > 0 ? splitMembersList : undefined,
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
        side="bottom"
        className="flex max-h-[90vh] flex-col overflow-hidden rounded-t-[10px]"
        showCloseButton={false}
      >
        <SheetHeader className="flex-row items-center gap-2 border-b border-border-subtle px-5 py-4">
          {step === 2 && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setStep(1)}
              aria-label="Back"
            >
              <ArrowLeft className="size-4" />
            </Button>
          )}
          <SheetTitle className="flex-1">
            {step === 1 ? "Add bill" : "Bill details"}
          </SheetTitle>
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

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {step === 1 ? (
            <div className="flex flex-1 flex-col overflow-hidden p-5">
              <Button
                variant="secondary"
                className="mb-4 w-full shrink-0"
                onClick={() => setStep(2)}
              >
                <Plus className="size-4" />
                Create custom
              </Button>
              <div className="min-h-0 flex-1 overflow-hidden">
                <TemplateList onSelect={handleTemplateSelect} />
              </div>
            </div>
          ) : (
            <>
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
                <button
                  type="button"
                  onClick={() => setIconOpen(true)}
                  className="flex w-full items-center gap-3 rounded-[6px] bg-bg-well p-3 text-left transition-colors hover:bg-surface"
                >
                  <span className="flex size-9 items-center justify-center rounded-[6px] bg-surface text-fg">
                    {selectedIcon ? (
                      <DynamicIcon name={selectedIcon} className="size-4" />
                    ) : (
                      <Plus className="size-4" />
                    )}
                  </span>
                  <span className="text-[13px] text-fg-muted">Choose icon</span>
                </button>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] text-fg-muted">Name</span>
                  <Input
                    placeholder="Spotify"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] text-fg-muted">
                      {isShared ? "Your share" : "Price"}
                    </span>
                    <Input
                      type="number"
                      inputMode="decimal"
                      placeholder="0"
                      step="0.01"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="numeral"
                    />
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
                    <span className="text-[12px] text-fg-muted">Cycle</span>
                    <select
                      value={cycle}
                      onChange={(e) => setCycle(e.target.value)}
                      className="flex h-[38px] w-full rounded-[6px] border-0 bg-bg-well px-3 text-[13px] text-fg"
                    >
                      {billingCycles.map((bc) => (
                        <option key={bc.value} value={bc.value}>
                          {bc.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] text-fg-muted">Category</span>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="flex h-[38px] w-full rounded-[6px] border-0 bg-bg-well px-3 text-[13px] text-fg"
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

                <div className="flex flex-wrap items-center gap-6 border-y border-border-subtle py-3 text-[13px]">
                  <button
                    type="button"
                    aria-pressed={isTrial}
                    onClick={() => setIsTrial(!isTrial)}
                    className={cn(
                      "border-b pb-0.5 transition-colors",
                      isTrial
                        ? "border-fg font-medium text-fg"
                        : "border-transparent text-fg-subtle hover:text-fg"
                    )}
                  >
                    Free trial
                  </button>
                  <button
                    type="button"
                    aria-pressed={isShared}
                    onClick={() => setIsShared(!isShared)}
                    className={cn(
                      "border-b pb-0.5 transition-colors",
                      isShared
                        ? "border-fg font-medium text-fg"
                        : "border-transparent text-fg-subtle hover:text-fg"
                    )}
                  >
                    Split plan
                  </button>
                </div>

                {isTrial && (
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] text-fg-muted">
                      Trial end date
                    </span>
                    <Input
                      type="date"
                      value={trialEndDate}
                      onChange={(e) => setTrialEndDate(e.target.value)}
                      className="numeral"
                    />
                  </label>
                )}

                {isShared && (
                  <div className="space-y-3 rounded-[6px] bg-bg-well p-3.5">
                    <div className="grid grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1.5">
                        <span className="text-[12px] text-fg-muted">
                          Total price
                        </span>
                        <Input
                          type="number"
                          inputMode="decimal"
                          placeholder="0"
                          step="0.01"
                          value={totalPlanPrice}
                          onChange={(e) =>
                            handleTotalPlanPriceChange(e.target.value)
                          }
                          className="numeral bg-surface"
                        />
                      </label>
                      <label className="flex flex-col gap-1.5">
                        <span className="text-[12px] text-fg-muted">
                          Members
                        </span>
                        <Input
                          type="number"
                          inputMode="numeric"
                          min="1"
                          value={totalMembers}
                          onChange={(e) =>
                            handleTotalMembersChange(e.target.value)
                          }
                          className="numeral bg-surface"
                        />
                      </label>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] text-fg-muted">
                          Shared with
                        </span>
                        <button
                          type="button"
                          onClick={addSplitMember}
                          className="text-[12px] text-fg transition-opacity hover:opacity-80"
                        >
                          Add member
                        </button>
                      </div>
                      {splitMembersList.map((m, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <Input
                            placeholder={`Member ${idx + 1}`}
                            value={m.name}
                            onChange={(e) =>
                              updateSplitMemberName(idx, e.target.value)
                            }
                            className="h-8 flex-1 bg-surface text-[12px]"
                          />
                          <button
                            type="button"
                            onClick={() => removeSplitMember(idx)}
                            aria-label="Remove member"
                            className="inline-flex size-8 items-center justify-center rounded-[6px] text-fg-muted hover:bg-surface hover:text-err"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] text-fg-muted">Card</span>
                    <select
                      value={selectedPaymentMethodId}
                      onChange={(e) => setSelectedPaymentMethodId(e.target.value)}
                      className="flex h-[38px] w-full rounded-[6px] border-0 bg-bg-well px-3 text-[13px] text-fg"
                    >
                      <option value="">None</option>
                      {paymentMethods?.map((pm) => (
                        <option key={pm._id} value={pm._id}>
                          {pm.name}
                          {pm.last4 ? ` ${pm.last4}` : ""}
                          {isCardExpired(pm.expiryMonth, pm.expiryYear)
                            ? " expired"
                            : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] text-fg-muted">Account</span>
                    <select
                      value={selectedAccountId}
                      onChange={(e) => setSelectedAccountId(e.target.value)}
                      className="flex h-[38px] w-full rounded-[6px] border-0 bg-bg-well px-3 text-[13px] text-fg"
                    >
                      <option value="">None</option>
                      {accounts
                        ?.filter((a) => !a.isArchived)
                        .map((acc) => (
                          <option key={acc._id} value={acc._id}>
                            {acc.name}
                          </option>
                        ))}
                    </select>
                  </label>
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] text-fg-muted">Cancel URL</span>
                  <Input
                    placeholder="https://example.com/cancel"
                    value={cancelUrl}
                    onChange={(e) => setCancelUrl(e.target.value)}
                  />
                </label>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] text-fg-muted">Email</span>
                    <Input
                      placeholder="name@example.com"
                      value={account}
                      onChange={(e) => setAccount(e.target.value)}
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] text-fg-muted">Website</span>
                    <Input
                      placeholder="spotify.com"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] text-fg-muted">Start date</span>
                    <Input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="numeral"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] text-fg-muted">End date</span>
                    <Input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="numeral"
                    />
                  </label>
                </div>
              </div>

              <div className="shrink-0 border-t border-border-subtle px-5 py-4">
                <Button
                  className="w-full"
                  onClick={handleSubmit}
                  disabled={!name || (!price && !isTrial)}
                >
                  Add bill
                </Button>
              </div>
            </>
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
