"use client"

import { useState, useRef } from "react"
import { useQuery, useMutation, useConvex } from "convex/react"
import { useAuth, useUser, useClerk } from "@clerk/nextjs"
import { api } from "@/convex/_generated/api"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { SettingsSheet } from "@/components/settings-sheet"
import { PaymentMethodsSheet } from "@/components/payment-methods-sheet"
import {
  exportSubscriptionsToCSV,
  parseCSVToSubscriptions,
  exportTransactionsToCSV,
} from "@/lib/csv"
import {
  parseAndNormalizeBackup,
  downloadBackupJson,
  ParsedBackup,
} from "@/lib/backup"
import { RestorePreviewDialog } from "@/components/restore-preview-dialog"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { toast } from "sonner"

export default function MorePage() {
  useDocumentTitle("Settings")
  const { isSignedIn } = useAuth()
  const { user } = useUser()
  const { signOut } = useClerk()
  const { primaryCurrency } = usePrimaryCurrency()

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [paymentMethodsOpen, setPaymentMethodsOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [restorePreviewOpen, setRestorePreviewOpen] = useState(false)
  const [parsedBackup, setParsedBackup] = useState<ParsedBackup | null>(null)
  const [isRestoring, setIsRestoring] = useState(false)

  const jsonFileInputRef = useRef<HTMLInputElement>(null)
  const csvFileInputRef = useRef<HTMLInputElement>(null)

  const convex = useConvex()
  const restoreDataMutation = useMutation(api.backup.restoreData)
  const removeAll = useMutation(api.subscriptions.removeAll)
  const removeAllFinance = useMutation(api.transactions.removeAll)

  const subscriptions = useQuery(api.subscriptions.list, isSignedIn ? {} : "skip")
  const transactions = useQuery(api.transactions.list, isSignedIn ? {} : "skip")
  const paymentMethods = useQuery(
    api.paymentMethods.list,
    isSignedIn ? {} : "skip"
  ) as Array<{ _id: string }> | undefined
  const userSettings = useQuery(api.userSettings.get, isSignedIn ? {} : "skip")

  const handleDeleteAll = async () => {
    try {
      await removeAllFinance()
      await removeAll()
      setDeleteConfirm(false)
      toast.success("All data deleted")
    } catch {
      toast.error("Failed to delete data")
    }
  }

  const downloadFile = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleExportCSV = () => {
    if (!subscriptions || subscriptions.length === 0) {
      toast.error("No bills to export")
      return
    }
    const csvContent = exportSubscriptionsToCSV(subscriptions)
    const date = new Date().toISOString().split("T")[0]
    downloadFile(
      csvContent,
      `minisub-subscriptions-${date}.csv`,
      "text/csv;charset=utf-8;"
    )
    toast.success("Exported bills CSV")
    setExportOpen(false)
  }

  const handleExportJSON = () => {
    if (!subscriptions || subscriptions.length === 0) {
      toast.error("No bills to export")
      return
    }
    const data = subscriptions.map((s) => ({
      name: s.name,
      icon: s.icon,
      color: s.color,
      price: s.price,
      currency: s.currency,
      cycle: s.cycle,
      category: s.category,
      startDate: s.startDate,
      nextBilling: s.nextBilling,
      isActive: s.isActive,
      isTrial: s.isTrial,
      trialEndDate: s.trialEndDate,
      cancelUrl: s.cancelUrl,
      isShared: s.isShared,
      totalPlanPrice: s.totalPlanPrice,
      totalMembers: s.totalMembers,
    }))
    const date = new Date().toISOString().split("T")[0]
    downloadFile(
      JSON.stringify({ subscriptions: data }, null, 2),
      `minisub-export-${date}.json`,
      "application/json"
    )
    toast.success("Exported bills JSON")
    setExportOpen(false)
  }

  const handleBackup = async () => {
    try {
      const data = await convex.query(api.backup.exportData, {})
      downloadBackupJson(data)
      toast.success("Full backup exported")
      setExportOpen(false)
    } catch {
      toast.error("Failed to export backup")
    }
  }

  const handleExportTransactionsCSV = () => {
    if (!transactions || transactions.length === 0) {
      toast.error("No ledger entries to export")
      return
    }
    const rows = exportTransactionsToCSV(transactions)
    const date = new Date().toISOString().split("T")[0]
    downloadFile(
      rows,
      `minisub-transactions-${date}.csv`,
      "text/csv;charset=utf-8;"
    )
    toast.success("Exported ledger CSV")
    setExportOpen(false)
  }

  const handleJsonFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string
        const parsed = parseAndNormalizeBackup(text)
        setParsedBackup(parsed)
        setImportOpen(false)
        setRestorePreviewOpen(true)
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Invalid backup file")
      }
    }
    reader.readAsText(file)
    e.target.value = ""
  }

  const handleCsvFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (event) => {
      try {
        const parsedRows = parseCSVToSubscriptions(event.target?.result as string)
        if (parsedRows.length > 0) {
          const parsed = parseAndNormalizeBackup(parsedRows)
          setParsedBackup(parsed)
          setImportOpen(false)
          setRestorePreviewOpen(true)
        } else {
          toast.error("No valid rows found in CSV")
        }
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to parse CSV file"
        )
      }
    }
    reader.readAsText(file)
    e.target.value = ""
  }

  const handleConfirmRestore = async () => {
    if (!parsedBackup) return
    setIsRestoring(true)
    try {
      await restoreDataMutation({
        version: parsedBackup.version,
        exportedAt: parsedBackup.exportedAt,
        data: parsedBackup.data,
      })
      toast.success("Data restored")
      setRestorePreviewOpen(false)
      setParsedBackup(null)
    } catch {
      toast.error("Failed to restore data")
    } finally {
      setIsRestoring(false)
    }
  }

  const email = user?.primaryEmailAddress?.emailAddress ?? ""
  const reminderDays = userSettings?.reminderDays ?? 3

  return (
    <div className="flex flex-col gap-8">
      <input
        ref={jsonFileInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={handleJsonFileSelect}
      />
      <input
        ref={csvFileInputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={handleCsvFileSelect}
      />

      <h1 className="page-title text-fg">Settings</h1>

      <div className="flex flex-col">
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="zen-row zen-row-click"
        >
          <span className="text-[14px] text-fg">Preferences</span>
          <span className="numeral text-[12px] text-fg-muted">
            {primaryCurrency}, {reminderDays}d before
          </span>
        </button>

        <button
          type="button"
          onClick={() => setPaymentMethodsOpen(true)}
          className="zen-row zen-row-click"
        >
          <span className="text-[14px] text-fg">Card vault</span>
          <span className="numeral text-[12px] text-fg-muted">
            {paymentMethods?.length ?? 0}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setExportOpen(true)}
          className="zen-row zen-row-click"
        >
          <span className="text-[14px] text-fg">Export</span>
          <span className="text-[12px] text-fg-muted">CSV or JSON</span>
        </button>

        <button
          type="button"
          onClick={() => setImportOpen(true)}
          className="zen-row zen-row-click"
        >
          <span className="text-[14px] text-fg">Import</span>
          <span className="text-[12px] text-fg-muted">Restore backup</span>
        </button>

        <button
          type="button"
          onClick={() => setAboutOpen(true)}
          className="zen-row zen-row-click"
        >
          <span className="text-[14px] text-fg">About</span>
          <span className="numeral text-[12px] text-fg-muted">0.0.1</span>
        </button>

        {isSignedIn && (
          <button
            type="button"
            onClick={() => signOut()}
            className="zen-row zen-row-click"
          >
            <span className="text-[14px] text-fg">Sign out</span>
            <span className="truncate text-[12px] text-fg-subtle">{email}</span>
          </button>
        )}

        <div className="zen-row">
          {deleteConfirm ? (
            <>
              <span className="text-[13px] text-err">
                Erase all data permanently
              </span>
              <div className="flex items-center gap-4 text-[12px]">
                <button
                  type="button"
                  onClick={handleDeleteAll}
                  className="text-err transition-opacity hover:opacity-80"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteConfirm(false)}
                  className="text-fg-muted transition-colors hover:text-fg"
                >
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setDeleteConfirm(true)}
              className="text-[12px] text-err transition-opacity hover:opacity-80"
            >
              Delete data
            </button>
          )}
        </div>
      </div>

      {/* Export dialog */}
      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader className="text-left">
            <DialogTitle>Export</DialogTitle>
            <DialogDescription>Choose a file format.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col">
            <button
              type="button"
              onClick={handleExportTransactionsCSV}
              className="zen-row zen-row-click min-h-[46px] py-2.5"
            >
              <span className="text-[13px] text-fg">Ledger CSV</span>
              <span className="numeral text-[12px] text-fg-subtle">csv</span>
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="zen-row zen-row-click min-h-[46px] py-2.5"
            >
              <span className="text-[13px] text-fg">Bills CSV</span>
              <span className="numeral text-[12px] text-fg-subtle">csv</span>
            </button>
            <button
              type="button"
              onClick={handleExportJSON}
              className="zen-row zen-row-click min-h-[46px] py-2.5"
            >
              <span className="text-[13px] text-fg">Bills JSON</span>
              <span className="numeral text-[12px] text-fg-subtle">json</span>
            </button>
            <button
              type="button"
              onClick={handleBackup}
              className="zen-row zen-row-click min-h-[46px] border-b-0 py-2.5"
            >
              <span className="text-[13px] text-fg">Full backup JSON</span>
              <span className="numeral text-[12px] text-fg-subtle">json</span>
            </button>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setExportOpen(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Import dialog */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader className="text-left">
            <DialogTitle>Import</DialogTitle>
            <DialogDescription>
              Pick a backup file to preview before restoring.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col">
            <button
              type="button"
              onClick={() => csvFileInputRef.current?.click()}
              className="zen-row zen-row-click min-h-[46px] py-2.5"
            >
              <span className="text-[13px] text-fg">Import CSV bills</span>
              <span className="numeral text-[12px] text-fg-subtle">csv</span>
            </button>
            <button
              type="button"
              onClick={() => jsonFileInputRef.current?.click()}
              className="zen-row zen-row-click min-h-[46px] border-b-0 py-2.5"
            >
              <span className="text-[13px] text-fg">Restore JSON backup</span>
              <span className="numeral text-[12px] text-fg-subtle">json</span>
            </button>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setImportOpen(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* About dialog */}
      <Dialog open={aboutOpen} onOpenChange={setAboutOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader className="text-left">
            <DialogTitle>MiniSub</DialogTitle>
            <DialogDescription>Version 0.0.1</DialogDescription>
          </DialogHeader>
          <p className="text-[13px] leading-relaxed text-fg-muted">
            Personal ledger, recurring bills, category budgets, and shared splits in one calm workspace.
          </p>
          <DialogFooter className="flex-row items-center justify-between gap-3 sm:justify-between">
            <a
              href="https://github.com/YogaDharma21/minisub"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[12px] text-fg-muted transition-colors hover:text-fg"
            >
              GitHub
            </a>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAboutOpen(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <RestorePreviewDialog
        open={restorePreviewOpen}
        onOpenChange={setRestorePreviewOpen}
        backup={parsedBackup}
        onConfirm={handleConfirmRestore}
        isRestoring={isRestoring}
      />

      <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} />
      <PaymentMethodsSheet
        open={paymentMethodsOpen}
        onOpenChange={setPaymentMethodsOpen}
      />
    </div>
  )
}
