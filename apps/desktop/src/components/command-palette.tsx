import { useState, useEffect, useMemo, useRef, useCallback } from "react"
import { useQuery } from "convex/react"
import { useAuth, useClerk } from "@clerk/clerk-react"
import { api } from "@/convex/_generated/api"
import { X } from "lucide-react"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { convertAndFormat } from "@/lib/currency"
import { financeCategoryMeta } from "@/lib/finance"
import { currencies } from "@/lib/constants"
import { cn } from "@/lib/utils"

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onNavigate: (view: string, subId?: string) => void
  onAddSubscription?: () => void
  onAddTransaction?: () => void
  onAddAccount?: () => void
  onAddBudget?: () => void
  onOpenPaymentMethods?: () => void
}

export function CommandPalette({
  open,
  onOpenChange,
  onNavigate,
  onAddSubscription,
  onAddTransaction,
  onAddAccount,
  onAddBudget,
  onOpenPaymentMethods,
}: CommandPaletteProps) {
  const { isSignedIn } = useAuth()
  const { signOut } = useClerk()
  const { primaryCurrency, setPrimaryCurrency, rates } = usePrimaryCurrency()
  const subscriptions = useQuery(api.subscriptions.list, isSignedIn ? {} : "skip")
  const transactions = useQuery(api.transactions.list, isSignedIn ? { limit: 50 } : "skip")

  const [query, setQuery] = useState("")
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      const timer = requestAnimationFrame(() => {
        inputRef.current?.focus()
      })
      return () => cancelAnimationFrame(timer)
    }
  }, [open])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        onOpenChange(!open)
      } else if (open && e.key === "Escape") {
        e.preventDefault()
        onOpenChange(false)
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [open, onOpenChange])

  const filteredSubs = useMemo(() => {
    if (!subscriptions) return []
    const q = query.trim().toLowerCase()
    if (!q) return subscriptions.slice(0, 5)
    return subscriptions
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          (s.account && s.account.toLowerCase().includes(q))
      )
      .slice(0, 5)
  }, [subscriptions, query])

  const filteredTxns = useMemo(() => {
    if (!transactions) return []
    const q = query.trim().toLowerCase()
    if (!q) return transactions.slice(0, 4)
    return transactions
      .filter((t) => {
        const meta = financeCategoryMeta(t.category)
        return (
          (t.note || "").toLowerCase().includes(q) ||
          meta.label.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
        )
      })
      .slice(0, 4)
  }, [transactions, query])

  const quickActions = useMemo(() => {
    const q = query.trim().toLowerCase()
    const actions = [
      { id: "nav-dashboard", label: "Home", meta: "dashboard", run: () => { onOpenChange(false); onNavigate("dashboard") } },
      { id: "nav-txns", label: "Ledger", meta: "transactions", run: () => { onOpenChange(false); onNavigate("transactions") } },
      { id: "nav-accounts", label: "Accounts", meta: "accounts", run: () => { onOpenChange(false); onNavigate("accounts") } },
      { id: "nav-subs", label: "Bills", meta: "subscriptions", run: () => { onOpenChange(false); onNavigate("subscriptions") } },
      { id: "nav-calendar", label: "Calendar", meta: "calendar", run: () => { onOpenChange(false); onNavigate("calendar") } },
      { id: "nav-stats", label: "Trends", meta: "stats", run: () => { onOpenChange(false); onNavigate("stats") } },
      { id: "nav-budgets", label: "Budgets", meta: "budgets", run: () => { onOpenChange(false); onNavigate("budgets") } },
      { id: "nav-settings", label: "Settings", meta: "settings", run: () => { onOpenChange(false); onNavigate("settings") } },
      { id: "add-txn", label: "Add entry", meta: "new", run: () => { onOpenChange(false); onAddTransaction?.() } },
      { id: "add-sub", label: "Add bill", meta: "new", run: () => { onOpenChange(false); onAddSubscription?.() } },
      { id: "add-acc", label: "Add account", meta: "new", run: () => { onOpenChange(false); onAddAccount?.() } },
      { id: "add-budget", label: "Add budget", meta: "new", run: () => { onOpenChange(false); onAddBudget?.() } },
      { id: "cards", label: "Cards", meta: "vault", run: () => { onOpenChange(false); onOpenPaymentMethods?.() } },
      { id: "logout", label: "Sign out", meta: "account", run: () => { onOpenChange(false); signOut() } },
    ]
    if (!q) return actions
    return actions.filter(
      (a) => a.label.toLowerCase().includes(q) || a.meta.toLowerCase().includes(q)
    )
  }, [
    query,
    onNavigate,
    onOpenChange,
    onAddTransaction,
    onAddSubscription,
    onAddAccount,
    onAddBudget,
    onOpenPaymentMethods,
    signOut,
  ])

  const currencyActions = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q.includes("idr") && !q.includes("usd") && !q.includes("curr")) return []
    return currencies
      .filter((c) => c.value.toLowerCase().includes(q) || q.includes("curr"))
      .map((c) => ({
        id: `currency-${c.value}`,
        label: `Currency ${c.value}`,
        meta: c.value,
        run: () => {
          setPrimaryCurrency(c.value)
          onOpenChange(false)
        },
      }))
  }, [query, setPrimaryCurrency, onOpenChange])

  const allItems = useMemo(() => {
    const items: Array<{ id: string; label: string; meta: string; action: () => void }> = []
    quickActions.forEach((qa) => items.push({ id: qa.id, label: qa.label, meta: qa.meta, action: qa.run }))
    filteredSubs.forEach((sub) =>
      items.push({
        id: `sub-${sub._id}`,
        label: sub.name,
        meta: convertAndFormat(sub.price, sub.currency, primaryCurrency, rates),
        action: () => {
          onOpenChange(false)
          onNavigate("detail", sub._id)
        },
      })
    )
    filteredTxns.forEach((txn) => {
      const cat = financeCategoryMeta(txn.category)
      items.push({
        id: `txn-${txn._id}`,
        label: txn.note || cat.label,
        meta: convertAndFormat(txn.amount, txn.currency, primaryCurrency, rates),
        action: () => {
          onOpenChange(false)
          onNavigate("transactions")
        },
      })
    })
    currencyActions.forEach((ca) => items.push({ id: ca.id, label: ca.label, meta: ca.meta, action: ca.run }))
    return items
  }, [quickActions, filteredSubs, filteredTxns, currencyActions, primaryCurrency, rates, onNavigate, onOpenChange])

  const handleInputKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault()
        setSelectedIndex((prev) => (prev + 1) % (allItems.length || 1))
      } else if (e.key === "ArrowUp") {
        e.preventDefault()
        setSelectedIndex((prev) => (prev <= 0 ? (allItems.length || 1) - 1 : prev - 1))
      } else if (e.key === "Enter") {
        e.preventDefault()
        allItems[selectedIndex]?.action()
      }
    },
    [allItems, selectedIndex]
  )

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#0a0a0f]/75 px-4 pt-16 pb-6"
      onClick={() => onOpenChange(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        className="overlay-surface w-full max-w-[500px] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <h2 className="text-[15px] font-medium text-[var(--fg)]">Search</h2>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close dialog"
            className="flex size-8 cursor-pointer items-center justify-center rounded-[6px] text-[var(--fg-muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)]"
          >
            <X className="size-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex flex-col gap-3 p-5">
          <input
            ref={inputRef}
            type="text"
            placeholder="Jump to route, bill, or entry"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setSelectedIndex(0)
            }}
            onKeyDown={handleInputKeyDown}
            aria-label="Search palette"
            className="zen-input focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[var(--ring)]"
          />

          <div className="max-h-[55vh] overflow-y-auto">
            {allItems.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-[var(--fg-subtle)]">
                No matches
              </p>
            ) : (
              <div className="flex flex-col">
                {allItems.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.action}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={cn(
                      "zen-row-compact cursor-pointer px-2 rounded-[6px]",
                      selectedIndex === idx ? "bg-[var(--surface)] text-[var(--fg)]" : "hover:bg-[var(--surface)]/50"
                    )}
                  >
                    <span className="truncate text-[13px] text-[var(--fg)]">
                      {item.label}
                    </span>
                    <span className="mono shrink-0 text-[11px] text-[var(--fg-subtle)]">
                      {item.meta}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
