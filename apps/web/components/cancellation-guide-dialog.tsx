"use client"

import * as React from "react"
import { useState, useMemo } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { getCancellationGuide } from "@/lib/default-templates"
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

function safeHttpUrl(raw?: string | null): string | null {
  if (!raw) return null
  try {
    const u = new URL(raw)
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null
  } catch {
    return null
  }
}

interface CancellationGuideDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  subscriptionName: string
  customCancelUrl?: string
}

export function CancellationGuideDialog({
  open,
  onOpenChange,
  subscriptionName,
  customCancelUrl,
}: CancellationGuideDialogProps) {
  const guide = useMemo(
    () => getCancellationGuide(subscriptionName, customCancelUrl),
    [subscriptionName, customCancelUrl]
  )

  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({})
  const [prevDialogKey, setPrevDialogKey] = useState(`${open}:${subscriptionName}`)
  const currentDialogKey = `${open}:${subscriptionName}`
  if (prevDialogKey !== currentDialogKey) {
    setPrevDialogKey(currentDialogKey)
    if (open) {
      setCheckedSteps({})
    }
  }

  const toggleStep = (index: number) => {
    setCheckedSteps((prev) => ({
      ...prev,
      [index]: !prev[index],
    }))
  }

  const completedCount = useMemo(
    () => guide.steps.filter((_, idx) => !!checkedSteps[idx]).length,
    [guide.steps, checkedSteps]
  )

  const rawTargetUrl =
    guide.cancelUrl ||
    `https://www.google.com/search?q=${encodeURIComponent(
      `how to cancel ${subscriptionName} subscription`
    )}`
  const targetUrl = safeHttpUrl(rawTargetUrl)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle>How to cancel {subscriptionName}</DialogTitle>
          <DialogDescription>
            {completedCount} of {guide.steps.length} completed
          </DialogDescription>
        </DialogHeader>

        <div className="flex max-h-[260px] flex-col overflow-y-auto">
          {guide.steps.map((step, index) => {
            const isDone = !!checkedSteps[index]
            return (
              <button
                key={index}
                type="button"
                onClick={() => toggleStep(index)}
                className="flex w-full items-start gap-3 border-b border-border-subtle py-3 text-left last:border-b-0"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 inline-flex size-[18px] shrink-0 items-center justify-center rounded-[4px] transition-colors",
                    isDone
                      ? "bg-signal text-signal-fg"
                      : "bg-surface text-transparent"
                  )}
                >
                  <Check className="size-3" />
                </span>
                <span
                  className={cn(
                    "text-[13px] leading-relaxed",
                    isDone ? "text-fg-subtle line-through" : "text-fg"
                  )}
                >
                  {step}
                </span>
              </button>
            )
          })}
        </div>

        {targetUrl ? (
          <a
            href={targetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="numeral block truncate rounded-[6px] bg-bg-well px-3 py-2.5 text-[12px] text-fg-muted transition-colors hover:text-fg"
          >
            {guide.cancelUrl || `Search how to cancel ${subscriptionName}`}
          </a>
        ) : (
          <span className="numeral block truncate rounded-[6px] bg-bg-well px-3 py-2.5 text-[12px] text-fg-subtle">
            {guide.cancelUrl || `Search how to cancel ${subscriptionName}`}
          </span>
        )}

        <DialogFooter className="flex-row items-center justify-between gap-2 sm:justify-between">
          {completedCount > 0 ? (
            <button
              type="button"
              onClick={() => setCheckedSteps({})}
              className="text-[12px] text-fg-muted transition-colors hover:text-fg"
            >
              Reset
            </button>
          ) : (
            <span />
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
