import { useEffect, useState } from "react"
import {
  Plus,
  ArrowLeftRight,
  Wallet,
  PiggyBank,
  Repeat,
} from "lucide-react"
import { cn } from "@/lib/utils"

export type DesktopView =
  | "dashboard"
  | "transactions"
  | "subscriptions"
  | "budgets"
  | "accounts"
  | "calendar"
  | "stats"
  | "settings"
  | "detail"

interface DesktopSidebarProps {
  currentView: DesktopView
  onNavigate: (view: DesktopView) => void
  onAddSubscription: () => void
  onAddTransaction: () => void
  onAddAccount: () => void
  onAddBudget: () => void
  onSearchClick?: () => void
  activeSubCount?: number
  open?: boolean
}

interface NavItem {
  id: string
  label: string
  target: DesktopView
  views: DesktopView[]
}

const NAV_ITEMS: NavItem[] = [
  { id: "home", label: "Home", target: "dashboard", views: ["dashboard"] },
  { id: "money", label: "Money", target: "transactions", views: ["transactions", "accounts"] },
  { id: "bills", label: "Bills", target: "subscriptions", views: ["subscriptions", "calendar", "detail"] },
  { id: "insights", label: "Insights", target: "stats", views: ["stats", "budgets"] },
  { id: "settings", label: "Settings", target: "settings", views: ["settings"] },
]

export function DesktopSidebar({
  currentView,
  onNavigate,
  onAddSubscription,
  onAddTransaction,
  onAddAccount,
  onAddBudget,
  open = true,
}: DesktopSidebarProps) {
  const [addMenuOpen, setAddMenuOpen] = useState(false)

  useEffect(() => {
    if (!addMenuOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAddMenuOpen(false)
    }
    window.addEventListener("keydown", handleKey)
    return () => window.removeEventListener("keydown", handleKey)
  }, [addMenuOpen])

  if (!open) return null

  const addOptions = [
    { label: "Transaction", icon: ArrowLeftRight, onClick: onAddTransaction },
    { label: "Subscription", icon: Repeat, onClick: onAddSubscription },
    { label: "Account", icon: Wallet, onClick: onAddAccount },
    { label: "Budget", icon: PiggyBank, onClick: onAddBudget },
  ]

  return (
    <aside className="flex w-[196px] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 py-4 select-none">
      <div className="relative mb-3.5">
        <button
          type="button"
          onClick={() => setAddMenuOpen((prev) => !prev)}
          aria-expanded={addMenuOpen}
          className="flex h-9 w-full cursor-pointer items-center gap-1.5 rounded-[6px] bg-[var(--stone)] px-3 text-[12px] font-semibold text-[var(--stone-fg)] transition-all hover:brightness-105"
        >
          <Plus className="size-3.5" strokeWidth={1.75} />
          <span>New</span>
        </button>

        {addMenuOpen ? (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setAddMenuOpen(false)}
            />
            <div
              role="menu"
              className="overlay-surface absolute left-0 right-0 top-full z-50 mt-1 p-1"
            >
              {addOptions.map((option) => {
                const Icon = option.icon
                return (
                  <button
                    key={option.label}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAddMenuOpen(false)
                      option.onClick()
                    }}
                    className="flex h-8 w-full cursor-pointer items-center gap-2 rounded-[6px] px-2.5 text-left text-[12px] text-[var(--fg-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--fg)]"
                  >
                    <Icon className="size-3.5 shrink-0" strokeWidth={1.5} />
                    <span>{option.label}</span>
                  </button>
                )
              })}
            </div>
          </>
        ) : null}
      </div>

      <nav aria-label="Primary navigation" className="flex flex-col gap-1">
        {NAV_ITEMS.map((item) => {
          const isActive = item.views.includes(currentView)
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.target)}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex min-h-[34px] w-full cursor-pointer items-center rounded-[6px] px-2.5 text-left text-[13px] transition-colors",
                isActive
                  ? "bg-[var(--surface)] font-medium text-[var(--fg)]"
                  : "text-[var(--fg-subtle)] hover:bg-[var(--card)] hover:text-[var(--fg)]"
              )}
            >
              {item.label}
            </button>
          )
        })}
      </nav>
    </aside>
  )
}
