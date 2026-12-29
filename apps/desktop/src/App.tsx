import { useState, useEffect } from "react"
import { useAuth } from "@clerk/clerk-react"
import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { DesktopTitlebar } from "@/components/desktop-titlebar"
import { DesktopSidebar, DesktopView } from "@/components/desktop-sidebar"
import { FinanceDashboardView } from "@/components/finance-dashboard-view"
import { SubscriptionsView } from "@/components/subscriptions-view"
import { TransactionsView } from "@/components/transactions-view"
import { AccountsView } from "@/components/accounts-view"
import { BudgetsView } from "@/components/budgets-view"
import { CalendarGrid } from "@/components/calendar-grid"
import { FinanceAnalytics } from "@/components/finance-analytics"
import { SettingsView } from "@/components/settings-view"
import { SubscriptionDetailView } from "@/components/subscription-detail-view"
import { AddSubscriptionSheet } from "@/components/add-subscription-sheet"
import { AddTransactionSheet } from "@/components/add-transaction-sheet"
import { AddAccountSheet } from "@/components/add-account-sheet"
import { AddBudgetSheet } from "@/components/add-budget-sheet"
import { PaymentMethodsSheet } from "@/components/payment-methods-sheet"
import { CommandPalette } from "@/components/command-palette"
import { LandingPage } from "@/components/landing-page"
import { DesktopCallbackPage } from "@/components/desktop-callback-page"
import { Toaster } from "@/components/ui/sonner"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { currentMonthKey, lastMonths, monthLabel } from "@/lib/finance"

export function App() {
  const { isSignedIn, isLoaded } = useAuth()

  const isElectron =
    typeof window !== "undefined" &&
    (!!window.electronAPI?.isElectron ||
      (typeof navigator !== "undefined" &&
        navigator.userAgent.toLowerCase().includes(" electron/")))

  const isCallbackRoute =
    typeof window !== "undefined" &&
    (window.location.pathname.startsWith("/auth/desktop-callback") ||
      window.location.pathname.startsWith("/desktop-callback") ||
      window.location.pathname.includes("callback"))

  const [currentView, setCurrentView] = useState<DesktopView>("dashboard")
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [addSheetOpen, setAddSheetOpen] = useState(false)
  const [addTxnOpen, setAddTxnOpen] = useState(false)
  const [addAccountOpen, setAddAccountOpen] = useState(false)
  const [addBudgetOpen, setAddBudgetOpen] = useState(false)
  const [paymentSheetOpen, setPaymentSheetOpen] = useState(false)
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)

  const subscriptions = useQuery(
    api.subscriptions.list,
    isSignedIn ? {} : "skip"
  )
  const transactions = useQuery(
    api.transactions.list,
    isSignedIn ? {} : "skip"
  )

  const { primaryCurrency, rates } = usePrimaryCurrency()
  const activeSubsCount = subscriptions?.filter((s) => s.isActive !== false).length || 0

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 760px)")
    const apply = () => {
      if (mq.matches) setSidebarOpen(false)
    }
    apply()
    mq.addEventListener("change", apply)
    return () => mq.removeEventListener("change", apply)
  }, [])

  const handleNavigate = (view: DesktopView | string, subId?: string) => {
    if (view === "detail" && subId) {
      setSelectedSubId(subId)
      setCurrentView("detail")
    } else {
      setSelectedSubId(null)
      setCurrentView(view as DesktopView)
    }
  }

  const handleSelectSubscription = (id: string) => {
    setSelectedSubId(id)
    setCurrentView("detail")
  }

  if (!isElectron && isCallbackRoute) {
    return <DesktopCallbackPage />
  }

  if (!isLoaded) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[var(--bg)] text-[var(--fg)]">
        <div className="mb-3 size-6 animate-spin rounded-full border-2 border-[var(--signal)] border-t-transparent" />
        <p className="text-[12px] text-[var(--fg-muted)]">Loading MiniSub</p>
      </div>
    )
  }

  if (!isSignedIn) {
    return (
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--bg)] text-[var(--fg)]">
        <DesktopTitlebar isLanding />
        <main className="flex flex-1 items-center justify-center overflow-y-auto bg-[var(--bg)]">
          <LandingPage />
        </main>
        <Toaster />
      </div>
    )
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--bg)] text-[var(--fg)]">
      <DesktopTitlebar
        activeSubCount={activeSubsCount}
        totalSubCount={subscriptions?.length || 0}
        currentView={currentView}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onAddSubscription={() => setAddSheetOpen(true)}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <DesktopSidebar
          currentView={currentView}
          onNavigate={(v) => handleNavigate(v)}
          onAddSubscription={() => setAddSheetOpen(true)}
          onAddTransaction={() => setAddTxnOpen(true)}
          onAddAccount={() => setAddAccountOpen(true)}
          onAddBudget={() => setAddBudgetOpen(true)}
          onSearchClick={() => setCommandPaletteOpen(true)}
          activeSubCount={activeSubsCount}
          open={sidebarOpen}
        />

        <main className="min-w-0 flex-1 overflow-y-auto bg-[var(--bg)] px-6 py-10 sm:px-9 sm:py-12">
          {currentView === "dashboard" && (
            <FinanceDashboardView
              onNavigate={handleNavigate}
              onSelectSubscription={handleSelectSubscription}
            />
          )}

          {currentView === "subscriptions" && (
            <SubscriptionsView
              onSelectSubscription={handleSelectSubscription}
              onNavigate={handleNavigate}
              onAddSubscription={() => setAddSheetOpen(true)}
            />
          )}

          {currentView === "transactions" && (
            <TransactionsView onNavigate={handleNavigate} />
          )}

          {currentView === "accounts" && (
            <AccountsView
              onNavigate={handleNavigate}
              onAddAccount={() => setAddAccountOpen(true)}
            />
          )}

          {currentView === "budgets" && (
            <BudgetsView
              onNavigate={handleNavigate}
              onAddBudget={() => setAddBudgetOpen(true)}
            />
          )}

          {currentView === "calendar" && (
            <div className="mx-auto flex w-full max-w-[880px] flex-col gap-9 pb-16">
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <div className="flex flex-wrap items-baseline gap-5">
                  <h1 className="page-title">Bills</h1>
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      className="inline-tab"
                      onClick={() => handleNavigate("subscriptions")}
                    >
                      List
                    </button>
                    <button
                      type="button"
                      className="inline-tab"
                      aria-current="true"
                      onClick={() => handleNavigate("calendar")}
                    >
                      Calendar
                    </button>
                  </div>
                </div>
              </div>
              <CalendarGrid
                subscriptions={subscriptions || []}
                onSelectSubscription={handleSelectSubscription}
              />
            </div>
          )}

          {currentView === "stats" && (
            <div className="mx-auto flex w-full max-w-[880px] flex-col gap-10 pb-16">
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <div className="flex flex-wrap items-baseline gap-5">
                  <h1 className="page-title">Insights</h1>
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      className="inline-tab"
                      aria-current="true"
                      onClick={() => handleNavigate("stats")}
                    >
                      Trends
                    </button>
                    <button
                      type="button"
                      className="inline-tab"
                      onClick={() => handleNavigate("budgets")}
                    >
                      Budgets
                    </button>
                  </div>
                </div>
                <span className="mono text-[12px] text-[var(--fg-muted)]">
                  {monthLabel(currentMonthKey())}
                </span>
              </div>
              <FinanceAnalytics
                transactions={transactions || []}
                months={lastMonths(6)}
                currentMonth={currentMonthKey()}
                primaryCurrency={primaryCurrency}
                rates={rates}
              />
            </div>
          )}

          {currentView === "settings" && (
            <SettingsView
              onOpenPaymentMethods={() => setPaymentSheetOpen(true)}
            />
          )}

          {currentView === "detail" && selectedSubId && (
            <SubscriptionDetailView
              subscriptionId={selectedSubId}
              onBack={() => setCurrentView("subscriptions")}
              onSelectSubscription={handleSelectSubscription}
            />
          )}
        </main>
      </div>

      <AddSubscriptionSheet
        open={addSheetOpen}
        onOpenChange={setAddSheetOpen}
      />

      <AddTransactionSheet
        open={addTxnOpen}
        onOpenChange={setAddTxnOpen}
      />

      <AddAccountSheet
        open={addAccountOpen}
        onOpenChange={setAddAccountOpen}
      />

      <AddBudgetSheet
        open={addBudgetOpen}
        onOpenChange={setAddBudgetOpen}
      />

      <PaymentMethodsSheet
        open={paymentSheetOpen}
        onOpenChange={setPaymentSheetOpen}
      />

      <CommandPalette
        open={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
        onNavigate={handleNavigate}
        onAddSubscription={() => setAddSheetOpen(true)}
        onAddTransaction={() => setAddTxnOpen(true)}
        onAddAccount={() => setAddAccountOpen(true)}
        onAddBudget={() => setAddBudgetOpen(true)}
        onOpenPaymentMethods={() => setPaymentSheetOpen(true)}
      />

      <Toaster />
    </div>
  )
}
