import React, { useState } from "react"
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useRouter } from "expo-router"
import { useQuery, useMutation, useConvex } from "convex/react"
import { useAuth, useUser } from "@clerk/expo"
import { api } from "@/convex/_generated/api"
import { X } from "lucide-react-native"
import * as DocumentPicker from "expo-document-picker"
import * as FileSystem from "expo-file-system/legacy"
import * as Sharing from "expo-sharing"
import { exportSubscriptionsToCSV, parseCSVToSubscriptions, exportTransactionsToCSV } from "@/lib/csv"
import {
  formatBackupFilename,
  parseAndNormalizeBackup,
  serializeBackupPayload,
  type ParsedBackup,
} from "@/lib/backup"
import { RestorePreviewModal } from "@/components/restore-preview-modal"
import { PageTitle } from "@/components/ui/surface"
import { Radii } from "@/constants/theme"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useThemeColor } from "@/hooks/use-theme-color"
import { useAlert } from "@/hooks/use-alert"

export default function SettingsScreen() {
  const router = useRouter()
  const { colors } = useThemeColor()
  const { isSignedIn, signOut } = useAuth()
  const { user } = useUser()
  const { showAlert, showToast, showAboutModal } = useAlert()
  const convex = useConvex()

  const [isExportingBackup, setIsExportingBackup] = useState(false)
  const [exportSheetOpen, setExportSheetOpen] = useState(false)
  const [importSheetOpen, setImportSheetOpen] = useState(false)
  const [pendingRestoreBackup, setPendingRestoreBackup] = useState<ParsedBackup | null>(null)
  const [isRestoringBackup, setIsRestoringBackup] = useState(false)

  const subscriptions = useQuery(api.subscriptions.list, isSignedIn ? {} : "skip")
  const transactions = useQuery(api.transactions.list, isSignedIn ? {} : "skip")
  const paymentMethods = useQuery(api.paymentMethods.list, isSignedIn ? {} : "skip")
  const userSettings = useQuery(api.userSettings.get, isSignedIn ? {} : "skip")

  const removeAll = useMutation(api.subscriptions.removeAll)
  const removeAllFinance = useMutation(api.transactions.removeAll)
  const restoreSubscriptions = useMutation(api.subscriptions.restoreAll)
  const restoreData = useMutation(api.backup.restoreData)

  const { primaryCurrency } = usePrimaryCurrency()

  const handleExportCSV = async () => {
    setExportSheetOpen(false)
    if (!subscriptions || subscriptions.length === 0) {
      showAlert({ title: "Export", message: "No bills to export.", icon: "info" })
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
          dialogTitle: "Export bills CSV",
        })
      } else {
        showToast("CSV exported", "success")
      }
    } catch {
      showToast("Failed to export CSV", "error")
    }
  }

  const handleExportJSON = async () => {
    setExportSheetOpen(false)
    if (!subscriptions || subscriptions.length === 0) {
      showAlert({ title: "Export", message: "No bills to export.", icon: "info" })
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
          dialogTitle: "Export bills JSON",
        })
      }
    } catch {
      showToast("Failed to export JSON", "error")
    }
  }

  const handleExportTransactionsCSV = async () => {
    setExportSheetOpen(false)
    if (!transactions || transactions.length === 0) {
      showAlert({ title: "Export", message: "No entries to export.", icon: "info" })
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
          dialogTitle: "Export ledger CSV",
        })
      } else {
        showToast("CSV exported", "success")
      }
    } catch {
      showToast("Failed to export CSV", "error")
    }
  }

  const handleFullBackup = async () => {
    setExportSheetOpen(false)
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
          dialogTitle: "Export full backup JSON",
        })
      } else {
        showToast("Backup exported", "success")
      }
    } catch {
      showToast("Failed to create backup", "error")
    } finally {
      setIsExportingBackup(false)
    }
  }

  const handleImportCSV = async () => {
    setImportSheetOpen(false)
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["text/csv", "text/comma-separated-values", "*/*"],
        copyToCacheDirectory: true,
      })

      if (result.canceled || !result.assets || result.assets.length === 0) return

      const content = await FileSystem.readAsStringAsync(result.assets[0].uri, {
        encoding: FileSystem.EncodingType.UTF8,
      })

      const rows = parseCSVToSubscriptions(content)
      if (rows.length === 0) {
        showAlert({
          title: "Import failed",
          message: "No valid bills found in CSV file.",
          icon: "warning",
        })
        return
      }

      showAlert({
        title: "Import bills",
        message: `Import ${rows.length} bills from CSV?`,
        icon: "info",
        buttons: [
          { text: "Cancel", style: "cancel" },
          {
            text: "Import",
            onPress: async () => {
              try {
                await restoreSubscriptions({ subscriptions: rows as never[] })
                showToast(`Imported ${rows.length} bills`, "success")
              } catch {
                showToast("Failed to import CSV", "error")
              }
            },
          },
        ],
      })
    } catch {
      showToast("Failed to read CSV file", "error")
    }
  }

  const handleImportJSON = async () => {
    setImportSheetOpen(false)
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/json", "*/*"],
        copyToCacheDirectory: true,
      })

      if (result.canceled || !result.assets || result.assets.length === 0) return

      const content = await FileSystem.readAsStringAsync(result.assets[0].uri, {
        encoding: FileSystem.EncodingType.UTF8,
      })

      let parsed: ParsedBackup
      try {
        parsed = parseAndNormalizeBackup(content)
      } catch (err) {
        showAlert({
          title: "Invalid backup",
          message: err instanceof Error ? err.message : "Invalid JSON backup file",
          icon: "error",
        })
        return
      }

      setPendingRestoreBackup(parsed)
    } catch {
      showToast("Failed to read JSON backup", "error")
    }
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

      showToast(`Restored ${totalRestored} records`, "success")
      setPendingRestoreBackup(null)
    } catch {
      showToast("Failed to restore backup", "error")
    } finally {
      setIsRestoringBackup(false)
    }
  }

  const handleDeleteAll = () => {
    showAlert({
      title: "Delete data",
      message: "Permanently delete all bills, entries, accounts, and budgets?",
      icon: "warning",
      buttons: [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete data",
          style: "destructive",
          onPress: async () => {
            try {
              await removeAllFinance()
              await removeAll()
              showToast("All records deleted", "info")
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
      title: "Sign out",
      message: "Sign out of this device?",
      icon: "info",
      buttons: [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign out",
          style: "destructive",
          onPress: async () => {
            await signOut()
          },
        },
      ],
    })
  }

  const rowStyle = {
    minHeight: 54,
    paddingVertical: 12,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    gap: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  }

  const prefMeta =
    userSettings?.reminderDays !== undefined
      ? `${primaryCurrency}, ${userSettings.reminderDays}d alerts`
      : primaryCurrency

  return (
    <SafeAreaView
      edges={["left", "right"]}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 18,
          paddingBottom: 40,
          gap: 24,
        }}
      >
        <PageTitle>Settings</PageTitle>

        <View>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push("/modal/preferences" as never)}
            style={rowStyle}
          >
            <Text style={{ fontSize: 14, color: colors.text }}>Preferences</Text>
            <Text
              style={{
                fontSize: 12,
                color: colors.mutedText,
                fontVariant: ["tabular-nums"],
              }}
            >
              {prefMeta}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push("/modal/cards" as never)}
            style={rowStyle}
          >
            <Text style={{ fontSize: 14, color: colors.text }}>Card vault</Text>
            <Text
              style={{
                fontSize: 12,
                color: colors.mutedText,
                fontVariant: ["tabular-nums"],
              }}
            >
              {paymentMethods?.length ?? 0}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push("/modal/profile" as never)}
            style={rowStyle}
          >
            <Text style={{ fontSize: 14, color: colors.text }}>Profile</Text>
            <Text numberOfLines={1} style={{ fontSize: 12, color: colors.mutedText, maxWidth: 180 }}>
              {user?.fullName || user?.primaryEmailAddress?.emailAddress || "Account"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setExportSheetOpen(true)}
            style={rowStyle}
          >
            <Text style={{ fontSize: 14, color: colors.text }}>Export</Text>
            <Text style={{ fontSize: 12, color: colors.mutedText }}>CSV or JSON</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setImportSheetOpen(true)}
            style={rowStyle}
          >
            <Text style={{ fontSize: 14, color: colors.text }}>Import</Text>
            <Text style={{ fontSize: 12, color: colors.mutedText }}>Restore backup</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={showAboutModal}
            style={rowStyle}
          >
            <Text style={{ fontSize: 14, color: colors.text }}>About</Text>
            <Text
              style={{
                fontSize: 12,
                color: colors.mutedText,
                fontVariant: ["tabular-nums"],
              }}
            >
              0.0.1
            </Text>
          </TouchableOpacity>

          {isSignedIn ? (
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={handleSignOut}
              style={rowStyle}
            >
              <Text style={{ fontSize: 14, color: colors.text }}>Sign out</Text>
              <Text numberOfLines={1} style={{ fontSize: 12, color: colors.subtleText, maxWidth: 180 }}>
                {user?.primaryEmailAddress?.emailAddress || ""}
              </Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={handleDeleteAll}
            style={[rowStyle, { borderBottomWidth: 0 }]}
          >
            <Text style={{ fontSize: 14, color: colors.negative }}>Delete data</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal
        visible={exportSheetOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setExportSheetOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(10,10,15,0.72)",
            justifyContent: "flex-end",
          }}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => setExportSheetOpen(false)}
            style={{ flex: 1 }}
          />
          <View
            style={{
              backgroundColor: colors.card,
              borderTopWidth: 1,
              borderColor: colors.border,
              borderTopLeftRadius: Radii.overlay,
              borderTopRightRadius: Radii.overlay,
              padding: 20,
              paddingBottom: 32,
              gap: 4,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingBottom: 10,
              }}
            >
              <Text style={{ fontSize: 15, fontWeight: "500", color: colors.text }}>
                Export
              </Text>
              <TouchableOpacity
                onPress={() => setExportSheetOpen(false)}
                accessibilityLabel="Close dialog"
                style={{
                  width: 44,
                  height: 44,
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: -10,
                }}
              >
                <X size={16} color={colors.mutedText} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity onPress={handleExportTransactionsCSV} style={rowStyle}>
              <Text style={{ fontSize: 14, color: colors.text }}>Ledger CSV</Text>
              <Text style={{ fontSize: 12, color: colors.subtleText }}>csv</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleExportCSV} style={rowStyle}>
              <Text style={{ fontSize: 14, color: colors.text }}>Bills CSV</Text>
              <Text style={{ fontSize: 12, color: colors.subtleText }}>csv</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleExportJSON} style={rowStyle}>
              <Text style={{ fontSize: 14, color: colors.text }}>Bills JSON</Text>
              <Text style={{ fontSize: 12, color: colors.subtleText }}>json</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={isExportingBackup}
              onPress={handleFullBackup}
              style={[rowStyle, { borderBottomWidth: 0, opacity: isExportingBackup ? 0.5 : 1 }]}
            >
              <Text style={{ fontSize: 14, color: colors.text }}>Full backup JSON</Text>
              <Text style={{ fontSize: 12, color: colors.subtleText }}>json</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={importSheetOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setImportSheetOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(10,10,15,0.72)",
            justifyContent: "flex-end",
          }}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => setImportSheetOpen(false)}
            style={{ flex: 1 }}
          />
          <View
            style={{
              backgroundColor: colors.card,
              borderTopWidth: 1,
              borderColor: colors.border,
              borderTopLeftRadius: Radii.overlay,
              borderTopRightRadius: Radii.overlay,
              padding: 20,
              paddingBottom: 32,
              gap: 4,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingBottom: 10,
              }}
            >
              <Text style={{ fontSize: 15, fontWeight: "500", color: colors.text }}>
                Import
              </Text>
              <TouchableOpacity
                onPress={() => setImportSheetOpen(false)}
                accessibilityLabel="Close dialog"
                style={{
                  width: 44,
                  height: 44,
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: -10,
                }}
              >
                <X size={16} color={colors.mutedText} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity onPress={handleImportCSV} style={rowStyle}>
              <Text style={{ fontSize: 14, color: colors.text }}>Bills CSV</Text>
              <Text style={{ fontSize: 12, color: colors.subtleText }}>csv</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleImportJSON}
              style={[rowStyle, { borderBottomWidth: 0 }]}
            >
              <Text style={{ fontSize: 14, color: colors.text }}>Full backup JSON</Text>
              <Text style={{ fontSize: 12, color: colors.subtleText }}>json</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <RestorePreviewModal
        visible={pendingRestoreBackup !== null}
        onClose={() => {
          if (!isRestoringBackup) setPendingRestoreBackup(null)
        }}
        backup={pendingRestoreBackup}
        onConfirm={handleConfirmRestore}
        isRestoring={isRestoringBackup}
      />
    </SafeAreaView>
  )
}
