import { useState, useRef } from "react"
import { useQuery, useMutation } from "convex/react"
import { useAuth, useClerk, useUser } from "@clerk/clerk-react"
import { api } from "@/convex/_generated/api"
import {
  Download,
  Upload,
  Info,
  Trash2,
  FileJson,
  FileSpreadsheet,
  CreditCard,
  Moon,
  Sun,
  Globe,
  Bell,
  Target,
  ShieldCheck,
  LogOut,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { useTheme } from "@/components/theme-provider"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { currencies, getSymbol } from "@/lib/constants"
import { exportSubscriptionsToCSV, parseCSVToSubscriptions, exportTransactionsToCSV } from "@/lib/csv"
import { sendDesktopNotification, requestWebPushPermission } from "@/lib/notifications"
import { toast } from "sonner"

interface SettingsViewProps {
  onOpenPaymentMethods: () => void
}

export function SettingsView({ onOpenPaymentMethods }: SettingsViewProps) {
  const { theme, setTheme, resolvedTheme } = useTheme()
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

  const removeAll = useMutation(api.subscriptions.removeAll)
  const removeAllFinance = useMutation(api.transactions.removeAll)
  const restoreSubscriptions = useMutation(api.subscriptions.restoreAll)
  const restorePayments = useMutation(api.payments.restoreAll)

  const [aboutOpen, setAboutOpen] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [restoreConfirm, setRestoreConfirm] = useState(false)
  const [restoreData, setRestoreData] = useState<{
    subscriptions: Array<Record<string, unknown>>
    payments?: Array<Record<string, unknown>>
  } | null>(null)

  const [budgetCap, setBudgetCap] = useState<string>(
    userSettings?.monthlyBudgetCap !== undefined ? String(userSettings.monthlyBudgetCap) : ""
  )
  const [reminderDays, setReminderDays] = useState<number>(userSettings?.reminderDays ?? 3)

  const jsonFileInputRef = useRef<HTMLInputElement>(null)
  const csvFileInputRef = useRef<HTMLInputElement>(null)

  const handleCurrencyChange = async (val: string) => {
    await setPrimaryCurrency(val)
    toast.success(`Primary currency set to ${val}`)
  }

  const handleSaveBudgetCap = async () => {
    const val = budgetCap.trim() ? parseFloat(budgetCap.trim()) : undefined
    try {
      await updateSettings({ monthlyBudgetCap: val })
      toast.success(val ? `Monthly budget limit set to ${getSymbol(primaryCurrency)}${val}` : "Budget limit removed")
    } catch {
      toast.error("Failed to update budget limit")
    }
  }

  const handleReminderDaysChange = async (days: number) => {
    setReminderDays(days)
    try {
      await updateSettings({ reminderDays: days })
      toast.success(`Reminder alert set to ${days === 0 ? "due date" : `${days} days before`}`)
    } catch {
      toast.error("Failed to update reminder timing")
    }
  }

  const handleTestNotification = async () => {
    await requestWebPushPermission()
    sendDesktopNotification("MiniSub Notification Test", "Desktop notifications are working perfectly!")
    toast.success("Desktop notification sent!")
  }

  const saveFileNativeOrWeb = async (content: string, defaultFilename: string, mimeType: string, extensionFilter: string) => {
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
      toast.error("No subscriptions available to export")
      return
    }
    const csvContent = exportSubscriptionsToCSV(subscriptions)
    const date = new Date().toISOString().split("T")[0]
    await saveFileNativeOrWeb(csvContent, `minisub-subscriptions-${date}.csv`, "text/csv;charset=utf-8;", "csv")
  }

  const handleExportJSON = async () => {
    if (!subscriptions || subscriptions.length === 0) {
      toast.error("No subscriptions available to export")
      return
    }
    const data = subscriptions.map((s: {
      name: string
      icon: string
      color?: string
      price: number
      currency: string
      cycle: string
      category: string
      startDate?: string
      nextBilling: string
      isActive?: boolean
      isTrial?: boolean
      trialEndDate?: string
      cancelUrl?: string
      isShared?: boolean
      totalPlanPrice?: number
      totalMembers?: number
    }) => ({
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
    await saveFileNativeOrWeb(JSON.stringify({ subscriptions: data }, null, 2), `minisub-export-${date}.json`, "application/json", "json")
  }

  const handleBackup = async () => {
    if (!subscriptions) return
    const data = {
      version: 2,
      exportDate: new Date().toISOString(),
      subscriptions: subscriptions.map((s: {
        name: string
        icon: string
        color?: string
        price: number
        currency: string
        cycle: string
        category: string
        startDate?: string
        nextBilling: string
        isActive?: boolean
        isTrial?: boolean
        trialEndDate?: string
        cancelUrl?: string
        isShared?: boolean
        totalPlanPrice?: number
        totalMembers?: number
      }) => ({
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
      payments: (payments || []).map((p: {
        name: string
        icon: string
        color?: string
        amount: number
        currency: string
        category: string
        date: string
      }) => ({
        name: p.name,
        icon: p.icon,
        color: p.color,
        amount: p.amount,
        currency: p.currency,
        category: p.category,
        date: p.date,
      })),
      accounts: (accounts || []).map((a: {
        name: string
        type: string
        balance: number
        currency: string
        icon: string
        color: string
        last4?: string
      }) => ({
        name: a.name,
        type: a.type,
        balance: a.balance,
        currency: a.currency,
        icon: a.icon,
        color: a.color,
        last4: a.last4,
      })),
      transactions: (transactions || []).map((t: {
        type: string
        amount: number
        currency: string
        category: string
        date: string
        note?: string
        icon?: string
        color?: string
      }) => ({
        type: t.type,
        amount: t.amount,
        currency: t.currency,
        category: t.category,
        date: t.date,
        note: t.note,
        icon: t.icon,
        color: t.color,
      })),
      budgets: (budgets || []).map((b: {
        category: string
        amount: number
        currency: string
        month: string
      }) => ({
        category: b.category,
        amount: b.amount,
        currency: b.currency,
        month: b.month,
      })),
    }
    const date = new Date().toISOString().split("T")[0]
    await saveFileNativeOrWeb(JSON.stringify(data, null, 2), `minisub-backup-${date}.json`, "application/json", "json")
  }

  const handleExportTransactionsCSV = async () => {
    if (!transactions || transactions.length === 0) {
      toast.error("No transactions available to export")
      return
    }
    const csvContent = exportTransactionsToCSV(transactions)
    const date = new Date().toISOString().split("T")[0]
    await saveFileNativeOrWeb(csvContent, `minisub-transactions-${date}.csv`, "text/csv;charset=utf-8;", "csv")
  }

  const handleOpenJsonFile = async () => {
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
            toast.error("Invalid backup file structure")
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
            toast.error("No valid subscription rows found in CSV")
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
          toast.error("Invalid backup file structure")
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
          toast.error("No valid subscription rows found in CSV")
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
      toast.success(`Successfully restored ${restoreData.subscriptions.length} subscriptions!`)
    } catch {
      toast.error("Failed to restore data")
    }
  }

  const handleDeleteAll = async () => {
    try {
      await removeAllFinance()
      await removeAll()
      setDeleteConfirm(false)
      toast.success("All finance data deleted")
    } catch {
      toast.error("Failed to delete data")
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-16">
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

      <div className="px-1 pb-1">
        <p className="label">Preferences</p>
        <h1 className="page-title mt-2">Settings</h1>
      </div>

      {/* User Profile Card */}
      {user && (
        <div className="surface flex items-center justify-between p-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="surface-inset flex size-11 shrink-0 items-center justify-center rounded-full text-[15px] font-medium text-foreground">
              {(user.fullName || user.primaryEmailAddress?.emailAddress || "U").charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-medium text-foreground truncate">
                {user.fullName || "MiniSub User"}
              </h2>
              <p className="text-xs text-muted-foreground truncate">
                {user.primaryEmailAddress?.emailAddress}
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => signOut()}
            className="text-xs font-medium gap-1.5 hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 cursor-pointer shrink-0"
          >
            <LogOut className="size-3.5" />
            <span>Sign Out</span>
          </Button>
        </div>
      )}

      {/* Category: GENERAL & PREFERENCES */}
      <div className="space-y-2">
        <h3 className="label px-1">
          General & Preferences
        </h3>

        <div className="surface space-y-5 p-5">
          {/* Theme Preference */}
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-sm font-medium">
                {resolvedTheme === "dark" ? <Moon className="size-4" /> : <Sun className="size-4" />}
                <span>Theme Appearance</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Select dark, light, or system sync (Hotkey: &apos;D&apos;)
              </p>
            </div>

            <div className="flex rounded-full border border-border bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)] p-0.5 text-[11px] font-medium">
              <button
                onClick={() => setTheme("light")}
                className={`rounded-full px-3 py-1 transition-all cursor-pointer ${
                  theme === "light" ? "bg-foreground text-background" : "text-muted-foreground"
                }`}
              >
                Light
              </button>
              <button
                onClick={() => setTheme("dark")}
                className={`rounded-full px-3 py-1 transition-all cursor-pointer ${
                  theme === "dark" ? "bg-foreground text-background" : "text-muted-foreground"
                }`}
              >
                Dark
              </button>
              <button
                onClick={() => setTheme("system")}
                className={`rounded-full px-3 py-1 transition-all cursor-pointer ${
                  theme === "system" ? "bg-foreground text-background" : "text-muted-foreground"
                }`}
              >
                System
              </button>
            </div>
          </div>

          <Separator />

          {/* Primary Currency */}
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Globe className="size-4 text-primary" />
                <span>Primary Currency</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Used to normalize and convert all subscription totals
              </p>
            </div>

            <select
              value={primaryCurrency}
              onChange={(e) => handleCurrencyChange(e.target.value)}
              className="flex h-10 w-44 rounded-xl border border-border bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)] px-3 text-xs font-medium"
            >
              {currencies.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label} ({c.value})
                </option>
              ))}
            </select>
          </div>

          <Separator />

          {/* Monthly Budget Cap */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Target className="size-4 text-primary" />
                  <span>Monthly Budget Limit</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Set a spending cap to receive alerts when subscriptions exceed your budget
                </p>
              </div>
            </div>

            <div className="flex gap-2 max-w-sm">
              <Input
                type="number"
                placeholder={`e.g. 50 (${primaryCurrency})`}
                value={budgetCap}
                onChange={(e) => setBudgetCap(e.target.value)}
                className="text-xs"
              />
              <Button onClick={handleSaveBudgetCap} size="sm" className="cursor-pointer text-xs shrink-0">
                Save Limit
              </Button>
            </div>
          </div>

          <Separator />

          {/* Notifications & Reminders */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Bell className="size-4 text-primary" />
                  <span>Renewal & Trial Reminder Timing</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  When to trigger desktop alerts before upcoming renewal dates
                </p>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={handleTestNotification}
                className="text-xs cursor-pointer h-8"
              >
                Test Alert
              </Button>
            </div>

            <div className="grid grid-cols-4 gap-2 max-w-md">
              {[
                { label: "Same day", value: 0 },
                { label: "1 day before", value: 1 },
                { label: "3 days before", value: 3 },
                { label: "7 days before", value: 7 },
              ].map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => handleReminderDaysChange(opt.value)}
                  className={`rounded-xl border px-2 py-2 text-center text-xs transition-all cursor-pointer ${
                    reminderDays === opt.value
                      ? "border-foreground bg-foreground text-background font-medium"
                      : "border-border bg-muted/40 hover:bg-muted"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <Separator />

          {/* Card Vault Quick Access */}
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-sm font-medium">
                <CreditCard className="size-4 text-primary" />
                <span>Payment Methods & Card Vault</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Manage connected credit cards, spend breakdown & expiry tracking
              </p>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={onOpenPaymentMethods}
              className="cursor-pointer text-xs"
            >
              Manage Cards
            </Button>
          </div>
        </div>
      </div>

      {/* Category: DATA & BACKUP */}
      <div className="space-y-2">
        <h3 className="label px-1">
          Data & Backup
        </h3>

        <div className="surface space-y-4 p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={handleExportTransactionsCSV}
              className="surface-inset flex items-start gap-3 p-3.5 text-left transition-colors hover:border-foreground/20 cursor-pointer"
            >
              <FileSpreadsheet className="size-5 text-foreground shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-foreground">Export Transactions CSV</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Download expenses & income for Excel and Google Sheets
                </p>
              </div>
            </button>

            <button
              onClick={handleExportCSV}
              className="surface-inset flex items-start gap-3 p-3.5 text-left transition-colors hover:border-foreground/20 cursor-pointer"
            >
              <FileSpreadsheet className="size-5 text-foreground shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-foreground">Export Subscriptions CSV</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Download spreadsheet formatted for Excel and Google Sheets
                </p>
              </div>
            </button>

            <button
              onClick={handleExportJSON}
              className="surface-inset flex items-start gap-3 p-3.5 text-left transition-colors hover:border-foreground/20 cursor-pointer"
            >
              <Download className="size-5 text-foreground shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-foreground">Export JSON</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Download raw JSON records for subscriptions
                </p>
              </div>
            </button>

            <button
              onClick={handleOpenCsvFile}
              className="surface-inset flex items-start gap-3 p-3.5 text-left transition-colors hover:border-foreground/20 cursor-pointer"
            >
              <Upload className="size-5 text-foreground shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-foreground">Import from CSV</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Upload CSV spreadsheet to batch import subscriptions
                </p>
              </div>
            </button>

            <button
              onClick={handleBackup}
              className="surface-inset flex items-start gap-3 p-3.5 text-left transition-colors hover:border-foreground/20 cursor-pointer"
            >
              <FileJson className="size-5 text-foreground shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-foreground">Full JSON Backup</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Export everything: subs, transactions, accounts, budgets
                </p>
              </div>
            </button>

            <button
              onClick={handleOpenJsonFile}
              className="surface-inset flex items-start gap-3 p-3.5 text-left transition-colors hover:border-foreground/20 cursor-pointer sm:col-span-2"
            >
              <Download className="size-5 text-foreground shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-foreground">Restore JSON Backup</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Restore subscriptions and payments from a JSON backup file
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Category: ABOUT */}
      <div className="surface overflow-hidden">
        <button
          onClick={() => setAboutOpen(true)}
          className="flex w-full cursor-pointer items-center justify-between p-4 text-left transition-colors hover:bg-accent/50 dark:hover:bg-accent/40 active:bg-accent/70"
        >
          <div className="flex items-center gap-3.5">
            <div className="surface-inset flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground">
              <Info className="size-4 text-foreground/80" />
            </div>
            <div>
              <div className="text-sm font-medium text-foreground">About MiniSub</div>
              <div className="text-xs text-muted-foreground">Version 0.0.1 · Runtime & System info</div>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); setAboutOpen(true); }} className="cursor-pointer text-xs">
            About App
          </Button>
        </button>
      </div>

      {/* Category: SYSTEM & DANGER ZONE */}
      <div className="surface overflow-hidden">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3.5">
            <div className="surface-inset flex size-9 shrink-0 items-center justify-center rounded-full text-negative">
              <Trash2 className="size-4 text-destructive" />
            </div>
            <div>
              <div className="text-sm font-medium text-negative">
                Delete All Data
              </div>
              <div className="text-xs text-muted-foreground">
                Permanently purge all subscriptions, history, and cards
              </div>
            </div>
          </div>

          <Button
            variant="destructive"
            size="sm"
            onClick={() => setDeleteConfirm(true)}
            className="cursor-pointer text-xs"
          >
            Delete All Data
          </Button>
        </div>
      </div>

      {/* Delete All Confirmation Dialog */}
      <Dialog open={deleteConfirm} onOpenChange={setDeleteConfirm}>
        <DialogContent className="max-w-sm rounded-3xl p-5" onClose={() => setDeleteConfirm(false)}>
          <DialogHeader>
            <DialogTitle className="text-base font-medium text-destructive">
              Wipe All Subscription Data?
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              This action is permanent and cannot be reversed. Make sure you have exported a backup before continuing.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex gap-2">
            <Button
              variant="outline"
              className="flex-1 cursor-pointer text-xs"
              onClick={() => setDeleteConfirm(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              className="flex-1 cursor-pointer text-xs"
              onClick={handleDeleteAll}
            >
              Confirm Wipe
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Restore Confirmation Dialog */}
      <Dialog open={restoreConfirm} onOpenChange={setRestoreConfirm}>
        <DialogContent className="max-w-sm rounded-3xl p-5" onClose={() => setRestoreConfirm(false)}>
          <DialogHeader>
            <DialogTitle className="text-base font-medium">
              Restore Subscriptions?
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Found {restoreData?.subscriptions?.length || 0} subscriptions ready to restore into your account.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex gap-2">
            <Button
              variant="outline"
              className="flex-1 cursor-pointer text-xs"
              onClick={() => {
                setRestoreConfirm(false)
                setRestoreData(null)
              }}
            >
              Cancel
            </Button>
            <Button
              className="flex-1 cursor-pointer text-xs font-medium"
              onClick={handleRestore}
            >
              Restore Records
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* About Dialog */}
      <Dialog open={aboutOpen} onOpenChange={setAboutOpen}>
        <DialogContent className="max-w-md rounded-3xl p-5" onClose={() => setAboutOpen(false)}>
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <img
                src="/app-icon.png"
                alt="MiniSub"
                className="size-6 rounded-lg object-contain shadow-none"
              />
              <DialogTitle className="text-base font-medium">About MiniSub Desktop</DialogTitle>
            </div>
            <DialogDescription className="text-xs text-muted-foreground">
              Modern Subscription & Recurring Expense Tracker
            </DialogDescription>
          </DialogHeader>

          <div className="surface-inset my-3 space-y-3 p-4 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Version</span>
              <span className="font-medium">0.0.1</span>
            </div>
            <Separator />
            <div className="flex justify-between">
              <span className="text-muted-foreground">Runtime</span>
              <span className="font-medium">Electron + React 19 + Vite</span>
            </div>
            <Separator />
            <div className="flex justify-between">
              <span className="text-muted-foreground">Backend & Realtime</span>
              <span className="font-medium">Convex Realtime Database</span>
            </div>
            <Separator />
            <div className="flex justify-between">
              <span className="text-muted-foreground">Authentication</span>
              <span className="font-medium">Clerk Auth</span>
            </div>
            <Separator />
            <div className="flex justify-between">
              <span className="text-muted-foreground">Security</span>
              <span className="font-medium flex items-center gap-1 text-foreground">
                <ShieldCheck className="size-3.5" /> End-to-End Encrypted Sessions
              </span>
            </div>
          </div>

          <Button onClick={() => setAboutOpen(false)} className="w-full text-xs cursor-pointer">
            Close
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  )
}
