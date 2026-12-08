import React, { useState } from "react"
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useRouter } from "expo-router"
import { useQuery, useMutation, useConvex } from "convex/react"
import { useAuth } from "@clerk/expo"
import { api } from "@/convex/_generated/api"
import {
  SlidersHorizontal,
  CreditCard,
  FileSpreadsheet,
  Upload,
  Download,
  FileJson,
  Info,
  LogOut,
  Trash2,
  ChevronRight,
} from "lucide-react-native"
import * as DocumentPicker from "expo-document-picker"
import * as FileSystem from "expo-file-system/legacy"
import * as Sharing from "expo-sharing"
import { getSymbol } from "@/constants/currencies"
import { exportSubscriptionsToCSV, parseCSVToSubscriptions, exportTransactionsToCSV } from "@/lib/csv"
import {
  formatBackupFilename,
  parseAndNormalizeBackup,
  serializeBackupPayload,
  type ParsedBackup,
} from "@/lib/backup"
import { RestorePreviewModal } from "@/components/restore-preview-modal"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useThemeColor } from "@/hooks/use-theme-color"
import { useAlert } from "@/hooks/use-alert"

export default function SettingsScreen() {
  const router = useRouter()
  const { colors, isDark } = useThemeColor()
  const { isSignedIn, signOut } = useAuth()
  const { showAlert, showToast, showAboutModal } = useAlert()
  const convex = useConvex()

  const [isExportingBackup, setIsExportingBackup] = useState(false)
  const [pendingRestoreBackup, setPendingRestoreBackup] = useState<ParsedBackup | null>(null)
  const [isRestoringBackup, setIsRestoringBackup] = useState(false)

  const subscriptions = useQuery(api.subscriptions.list, isSignedIn ? {} : "skip")
  const transactions = useQuery(api.transactions.list, isSignedIn ? {} : "skip")

  const removeAll = useMutation(api.subscriptions.removeAll)
  const removeAllFinance = useMutation(api.transactions.removeAll)
  const restoreSubscriptions = useMutation(api.subscriptions.restoreAll)
  const restoreData = useMutation(api.backup.restoreData)

  const { primaryCurrency } = usePrimaryCurrency()

  const handleExportCSV = async () => {
    if (!subscriptions || subscriptions.length === 0) {
      showAlert({ title: "Export", message: "No subscriptions available to export.", icon: "info" })
      return
    }

    try {
      const csvContent = exportSubscriptionsToCSV(subscriptions)
      const date = new Date().toISOString().split("T")[0]
      const fileUri = `${FileSystem.cacheDirectory}minisub-subscriptions-${date}.csv`

      await FileSystem.writeAsStringAsync(fileUri, csvContent, {
        encoding: FileSystem.EncodingType.UTF8,
      })

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: "text/csv",
          dialogTitle: "Export Subscriptions CSV",
        })
      } else {
        showToast("CSV generated successfully", "success")
      }
    } catch (e) {
      console.error(e)
      showToast("Failed to export CSV", "error")
    }
  }

  const handleExportJSON = async () => {
    if (!subscriptions || subscriptions.length === 0) {
      showAlert({ title: "Export", message: "No subscriptions available to export.", icon: "info" })
      return
    }

    try {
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
      const fileUri = `${FileSystem.cacheDirectory}minisub-export-${date}.json`

      await FileSystem.writeAsStringAsync(
        fileUri,
        JSON.stringify({ subscriptions: data }, null, 2),
        { encoding: FileSystem.EncodingType.UTF8 }
      )

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: "application/json",
          dialogTitle: "Export Subscriptions JSON",
        })
      }
    } catch (e) {
      console.error(e)
      showToast("Failed to export JSON", "error")
    }
  }

  const handleExportTransactionsCSV = async () => {
    if (!transactions || transactions.length === 0) {
      showAlert({ title: "Export", message: "No transactions available to export.", icon: "info" })
      return
    }

    try {
      const csvContent = exportTransactionsToCSV(transactions as Record<string, unknown>[])
      const date = new Date().toISOString().split("T")[0]
      const fileUri = `${FileSystem.cacheDirectory}minisub-transactions-${date}.csv`

      await FileSystem.writeAsStringAsync(fileUri, csvContent, {
        encoding: FileSystem.EncodingType.UTF8,
      })

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: "text/csv",
          dialogTitle: "Export Transactions CSV",
        })
      } else {
        showToast("CSV generated successfully", "success")
      }
    } catch (e) {
      console.error(e)
      showToast("Failed to export CSV", "error")
    }
  }

  const handleFullBackup = async () => {
    if (!isSignedIn || isExportingBackup) return

    setIsExportingBackup(true)
    try {
      const payload = await convex.query(api.backup.exportData, {})
      const serialized = serializeBackupPayload(payload)
      const fileUri = `${FileSystem.cacheDirectory}${formatBackupFilename()}`

      await FileSystem.writeAsStringAsync(fileUri, serialized, {
        encoding: FileSystem.EncodingType.UTF8,
      })

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: "application/json",
          dialogTitle: "Export Full Backup JSON",
        })
      } else {
        showToast("Full backup generated successfully", "success")
      }
    } catch (e) {
      console.error(e)
      showToast("Failed to create full backup", "error")
    } finally {
      setIsExportingBackup(false)
    }
  }

  const handleImportCSV = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["text/csv", "text/comma-separated-values", "*/*"],
        copyToCacheDirectory: true,
      })

      if (result.canceled || !result.assets || result.assets.length === 0) return

      const fileUri = result.assets[0].uri
      const content = await FileSystem.readAsStringAsync(fileUri, {
        encoding: FileSystem.EncodingType.UTF8,
      })

      const rows = parseCSVToSubscriptions(content)
      if (rows.length === 0) {
        showAlert({
          title: "Import Failed",
          message: "No valid subscription records found in CSV file.",
          icon: "warning",
        })
        return
      }

      showAlert({
        title: "Restore Subscriptions?",
        message: `Found ${rows.length} subscriptions in CSV. This will import them to your MiniSub account.`,
        icon: "info",
        buttons: [
          { text: "Cancel", style: "cancel" },
          {
            text: "Import",
            onPress: async () => {
              try {
                await restoreSubscriptions({ subscriptions: rows as never[] })
                showToast(`Successfully imported ${rows.length} subscriptions!`, "success")
              } catch {
                showToast("Failed to import CSV records", "error")
              }
            },
          },
        ],
      })
    } catch (e) {
      console.error(e)
      showToast("Failed to read CSV file", "error")
    }
  }

  const handleImportJSON = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/json", "*/*"],
        copyToCacheDirectory: true,
      })

      if (result.canceled || !result.assets || result.assets.length === 0) return

      const fileUri = result.assets[0].uri
      const content = await FileSystem.readAsStringAsync(fileUri, {
        encoding: FileSystem.EncodingType.UTF8,
      })

      let parsed: ParsedBackup
      try {
        parsed = parseAndNormalizeBackup(content)
      } catch (err) {
        showAlert({
          title: "Invalid Backup",
          message: err instanceof Error ? err.message : "Invalid JSON backup file",
          icon: "error",
        })
        return
      }

      setPendingRestoreBackup(parsed)
    } catch (e) {
      console.error(e)
      showToast("Failed to read JSON backup file", "error")
    }
  }

  const handleCloseRestorePreview = () => {
    if (isRestoringBackup) return
    setPendingRestoreBackup(null)
  }

  const handleConfirmRestore = async () => {
    if (!pendingRestoreBackup || isRestoringBackup) return

    setIsRestoringBackup(true)
    try {
      const result = await restoreData({
        version: pendingRestoreBackup.version,
        exportedAt: pendingRestoreBackup.exportedAt,
        data: pendingRestoreBackup.data,
      })
      const c = result.counts
      const totalRestored =
        c.subscriptions +
        c.paymentMethods +
        c.payments +
        c.userSettings +
        c.accounts +
        c.transactions +
        c.budgets
      const parts = [
        c.subscriptions > 0 ? `${c.subscriptions} subs` : null,
        c.accounts > 0 ? `${c.accounts} accounts` : null,
        c.transactions > 0 ? `${c.transactions} txns` : null,
        c.budgets > 0 ? `${c.budgets} budgets` : null,
        c.paymentMethods > 0 ? `${c.paymentMethods} cards` : null,
        c.payments > 0 ? `${c.payments} payments` : null,
      ].filter(Boolean)

      showToast(
        parts.length > 0
          ? `Restored ${totalRestored} records (${parts.join(", ")})`
          : `Restored ${totalRestored} records`,
        "success"
      )
      setPendingRestoreBackup(null)
    } catch (e) {
      console.error(e)
      showToast("Failed to restore backup", "error")
    } finally {
      setIsRestoringBackup(false)
    }
  }

  const handleDeleteAll = () => {
    showAlert({
      title: "Delete All Data?",
      message: "This will permanently delete all subscriptions, transactions, accounts, and budgets. This action cannot be undone.",
      icon: "warning",
      buttons: [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete All",
          style: "destructive",
          onPress: async () => {
            try {
              await removeAllFinance()
              await removeAll()
              showToast("All finance records have been deleted.", "info")
            } catch {
              showToast("Failed to delete data", "error")
            }
          },
        },
      ],
    })
  }

  const handleSignOut = () => {
    showAlert({
      title: "Log Out",
      message: "Are you sure you want to sign out?",
      icon: "info",
      buttons: [
        { text: "Cancel", style: "cancel" },
        {
          text: "Log Out",
          style: "destructive",
          onPress: async () => {
            await signOut()
          },
        },
      ],
    })
  }

  return (
    <SafeAreaView edges={["bottom", "left", "right"]} style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 120 }}>
        {/* Preferences & Payment Methods Section */}
        <View style={{ gap: 8 }}>
          <Text style={{ fontSize: 10, fontWeight: "500", color: colors.mutedText, textTransform: "uppercase", letterSpacing: 1.2, paddingHorizontal: 4 }}>
            GENERAL & PREFERENCES
          </Text>

          <View
            style={{
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 20,
              overflow: "hidden",
            }}
          >
            {/* Preferences Row (Dark Mode, Primary Currency, Alerts) */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.push("/modal/preferences" as never)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                padding: 16,
                gap: 12,
                borderBottomWidth: 1,
                borderBottomColor: colors.borderLight,
              }}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 999,
                  backgroundColor: colors.surfaceInset,
                  borderWidth: 1,
                  borderColor: colors.border,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <SlidersHorizontal size={16} color={colors.mutedText} />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13.5, fontWeight: "500", color: colors.text }}>
                  Preferences
                </Text>
                <Text style={{ fontSize: 11, color: colors.mutedText, marginTop: 2 }}>
                  {isDark ? "Dark" : "Light"} mode · {primaryCurrency} ({getSymbol(primaryCurrency)}) · Alerts
                </Text>
              </View>

              <ChevronRight size={14} color={colors.subtleText} />
            </TouchableOpacity>

            {/* Payment Methods & Card Vault Row */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.push("/modal/cards" as never)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                padding: 16,
                gap: 12,
              }}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 999,
                  backgroundColor: colors.surfaceInset,
                  borderWidth: 1,
                  borderColor: colors.border,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <CreditCard size={16} color={colors.mutedText} />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13.5, fontWeight: "500", color: colors.text }}>
                  Payment Methods & Card Vault
                </Text>
                <Text style={{ fontSize: 11, color: colors.mutedText, marginTop: 2 }}>
                  Track cards, expiration alerts & spend breakdown
                </Text>
              </View>

              <ChevronRight size={14} color={colors.subtleText} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Data & Backup Management */}
        <View style={{ gap: 8 }}>
          <Text style={{ fontSize: 10, fontWeight: "500", color: colors.mutedText, textTransform: "uppercase", letterSpacing: 1.2, paddingHorizontal: 4 }}>
            DATA & BACKUP
          </Text>

          <View
            style={{
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 20,
              overflow: "hidden",
            }}
          >
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleExportTransactionsCSV}
              style={{
                flexDirection: "row",
                alignItems: "center",
                padding: 16,
                gap: 12,
                borderBottomWidth: 1,
                borderBottomColor: colors.borderLight,
              }}
            >
              <View style={{ width: 36, height: 36, borderRadius: 999, backgroundColor: colors.surfaceInset, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" }}>
                <FileSpreadsheet size={16} color={colors.mutedText} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13.5, fontWeight: "500", color: colors.text }}>Export Transactions CSV</Text>
                <Text style={{ fontSize: 11, color: colors.mutedText, marginTop: 2 }}>Download expenses & income for Excel / Sheets</Text>
              </View>
              <ChevronRight size={14} color={colors.subtleText} />
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleExportCSV}
              style={{
                flexDirection: "row",
                alignItems: "center",
                padding: 16,
                gap: 12,
                borderBottomWidth: 1,
                borderBottomColor: colors.borderLight,
              }}
            >
              <View style={{ width: 36, height: 36, borderRadius: 999, backgroundColor: colors.surfaceInset, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" }}>
                <FileSpreadsheet size={16} color={colors.mutedText} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13.5, fontWeight: "500", color: colors.text }}>Export Subscriptions CSV</Text>
                <Text style={{ fontSize: 11, color: colors.mutedText, marginTop: 2 }}>Download spreadsheet for Excel / Sheets</Text>
              </View>
              <ChevronRight size={14} color={colors.subtleText} />
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleImportCSV}
              style={{
                flexDirection: "row",
                alignItems: "center",
                padding: 16,
                gap: 12,
                borderBottomWidth: 1,
                borderBottomColor: colors.borderLight,
              }}
            >
              <View style={{ width: 36, height: 36, borderRadius: 999, backgroundColor: colors.surfaceInset, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" }}>
                <Upload size={16} color={colors.mutedText} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13.5, fontWeight: "500", color: colors.text }}>Import from CSV</Text>
                <Text style={{ fontSize: 11, color: colors.mutedText, marginTop: 2 }}>Upload spreadsheet to restore subscriptions</Text>
              </View>
              <ChevronRight size={14} color={colors.subtleText} />
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleExportJSON}
              style={{
                flexDirection: "row",
                alignItems: "center",
                padding: 16,
                gap: 12,
                borderBottomWidth: 1,
                borderBottomColor: colors.borderLight,
              }}
            >
              <View style={{ width: 36, height: 36, borderRadius: 999, backgroundColor: colors.surfaceInset, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" }}>
                <Download size={16} color={colors.mutedText} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13.5, fontWeight: "500", color: colors.text }}>Export JSON</Text>
                <Text style={{ fontSize: 11, color: colors.mutedText, marginTop: 2 }}>Download raw JSON subscription records</Text>
              </View>
              <ChevronRight size={14} color={colors.subtleText} />
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              disabled={isExportingBackup}
              onPress={handleFullBackup}
              style={{
                flexDirection: "row",
                alignItems: "center",
                padding: 16,
                gap: 12,
                borderBottomWidth: 1,
                borderBottomColor: colors.borderLight,
                opacity: isExportingBackup ? 0.5 : 1,
              }}
            >
              <View style={{ width: 36, height: 36, borderRadius: 999, backgroundColor: colors.surfaceInset, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" }}>
                <FileJson size={16} color={colors.mutedText} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13.5, fontWeight: "500", color: colors.text }}>Full Backup</Text>
                <Text style={{ fontSize: 11, color: colors.mutedText, marginTop: 2 }}>Export everything: subs, transactions, accounts, budgets</Text>
              </View>
              <ChevronRight size={14} color={colors.subtleText} />
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleImportJSON}
              style={{
                flexDirection: "row",
                alignItems: "center",
                padding: 16,
                gap: 12,
              }}
            >
              <View style={{ width: 36, height: 36, borderRadius: 999, backgroundColor: colors.surfaceInset, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" }}>
                <Upload size={16} color={colors.mutedText} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13.5, fontWeight: "500", color: colors.text }}>Restore JSON Backup</Text>
                <Text style={{ fontSize: 11, color: colors.mutedText, marginTop: 2 }}>Import from previous MiniSub JSON backup</Text>
              </View>
              <ChevronRight size={14} color={colors.subtleText} />
            </TouchableOpacity>
          </View>
        </View>

        {/* About App */}
        <View
          style={{
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 14,
            overflow: "hidden",
          }}
        >
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={showAboutModal}
            style={{
              flexDirection: "row",
              alignItems: "center",
              padding: 14,
              gap: 12,
            }}
          >
            <View style={{ width: 36, height: 36, borderRadius: 999, backgroundColor: colors.surfaceInset, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" }}>
              <Info size={16} color={colors.mutedText} />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13.5, fontWeight: "500", color: colors.text }}>About MiniSub</Text>
              <Text style={{ fontSize: 11, color: colors.mutedText, marginTop: 2 }}>Version 0.0.1</Text>
            </View>

            <ChevronRight size={14} color={colors.subtleText} />
          </TouchableOpacity>
        </View>

        {/* Sign out and Delete Data Group */}
        <View
          style={{
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 14,
            overflow: "hidden",
          }}
        >
          {isSignedIn && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleSignOut}
              style={{
                flexDirection: "row",
                alignItems: "center",
                padding: 16,
                gap: 12,
                borderBottomWidth: 1,
                borderBottomColor: colors.borderLight,
              }}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 999,
                  backgroundColor: colors.surfaceInset,
                  borderWidth: 1,
                  borderColor: colors.border,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <LogOut size={16} color={colors.mutedText} />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13.5, fontWeight: "500", color: colors.text }}>
                  Sign Out
                </Text>
                <Text style={{ fontSize: 11, color: colors.mutedText, marginTop: 2 }}>
                  Log out of this device
                </Text>
              </View>

              <ChevronRight size={14} color={colors.subtleText} />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleDeleteAll}
            style={{
              flexDirection: "row",
              alignItems: "center",
              padding: 14,
              gap: 12,
            }}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                backgroundColor: colors.destructiveBackground,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Trash2 size={18} color={colors.destructive} />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: "600", color: colors.destructive }}>
                Delete All Data
              </Text>
              <Text style={{ fontSize: 11, color: colors.mutedText, marginTop: 2 }}>
                Permanently erase subscriptions, transactions & budgets
              </Text>
            </View>

            <ChevronRight size={14} color={colors.subtleText} />
          </TouchableOpacity>
        </View>
      </ScrollView>

      <RestorePreviewModal
        visible={pendingRestoreBackup !== null}
        onClose={handleCloseRestorePreview}
        backup={pendingRestoreBackup}
        onConfirm={handleConfirmRestore}
        isRestoring={isRestoringBackup}
      />

    </SafeAreaView>
  )
}
