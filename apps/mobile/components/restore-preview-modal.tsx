import React from "react"
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native"
import { X } from "lucide-react-native"
import { Radii } from "@/constants/theme"
import { type BackupVersion, type ParsedBackup } from "@/lib/backup"
import { useThemeColor } from "@/hooks/use-theme-color"
import { Numeral } from "@/components/ui/surface"
import { Button } from "@/components/ui/button"

export interface RestorePreviewModalProps {
  visible: boolean
  onClose: () => void
  backup: ParsedBackup | null
  onConfirm: () => Promise<void> | void
  isRestoring: boolean
}

function getVersionLabel(version: BackupVersion): string {
  switch (version) {
    case 3:
      return "v3 full backup"
    case 2:
      return "v2 bills and payments"
    case 1:
      return "v1 bills only"
  }
}

export function RestorePreviewModal({
  visible,
  onClose,
  backup,
  onConfirm,
  isRestoring,
}: RestorePreviewModalProps) {
  const { colors } = useThemeColor()

  if (!backup) return null

  const rows = [
    { label: "Bills", value: backup.summary.counts.subscriptions.toLocaleString() },
    { label: "Accounts", value: backup.summary.counts.accounts.toLocaleString() },
    { label: "Entries", value: backup.summary.counts.transactions.toLocaleString() },
    { label: "Budgets", value: backup.summary.counts.budgets.toLocaleString() },
    { label: "Cards", value: backup.summary.counts.paymentMethods.toLocaleString() },
    { label: "Payments", value: backup.summary.counts.payments.toLocaleString() },
    { label: "Format", value: getVersionLabel(backup.version) },
  ]

  const handleClose = () => {
    if (!isRestoring) onClose()
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(10,10,15,0.72)",
          justifyContent: "center",
          alignItems: "center",
          padding: 20,
        }}
      >
        <Pressable
          disabled={isRestoring}
          onPress={handleClose}
          accessibilityLabel="Close restore preview backdrop"
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
        />

        <View
          style={{
            width: "100%",
            maxWidth: 400,
            maxHeight: "88%",
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: Radii.overlay,
            padding: 20,
            gap: 16,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text style={{ fontSize: 15, fontWeight: "500", color: colors.text }}>
              Import preview
            </Text>
            <TouchableOpacity
              onPress={handleClose}
              disabled={isRestoring}
              accessibilityLabel="Close"
            >
              <X size={16} color={colors.mutedText} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={{ flexShrink: 1 }}>
            <View>
              {rows.map((item) => (
                <View
                  key={item.label}
                  style={{
                    minHeight: 42,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    borderBottomWidth: 1,
                    borderBottomColor: colors.borderLight,
                  }}
                >
                  <Text style={{ fontSize: 13, color: colors.mutedText }}>
                    {item.label}
                  </Text>
                  <Numeral style={{ fontSize: 13, color: colors.text }}>
                    {item.value}
                  </Numeral>
                </View>
              ))}
            </View>

            <Text
              style={{
                fontSize: 12,
                lineHeight: 18,
                color: colors.destructive,
                paddingTop: 14,
              }}
            >
              Restoring replaces existing records in those categories.
            </Text>
          </ScrollView>

          <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10 }}>
            <Button variant="ghost" disabled={isRestoring} onPress={handleClose}>
              Cancel
            </Button>
            <Button loading={isRestoring} onPress={() => void onConfirm()}>
              Confirm restore
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  )
}
