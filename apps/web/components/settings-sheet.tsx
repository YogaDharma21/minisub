"use client"

import { useState } from "react"
import { useQuery, useMutation } from "convex/react"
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
import { currencies, getSymbol } from "@/lib/constants"
import {
  requestWebPushPermission,
  sendWebPushNotification,
} from "@/lib/notifications"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

interface SettingsSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function SettingsSheet({ open, onOpenChange }: SettingsSheetProps) {
  const { isSignedIn } = useAuth()

  const userSettings = useQuery(api.userSettings.get, isSignedIn ? {} : "skip")
  const updateSettings = useMutation(api.userSettings.update)

  const { primaryCurrency, setPrimaryCurrency } = usePrimaryCurrency()
  const [localReminderDays, setLocalReminderDays] = useState<number | null>(null)
  const [localWebPush, setLocalWebPush] = useState<boolean | null>(null)
  const [localBudgetCap, setLocalBudgetCap] = useState<string | null>(null)

  const reminderDays = localReminderDays ?? userSettings?.reminderDays ?? 3
  const webPushEnabled = localWebPush ?? userSettings?.webPushEnabled ?? false
  const budgetCap =
    localBudgetCap ??
    (userSettings?.monthlyBudgetCap !== undefined
      ? String(userSettings.monthlyBudgetCap)
      : "")

  const handleCurrencyChange = async (val: string) => {
    await setPrimaryCurrency(val)
    toast.success(`Currency set to ${val}`)
  }

  const handleReminderDaysChange = async (days: number) => {
    setLocalReminderDays(days)
    try {
      await updateSettings({ reminderDays: days })
      toast.success(
        days === 0 ? "Reminder set to due date" : `Reminder set to ${days}d before`
      )
    } catch {
      toast.error("Failed to update reminder timing")
    }
  }

  const handleSaveBudgetCap = async () => {
    const val = budgetCap.trim() ? parseFloat(budgetCap.trim()) : undefined
    try {
      await updateSettings({ monthlyBudgetCap: val })
      toast.success(
        val
          ? `Monthly cap set to ${getSymbol(primaryCurrency)}${val}`
          : "Monthly cap cleared"
      )
    } catch {
      toast.error("Failed to save monthly cap")
    }
  }

  const handleToggleWebPush = async () => {
    if (!webPushEnabled) {
      const granted = await requestWebPushPermission()
      if (granted) {
        setLocalWebPush(true)
        try {
          await updateSettings({ webPushEnabled: true })
          toast.success("Push alerts enabled")
          sendWebPushNotification(
            "MiniSub alerts enabled",
            "You will receive billing and trial reminders."
          )
        } catch {
          toast.error("Failed to save notification setting")
        }
      } else {
        toast.error("Browser notification permission denied")
      }
    } else {
      setLocalWebPush(false)
      try {
        await updateSettings({ webPushEnabled: false })
        toast.success("Push alerts disabled")
      } catch {
        toast.error("Failed to update notification setting")
      }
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
          <SheetTitle>Preferences</SheetTitle>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => onOpenChange(false)}
            aria-label="Close"
          >
            <X className="size-4" />
          </Button>
        </SheetHeader>

        <div className="flex flex-col gap-5 p-5">
          {/* Primary currency */}
          <div className="flex items-center justify-between gap-4 border-b border-border-subtle pb-4">
            <span className="text-[13px] text-fg">Currency</span>
            <select
              value={primaryCurrency}
              onChange={(e) => handleCurrencyChange(e.target.value)}
              aria-label="Primary currency"
              className="h-9 rounded-[6px] border-0 bg-bg-well px-3 text-[13px] text-fg"
            >
              {currencies.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* Monthly cap */}
          <div className="flex flex-col gap-2.5 border-b border-border-subtle pb-4">
            <label className="text-[12px] text-fg-muted">
              Monthly cap {primaryCurrency}
            </label>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                inputMode="decimal"
                placeholder="0"
                step="0.01"
                value={budgetCap}
                onChange={(e) => setLocalBudgetCap(e.target.value)}
                className="numeral flex-1"
              />
              <Button size="sm" onClick={handleSaveBudgetCap}>
                Save
              </Button>
            </div>
          </div>

          {/* Reminder timing */}
          <div className="flex items-center justify-between gap-4 border-b border-border-subtle pb-4">
            <span className="text-[13px] text-fg">Reminders</span>
            <div className="flex items-center gap-4">
              {[
                { days: 3, label: "3d" },
                { days: 1, label: "1d" },
                { days: 0, label: "0d" },
              ].map((item) => (
                <button
                  key={item.days}
                  type="button"
                  onClick={() => handleReminderDaysChange(item.days)}
                  aria-pressed={reminderDays === item.days}
                  className={cn(
                    "numeral inline-flex min-h-[28px] items-center border-b pb-0.5 text-[13px] transition-colors",
                    reminderDays === item.days
                      ? "border-fg font-medium text-fg"
                      : "border-transparent text-fg-subtle hover:text-fg"
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Web Push alerts */}
          <div className="flex items-center justify-between gap-4">
            <span className="text-[13px] text-fg">Browser alerts</span>
            <button
              type="button"
              onClick={handleToggleWebPush}
              aria-pressed={webPushEnabled}
              className={cn(
                "text-[12px] font-medium transition-colors",
                webPushEnabled
                  ? "text-signal"
                  : "text-fg-muted hover:text-fg"
              )}
            >
              {webPushEnabled ? "Enabled" : "Off"}
            </button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
