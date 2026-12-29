import { useMemo, useState } from "react"
import { useMutation, useQuery } from "convex/react"
import { useAuth } from "@clerk/clerk-react"
import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { AddAccountSheet } from "@/components/add-account-sheet"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { convertCurrency, formatCurrencyAmount } from "@/lib/currency"
import { accountTypeMeta, currentMonthKey } from "@/lib/finance"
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

interface AccountsViewProps {
  onNavigate?: (view: string) => void
  onAddAccount?: () => void
}

export function AccountsView({ onNavigate, onAddAccount }: AccountsViewProps) {
  const { isSignedIn } = useAuth()
  const accounts = useQuery(api.accounts.list, isSignedIn ? { includeArchived: true } : "skip")
  const monthTxns = useQuery(api.transactions.list, isSignedIn ? { month: currentMonthKey() } : "skip")
  const subscriptions = useQuery(api.subscriptions.list, isSignedIn ? {} : "skip")
  const archiveMutation = useMutation(api.accounts.archive)
  const removeMutation = useMutation(api.accounts.remove)

  const { primaryCurrency, rates } = usePrimaryCurrency()

  const [editing, setEditing] = useState<AccountDoc | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AccountDoc | null>(null)

  const { active, archived, totalNetWorth } = useMemo(() => {
    const all = accounts || []
    const activeList = all.filter((a) => !a.isArchived)
    const archivedList = all.filter((a) => a.isArchived)
    const total = activeList.reduce(
      (s, a) => s + convertCurrency(a.balance, a.currency, primaryCurrency, rates),
      0
    )
    return { active: activeList, archived: archivedList, totalNetWorth: total }
  }, [accounts, primaryCurrency, rates])

  const monthFlowByAccount = useMemo(() => {
    const map = new Map<string, { income: number; expense: number }>()
    for (const t of monthTxns || []) {
      if (!t.accountId) continue
      const entry = map.get(t.accountId) || { income: 0, expense: 0 }
      const converted = convertCurrency(t.amount, t.currency, primaryCurrency, rates)
      if (t.type === "income") entry.income += converted
      else if (t.type === "expense") entry.expense += converted
      map.set(t.accountId, entry)
    }
    return map
  }, [monthTxns, primaryCurrency, rates])

  const subscriptionsByAccount = useMemo(() => {
    const map = new Map<string, { count: number; monthlyCommitment: number }>()
    for (const s of subscriptions || []) {
      if (!s.accountId || !s.isActive) continue
      const entry = map.get(s.accountId) || { count: 0, monthlyCommitment: 0 }
      entry.count += 1
      const monthlyCost =
        s.cycle === "yearly"
          ? s.price / 12
          : s.cycle === "weekly"
            ? (s.price * 52) / 12
            : s.cycle === "daily"
              ? s.price * 30
              : s.price
      entry.monthlyCommitment += convertCurrency(monthlyCost, s.currency, primaryCurrency, rates)
      map.set(s.accountId, entry)
    }
    return map
  }, [subscriptions, primaryCurrency, rates])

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
    <div className="mx-auto flex w-full max-w-[880px] flex-col gap-9 pb-16">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-5">
          <h1 className="page-title">Money</h1>
          <div className="flex items-center gap-4">
            {onNavigate && (
              <button
                type="button"
                className="inline-tab"
                onClick={() => onNavigate("transactions")}
              >
                Ledger
              </button>
            )}
            <button
              type="button"
              className="inline-tab"
              aria-current="true"
              onClick={() => onNavigate?.("accounts")}
            >
              Accounts
            </button>
          </div>
        </div>

        {onAddAccount && (
          <button
            type="button"
            onClick={onAddAccount}
            className="cursor-pointer text-[12px] text-[var(--fg-muted)] transition-colors hover:text-[var(--fg)]"
          >
            Add account
          </button>
        )}
      </div>

      <section className="flex flex-col gap-1.5">
        <p className="label">Total balance</p>
        {accounts === undefined ? (
          <div className="h-12 w-56 animate-pulse rounded-[6px] bg-[var(--surface)]" />
        ) : (
          <div className="balance-xl">
            {formatCurrencyAmount(totalNetWorth, primaryCurrency)}
          </div>
        )}
      </section>

      {accounts === undefined ? (
        <div className="flex flex-col gap-2">
          <div className="h-14 animate-pulse rounded-[6px] bg-[var(--surface)]" />
          <div className="h-14 animate-pulse rounded-[6px] bg-[var(--surface)]" />
        </div>
      ) : active.length === 0 && archived.length === 0 ? (
        <p className="py-4 text-[13px] text-[var(--fg-subtle)]">
          No accounts yet
        </p>
      ) : (
        <div className="flex flex-col">
          {active.map((a) => {
            const meta = accountTypeMeta(a.type)
            const flow = monthFlowByAccount.get(a._id)
            const subInfo = subscriptionsByAccount.get(a._id)
            const detailParts = [meta.label]
            if (a.last4) detailParts.push(a.last4)
            if (subInfo && subInfo.count > 0) {
              detailParts.push(
                `${subInfo.count} linked`
              )
            }
            if (flow && flow.expense > 0) {
              detailParts.push(
                `Out ${formatCurrencyAmount(flow.expense, primaryCurrency)}`
              )
            }

            return (
              <div key={a._id} className="zen-row flex-wrap">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-[14px] text-[var(--fg)]">
                    {a.name}
                  </span>
                  <span className="text-[12px] text-[var(--fg-subtle)]">
                    {detailParts.join(", ")}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <span className="mono whitespace-nowrap text-[14px] text-[var(--fg)]">
                    {formatCurrencyAmount(
                      convertCurrency(a.balance, a.currency, primaryCurrency, rates),
                      primaryCurrency
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditing(a)}
                    className="cursor-pointer text-[12px] text-[var(--fg-muted)] transition-colors hover:text-[var(--fg)]"
                  >
                    Reconcile
                  </button>
                  <button
                    type="button"
                    onClick={() => handleArchive(a)}
                    className="cursor-pointer text-[12px] text-[var(--fg-muted)] transition-colors hover:text-[var(--fg)]"
                  >
                    Archive
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(a)}
                    className="cursor-pointer text-[12px] text-[var(--err)] transition-opacity hover:opacity-80"
                  >
                    Delete
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {archived.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="label">Archived</h2>
          <div className="flex flex-col">
            {archived.map((a) => (
              <div key={a._id} className="zen-row-compact">
                <span className="text-[14px] text-[var(--fg-muted)]">{a.name}</span>
                <button
                  type="button"
                  onClick={() => handleArchive(a)}
                  className="cursor-pointer text-[12px] text-[var(--fg-muted)] transition-colors hover:text-[var(--fg)]"
                >
                  Restore
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <AddAccountSheet
        key={editing?._id ?? "new"}
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        editing={editing}
      />

      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="max-w-sm" onClose={() => setDeleteTarget(null)}>
          <DialogHeader>
            <DialogTitle>Delete account</DialogTitle>
            <DialogDescription>
              {deleteTarget?.name} will be removed. Linked transactions stay detached.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" size="sm" onClick={handleDelete}>
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
