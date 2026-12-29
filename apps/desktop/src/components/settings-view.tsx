import { useState, useRef } from "react"
import { useQuery, useMutation } from "convex/react"
import { useAuth, useClerk, useUser } from "@clerk/clerk-react"
import { api } from "@/convex/_generated/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { currencies } from "@/lib/constants"
import { formatCurrencyAmount } from "@/lib/currency"
import {
  exportSubscriptionsToCSV,
  parseCSVToSubscriptions,
  exportTransactionsToCSV,
} from "@/lib/csv"
import { sendDesktopNotification, requestWebPushPermission } from "@/lib/notifications"
import { toast } from "sonner"

interface SettingsViewProps {
  onOpenPaymentMethods: () => void
}

export function SettingsView({ onOpenPaymentMethods }: SettingsViewProps) {
  const { isSignedIn } = useAuth()
  const { user } = useUser()
  const { signOut } = useClerk()
  const { primaryCurrency, setPrimaryCurrency } = usePrimaryCurrency()

  const userSettings = useQuery(api.userSettings.get, isSignedIn ? {} : "skip")
  const updateSettings = useMutation(api.userSettings.update)
  const subscriptions = useQuery(api.subscriptions.list, isSignedIn ? {} : "skip")
  const payments = useQuery(api.payments.list, isSignedIn ? {} : "skip")
  const accounts = useQuery(api.accounts.list, isSignedIn ? { includeArchived: true } : "skip")
  const transactions = useQuery(api.transactions.list, isSignedIn ? {} : "skip")
  const budgets = useQuery(api.budgets.list, isSignedIn ? {} : "skip")
  const paymentMethods = useQuery(api.paymentMethods.list, isSignedIn ? {} : "skip")

  const removeAll = useMutation(api.subscriptions.removeAll)
  const removeAllFinance = useMutation(api.transactions.removeAll)
  const restoreSubscriptions = useMutation(api.subscriptions.restoreAll)
  const restorePayments = useMutation(api.payments.restoreAll)

  const [capOpen, setCapOpen] = useState(false)
  const [remindersOpen, setRemindersOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [restoreConfirm, setRestoreConfirm] = useState(false)
  const [restoreData, setRestoreData] = useState<{
    subscriptions: Array<Record<string, unknown>>
    payments?: Array<Record<string, unknown>>
  } | null>(null)

  const [budgetCapDraft, setBudgetCapDraft] = useState("")
  const reminderDays = userSettings?.reminderDays ?? 3

  const jsonFileInputRef = useRef<HTMLInputElement>(null)
  const csvFileInputRef = useRef<HTMLInputElement>(null)

  const handleToggleCurrency = async () => {
    const next = primaryCurrency === "IDR" ? "USD" : "IDR"
    await setPrimaryCurrency(next)
    toast.success(`Currency set to ${next}`)
  }

  const openCapDialog = () => {
    setBudgetCapDraft(
      userSettings?.monthlyBudgetCap !== undefined ? String(userSettings.monthlyBudgetCap) : ""
    )
    setCapOpen(true)
  }

  const handleSaveBudgetCap = async () => {
    const trimmed = budgetCapDraft.trim()
    const val = trimmed ? parseFloat(trimmed) : undefined
    if (trimmed && (val === undefined || isNaN(val) || val <= 0)) {
      toast.error("Enter a valid cap")
      return
    }
    try {
      await updateSettings({ monthlyBudgetCap: val })
      toast.success(
        val ? `Monthly cap set to ${formatCurrencyAmount(val, primaryCurrency)}` : "Monthly cap cleared"
      )
      setCapOpen(false)
    } catch {
      toast.error("Failed to update cap")
    }
  }

  const handleReminderDaysChange = async (days: number) => {
    try {
      await updateSettings({ reminderDays: days })
      toast.success(days === 0 ? "Reminder set to due date" : `Reminder set to ${days}d before`)
    } catch {
      toast.error("Failed to update reminder timing")
    }
  }

  const handleTestNotification = async () => {
    await requestWebPushPermission()
    sendDesktopNotification("MiniSub Reminder", "Desktop notifications are active.")
    toast.success("Test notification sent")
  }

  const saveFileNativeOrWeb = async (
    content: string,
    defaultFilename: string,
    mimeType: string,
    extensionFilter: string
  ) => {
    if (window.electronAPI?.saveFile) {
      const result = await window.electronAPI.saveFile({
        defaultFilename,
        content,
        mimeType,
        filters: [{ name: "Files", extensions: [extensionFilter] }],
      })
      if (result.success) {
        toast.success(`Saved to ${result.filePath}`)
      }
      return
    }

    const blob = new Blob([content], { type: mimeType })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = defaultFilename
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`Exported ${defaultFilename}`)
  }

  const handleExportCSV = async () => {
    if (!subscriptions || subscriptions.length === 0) {
      toast.error("No bills to export")
      return
    }
    const csvContent = exportSubscriptionsToCSV(subscriptions)
    const date = new Date().toISOString().split("T")[0]
    await saveFileNativeOrWeb(csvContent, `minisub-bills-${date}.csv`, "text/csv;charset=utf-8;", "csv")
    setExportOpen(false)
  }

  const handleExportTransactionsCSV = async () => {
    if (!transactions || transactions.length === 0) {
      toast.error("No entries to export")
      return
    }
    const csvContent = exportTransactionsToCSV(transactions)
    const date = new Date().toISOString().split("T")[0]
    await saveFileNativeOrWeb(
      csvContent,
      `minisub-ledger-${date}.csv`,
      "text/csv;charset=utf-8;",
      "csv"
    )
    setExportOpen(false)
  }

  const handleBackup = async () => {
    if (!subscriptions) return
    const data = {
      version: 2,
      exportDate: new Date().toISOString(),
      subscriptions: subscriptions.map((s) => ({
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
      })),
      payments: (payments || []).map((p) => ({
        name: p.name,
        icon: p.icon,
        color: p.color,
        amount: p.amount,
        currency: p.currency,
        category: p.category,
        date: p.date,
      })),
      accounts: (accounts || []).map((a) => ({
        name: a.name,
        type: a.type,
        balance: a.balance,
        currency: a.currency,
        icon: a.icon,
        color: a.color,
        last4: a.last4,
      })),
      transactions: (transactions || []).map((t) => ({
        type: t.type,
        amount: t.amount,
        currency: t.currency,
        category: t.category,
        date: t.date,
        note: t.note,
        icon: t.icon,
        color: t.color,
      })),
      budgets: (budgets || []).map((b) => ({
        category: b.category,
        amount: b.amount,
        currency: b.currency,
        month: b.month,
      })),
    }
    const date = new Date().toISOString().split("T")[0]
    await saveFileNativeOrWeb(
      JSON.stringify(data, null, 2),
      `minisub-backup-${date}.json`,
      "application/json",
      "json"
    )
    setExportOpen(false)
  }

  const handleOpenJsonFile = async () => {
    setImportOpen(false)
    if (window.electronAPI?.openFile) {
      const result = await window.electronAPI.openFile({
        filters: [{ name: "JSON Files", extensions: ["json"] }],
      })
      if (result.success && result.content) {
        try {
          const data = JSON.parse(result.content)
          if (data.subscriptions && Array.isArray(data.subscriptions)) {
            setRestoreData(data)
            setRestoreConfirm(true)
          } else {
            toast.error("Invalid backup structure")
          }
        } catch {
          toast.error("Failed to parse JSON file")
        }
      }
      return
    }
    jsonFileInputRef.current?.click()
  }

  const handleOpenCsvFile = async () => {
    setImportOpen(false)
    if (window.electronAPI?.openFile) {
      const result = await window.electronAPI.openFile({
        filters: [{ name: "CSV Files", extensions: ["csv"] }],
      })
      if (result.success && result.content) {
        try {
          const parsedRows = parseCSVToSubscriptions(result.content)
          if (parsedRows.length > 0) {
            setRestoreData({ subscriptions: parsedRows as never[] })
            setRestoreConfirm(true)
          } else {
            toast.error("No valid rows found")
          }
        } catch {
          toast.error("Failed to parse CSV file")
        }
      }
      return
    }
    csvFileInputRef.current?.click()
  }

  const handleJsonFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string)
        if (data.subscriptions && Array.isArray(data.subscriptions)) {
          setRestoreData(data)
          setRestoreConfirm(true)
        } else {
          toast.error("Invalid backup structure")
        }
      } catch {
        toast.error("Failed to parse JSON file")
      }
    }
    reader.readAsText(file)
    e.target.value = ""
  }

  const handleCsvFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (event) => {
      try {
        const parsedRows = parseCSVToSubscriptions(event.target?.result as string)
        if (parsedRows.length > 0) {
          setRestoreData({ subscriptions: parsedRows as never[] })
          setRestoreConfirm(true)
        } else {
          toast.error("No valid rows found")
        }
      } catch {
        toast.error("Failed to parse CSV file")
      }
    }
    reader.readAsText(file)
    e.target.value = ""
  }

  const handleRestore = async () => {
    if (!restoreData) return
    try {
      await restoreSubscriptions({ subscriptions: restoreData.subscriptions as never[] })
      if (restoreData.payments && restoreData.payments.length > 0) {
        await restorePayments({ payments: restoreData.payments as never[] })
      }
      setRestoreConfirm(false)
      setRestoreData(null)
      toast.success(`Restored ${restoreData.subscriptions.length} bills`)
    } catch {
      toast.error("Failed to restore data")
    }
  }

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

  const email = user?.primaryEmailAddress?.emailAddress || ""
  const capLabel =
    userSettings?.monthlyBudgetCap && userSettings.monthlyBudgetCap > 0
      ? formatCurrencyAmount(userSettings.monthlyBudgetCap, primaryCurrency)
      : "None"

  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-col gap-8 pb-16">
      <input
        ref={jsonFileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleJsonFileInput}
      />
      <input
        ref={csvFileInputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={handleCsvFileInput}
      />

      <h1 className="page-title">Settings</h1>

      <div className="flex flex-col">
        <button
          type="button"
          onClick={handleToggleCurrency}
          className="zen-row zen-row-hover cursor-pointer"
        >
          <span className="text-[14px] text-[var(--fg)]">Currency</span>
          <span className="mono text-[13px] text-[var(--fg-muted)]">{primaryCurrency}</span>
        </button>

        <button
          type="button"
          onClick={openCapDialog}
          className="zen-row zen-row-hover cursor-pointer"
        >
          <span className="text-[14px] text-[var(--fg)]">Monthly cap</span>
          <span className="mono text-[13px] text-[var(--fg-muted)]">{capLabel}</span>
        </button>

        <button
          type="button"
          onClick={() => setRemindersOpen(true)}
          className="zen-row zen-row-hover cursor-pointer"
        >
          <span className="text-[14px] text-[var(--fg)]">Reminders</span>
          <span className="mono text-[13px] text-[var(--fg-muted)]">
            {reminderDays === 0 ? "Same day" : `${reminderDays}d before`}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenPaymentMethods}
          className="zen-row zen-row-hover cursor-pointer"
        >
          <span className="text-[14px] text-[var(--fg)]">Cards</span>
          <span className="mono text-[13px] text-[var(--fg-muted)]">
            {paymentMethods?.length ?? 0}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setExportOpen(true)}
          className="zen-row zen-row-hover cursor-pointer"
        >
          <span className="text-[14px] text-[var(--fg)]">Export</span>
          <span className="text-[13px] text-[var(--fg-muted)]">CSV or JSON</span>
        </button>

        <button
          type="button"
          onClick={() => setImportOpen(true)}
          className="zen-row zen-row-hover cursor-pointer"
        >
          <span className="text-[14px] text-[var(--fg)]">Import</span>
          <span className="text-[13px] text-[var(--fg-muted)]">Restore backup</span>
        </button>

        <button
          type="button"
          onClick={() => setAboutOpen(true)}
          className="zen-row zen-row-hover cursor-pointer"
        >
          <span className="text-[14px] text-[var(--fg)]">About</span>
          <span className="mono text-[13px] text-[var(--fg-muted)]">0.0.1</span>
        </button>

        <button
          type="button"
          onClick={() => signOut()}
          className="zen-row zen-row-hover cursor-pointer"
        >
          <span className="text-[14px] text-[var(--fg)]">Sign out</span>
          <span className="truncate text-[12px] text-[var(--fg-subtle)]">{email}</span>
        </button>

        <div className="zen-row">
          {deleteConfirm ? (
            <>
              <span className="text-[13px] text-[var(--err)]">Delete all data?</span>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={handleDeleteAll}
                  className="cursor-pointer text-[12px] font-medium text-[var(--err)] hover:opacity-80"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteConfirm(false)}
                  className="cursor-pointer text-[12px] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                >
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setDeleteConfirm(true)}
              className="cursor-pointer text-[13px] text-[var(--err)] hover:opacity-80"
            >
              Delete data
            </button>
          )}
        </div>
      </div>

      <Dialog open={capOpen} onOpenChange={setCapOpen}>
        <DialogContent className="max-w-sm" onClose={() => setCapOpen(false)}>
          <DialogHeader>
            <DialogTitle>Monthly cap</DialogTitle>
            <DialogDescription>
              Currency {primaryCurrency}. Leave blank to clear.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-4">
              {currencies.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setPrimaryCurrency(c.value)}
                  aria-pressed={primaryCurrency === c.value}
                  className="inline-tab mono"
                >
                  {c.value}
                </button>
              ))}
            </div>
            <Input
              type="text"
              inputMode="decimal"
              placeholder="4500000"
              value={budgetCapDraft}
              onChange={(e) => setBudgetCapDraft(e.target.value)}
              className="mono"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setCapOpen(false)}>
                Cancel
              </Button>
              <Button size="sm" onClick={handleSaveBudgetCap}>
                Save
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={remindersOpen} onOpenChange={setRemindersOpen}>
        <DialogContent className="max-w-sm" onClose={() => setRemindersOpen(false)}>
          <DialogHeader>
            <DialogTitle>Reminders</DialogTitle>
            <DialogDescription>Alert timing before renewals</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-4">
              {[0, 1, 3, 5, 7].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handleReminderDaysChange(d)}
                  aria-pressed={reminderDays === d}
                  className="inline-tab mono"
                >
                  {d === 0 ? "0d" : `${d}d`}
                </button>
              ))}
            </div>
            <div className="flex justify-between gap-2 pt-1">
              <Button variant="outline" size="sm" onClick={handleTestNotification}>
                Test alert
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setRemindersOpen(false)}>
                Done
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent className="max-w-sm" onClose={() => setExportOpen(false)}>
          <DialogHeader>
            <DialogTitle>Export</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col">
            <button
              type="button"
              onClick={handleExportTransactionsCSV}
              className="zen-row-compact zen-row-hover cursor-pointer"
            >
              <span>Ledger CSV</span>
              <span className="mono text-[11px] text-[var(--fg-subtle)]">csv</span>
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="zen-row-compact zen-row-hover cursor-pointer"
            >
              <span>Bills CSV</span>
              <span className="mono text-[11px] text-[var(--fg-subtle)]">csv</span>
            </button>
            <button
              type="button"
              onClick={handleBackup}
              className="zen-row-compact zen-row-hover cursor-pointer border-b-0"
            >
              <span>Full backup JSON</span>
              <span className="mono text-[11px] text-[var(--fg-subtle)]">json</span>
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="max-w-sm" onClose={() => setImportOpen(false)}>
          <DialogHeader>
            <DialogTitle>Import</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col">
            <button
              type="button"
              onClick={handleOpenCsvFile}
              className="zen-row-compact zen-row-hover cursor-pointer"
            >
              <span>Import bills CSV</span>
              <span className="mono text-[11px] text-[var(--fg-subtle)]">csv</span>
            </button>
            <button
              type="button"
              onClick={handleOpenJsonFile}
              className="zen-row-compact zen-row-hover cursor-pointer border-b-0"
            >
              <span>Restore backup JSON</span>
              <span className="mono text-[11px] text-[var(--fg-subtle)]">json</span>
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={restoreConfirm} onOpenChange={setRestoreConfirm}>
        <DialogContent className="max-w-sm" onClose={() => setRestoreConfirm(false)}>
          <DialogHeader>
            <DialogTitle>Import preview</DialogTitle>
            <DialogDescription>
              Found {restoreData?.subscriptions?.length || 0} bills to restore
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setRestoreConfirm(false)
                setRestoreData(null)
              }}
            >
              Cancel
            </Button>
            <Button size="sm" onClick={handleRestore}>
              Confirm restore
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={aboutOpen} onOpenChange={setAboutOpen}>
        <DialogContent className="max-w-sm" onClose={() => setAboutOpen(false)}>
          <DialogHeader>
            <DialogTitle>MiniSub</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col">
            <div className="zen-row-compact">
              <span className="text-[var(--fg-muted)]">Version</span>
              <span className="mono">0.0.1</span>
            </div>
            <div className="zen-row-compact">
              <span className="text-[var(--fg-muted)]">Runtime</span>
              <span className="mono">Electron</span>
            </div>
            <div className="zen-row-compact">
              <span className="text-[var(--fg-muted)]">Backend</span>
              <span>Convex</span>
            </div>
            <div className="zen-row-compact border-b-0">
              <span className="text-[var(--fg-muted)]">Auth</span>
              <span>Clerk</span>
            </div>
          </div>
          <div className="flex justify-end pt-3">
            <Button variant="ghost" size="sm" onClick={() => setAboutOpen(false)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
