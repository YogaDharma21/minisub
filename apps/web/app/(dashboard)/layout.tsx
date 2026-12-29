"use client"

import { useState, useEffect } from "react"
import { Show } from "@clerk/nextjs"
import { TopNavbar } from "@/components/top-navbar"
import { BottomNav } from "@/components/bottom-nav"
import { AddSubscriptionSheet } from "@/components/add-subscription-sheet"
import { AddTransactionSheet } from "@/components/add-transaction-sheet"
import { AddAccountSheet } from "@/components/add-account-sheet"
import { AddBudgetSheet } from "@/components/add-budget-sheet"
import { QuickAddSheet, QuickAddKind } from "@/components/quick-add-sheet"
import { PaymentMethodsSheet } from "@/components/payment-methods-sheet"
import { CommandPalette } from "@/components/command-palette"
import { LandingPage } from "@/components/landing-page"
import { AutoNotificationManager } from "@/components/auto-notification-manager"
import { OPEN_ADD_SUBSCRIPTION_EVENT } from "@/lib/add-subscription-event"
import { OPEN_ADD_BUDGET_EVENT } from "@/lib/add-budget-event"

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [addOpen, setAddOpen] = useState(false)
  const [addTxnOpen, setAddTxnOpen] = useState(false)
  const [addAccountOpen, setAddAccountOpen] = useState(false)
  const [addBudgetOpen, setAddBudgetOpen] = useState(false)
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [cmdPaletteOpen, setCmdPaletteOpen] = useState(false)
  const [paymentMethodsOpen, setPaymentMethodsOpen] = useState(false)

  useEffect(() => {
    const openAdd = () => setAddOpen(true)
    const openBudget = () => setAddBudgetOpen(true)
    window.addEventListener(OPEN_ADD_SUBSCRIPTION_EVENT, openAdd)
    window.addEventListener(OPEN_ADD_BUDGET_EVENT, openBudget)
    return () => {
      window.removeEventListener(OPEN_ADD_SUBSCRIPTION_EVENT, openAdd)
      window.removeEventListener(OPEN_ADD_BUDGET_EVENT, openBudget)
    }
  }, [])

  return (
    <>
      <Show when="signed-in">
        <div className="min-h-screen bg-bg text-fg">
          <TopNavbar
            onSearchClick={() => setCmdPaletteOpen(true)}
            onAddClick={() => setQuickAddOpen(true)}
          />
          <AutoNotificationManager />

          <main className="mx-auto w-full max-w-[880px] px-4 pt-7 pb-24 sm:px-6 md:pt-12 md:pb-20">
            {children}
          </main>

          <BottomNav onAddClick={() => setQuickAddOpen(true)} />

          <QuickAddSheet
            open={quickAddOpen}
            onOpenChange={setQuickAddOpen}
            onSelect={(kind: QuickAddKind) => {
              setQuickAddOpen(false)
              if (kind === "transaction") setAddTxnOpen(true)
              else if (kind === "subscription") setAddOpen(true)
              else if (kind === "account") setAddAccountOpen(true)
              else if (kind === "budget") setAddBudgetOpen(true)
            }}
          />

          <AddSubscriptionSheet open={addOpen} onOpenChange={setAddOpen} />
          <AddTransactionSheet open={addTxnOpen} onOpenChange={setAddTxnOpen} />
          <AddAccountSheet open={addAccountOpen} onOpenChange={setAddAccountOpen} />
          <AddBudgetSheet open={addBudgetOpen} onOpenChange={setAddBudgetOpen} />

          <PaymentMethodsSheet
            open={paymentMethodsOpen}
            onOpenChange={setPaymentMethodsOpen}
          />

          <CommandPalette
            open={cmdPaletteOpen}
            onOpenChange={setCmdPaletteOpen}
            onAddSubscription={() => setAddOpen(true)}
            onAddTransaction={() => setAddTxnOpen(true)}
            onAddBudget={() => setAddBudgetOpen(true)}
            onOpenPaymentMethods={() => setPaymentMethodsOpen(true)}
          />
        </div>
      </Show>
      <Show when="signed-out">
        <LandingPage />
      </Show>
    </>
  )
}
