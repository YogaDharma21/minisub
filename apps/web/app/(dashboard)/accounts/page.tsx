"use client"

import { useMemo, useState } from "react"
import { useMutation, useQuery } from "convex/react"
import { useAuth } from "@clerk/nextjs"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { SectionHeader } from "@/components/section-nav"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { AddAccountSheet } from "@/components/add-account-sheet"
import { ReconcileAccountDialog } from "@/components/reconcile-account-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { convertCurrency, formatCurrencyAmount } from "@/lib/currency"
import { accountTypeMeta } from "@/lib/finance"
import { moneyTabs } from "@/lib/navigation"
import { toast } from "sonner"

type AccountDoc = {
  _id: string
  name: string
  type: string
  balance: number
  currency: string
  icon: string
  color: string
  last4?: string
  isArchived?: boolean
}

export default function AccountsPage() {
  useDocumentTitle("Accounts")
  const { isSignedIn } = useAuth()
  const accounts = useQuery(
    api.accounts.list,
    isSignedIn ? { includeArchived: true } : "skip"
  )
  const archiveMutation = useMutation(api.accounts.archive)
  const removeMutation = useMutation(api.accounts.remove)

  const { primaryCurrency, rates } = usePrimaryCurrency()

  const [addOpen, setAddOpen] = useState(false)
  const [editing, setEditing] = useState<AccountDoc | null>(null)
  const [reconciling, setReconciling] = useState<AccountDoc | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AccountDoc | null>(null)

  const { active, archived, totalNetWorth } = useMemo(() => {
    const all = accounts || []
    const activeList = all.filter((a) => !a.isArchived)
    const archivedList = all.filter((a) => a.isArchived)
    const net = activeList.reduce(
      (s, a) => s + convertCurrency(a.balance, a.currency, primaryCurrency, rates),
      0
    )
    return { active: activeList, archived: archivedList, totalNetWorth: net }
  }, [accounts, primaryCurrency, rates])

  const handleArchive = async (a: AccountDoc) => {
    try {
      await archiveMutation({ id: a._id as Id<"accounts"> })
      toast.success(a.isArchived ? "Account restored" : "Account archived")
    } catch {
      toast.error("Failed to update account")
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await removeMutation({ id: deleteTarget._id as Id<"accounts"> })
      toast.success("Account deleted")
      setDeleteTarget(null)
    } catch {
      toast.error("Failed to delete account")
    }
  }

  return (
    <div className="flex flex-col gap-9">
      <SectionHeader
        title="Money"
        tabs={moneyTabs}
        action={
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="text-[12px] text-fg-muted transition-colors hover:text-fg"
          >
            Add account
          </button>
        }
      />

      <section className="flex flex-col gap-1.5">
        <p className="label">Total balance</p>
        {accounts === undefined ? (
          <Skeleton className="h-12 w-60 rounded-[8px]" />
        ) : (
          <p className="display-number text-[clamp(36px,5vw,56px)] text-fg">
            {formatCurrencyAmount(totalNetWorth, primaryCurrency)}
          </p>
        )}
      </section>

      {accounts === undefined ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-14 w-full rounded-[6px]" />
          <Skeleton className="h-14 w-full rounded-[6px]" />
        </div>
      ) : active.length === 0 && archived.length === 0 ? (
        <p className="py-6 text-[13px] text-fg-subtle">
          No accounts yet. Select Add account to track balances.
        </p>
      ) : (
        <div className="flex flex-col gap-10">
          {active.length > 0 && (
            <div className="flex flex-col">
              {active.map((a) => {
                const meta = accountTypeMeta(a.type)
                return (
                  <div key={a._id} className="zen-row flex-wrap">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate text-[14px] text-fg">
                        {a.name}
                      </span>
                      <span className="text-[12px] text-fg-subtle">
                        {meta.label}
                        {a.last4 ? ` ${a.last4}` : ""}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                      <div className="text-right">
                        <span className="numeral whitespace-nowrap text-[15px] text-fg">
                          {formatCurrencyAmount(
                            convertCurrency(
                              a.balance,
                              a.currency,
                              primaryCurrency,
                              rates
                            ),
                            primaryCurrency
                          )}
                        </span>
                        {a.currency !== primaryCurrency && (
                          <span className="numeral block text-[11px] text-fg-subtle">
                            {formatCurrencyAmount(a.balance, a.currency)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-[12px]">
                        <button
                          type="button"
                          onClick={() => setReconciling(a)}
                          className="text-fg-muted transition-colors hover:text-fg"
                        >
                          Reconcile
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditing(a)}
                          className="text-fg-muted transition-colors hover:text-fg"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleArchive(a)}
                          className="text-fg-muted transition-colors hover:text-fg"
                        >
                          Archive
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(a)}
                          className="text-err transition-opacity hover:opacity-80"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {archived.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="label">Archived</h2>
              <div className="flex flex-col">
                {archived.map((a) => (
                  <div
                    key={a._id}
                    className="zen-row min-h-[46px] py-2.5 flex-wrap"
                  >
                    <span className="truncate text-[14px] text-fg-muted">
                      {a.name}
                    </span>
                    <div className="flex items-center gap-4 text-[12px]">
                      <button
                        type="button"
                        onClick={() => handleArchive(a)}
                        className="text-fg-muted transition-colors hover:text-fg"
                      >
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(a)}
                        className="text-err transition-opacity hover:opacity-80"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <ReconcileAccountDialog
        open={!!reconciling}
        onOpenChange={(o) => !o && setReconciling(null)}
        account={reconciling}
      />

      <AddAccountSheet
        key={editing?._id ?? (addOpen ? "new-open" : "new-closed")}
        open={addOpen || !!editing}
        onOpenChange={(o) => {
          if (!o) {
            setAddOpen(false)
            setEditing(null)
          }
        }}
        editing={editing}
      />

      <Dialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete account</DialogTitle>
            <DialogDescription>
              {deleteTarget?.name} will be removed. Linked transactions stay detached.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDelete}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
