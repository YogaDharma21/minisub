import React from "react"
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native"
import { AlertTriangle, X } from "lucide-react-native"
import { type BackupVersion, type ParsedBackup } from "@/lib/backup"
import { useThemeColor } from "@/hooks/use-theme-color"
import { Numeral } from "@/components/ui/surface"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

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
      return "v3 - Full Database"
    case 2:
      return "v2 - Subscriptions & Payments"
    case 1:
      return "v1 - Subscriptions Only"
  }
}

function formatExportedDate(dateString?: string): string | null {
  if (!dateString) return null
  try {
    const date = new Date(dateString)
    if (isNaN(date.getTime())) return dateString
    return date.toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    })
  } catch {
    return dateString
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

  if (!backup) {
    return null
  }

  const breakdownItems = [
    {
      label: "Subscriptions",
      value: backup.summary.counts.subscriptions.toLocaleString(),
    },
    {
      label: "Accounts",
      value: backup.summary.counts.accounts.toLocaleString(),
    },
    {
      label: "Transactions",
      value: backup.summary.counts.transactions.toLocaleString(),
    },
    {
      label: "Budgets",
      value: backup.summary.counts.budgets.toLocaleString(),
    },
    {
      label: "Payment Methods",
      value: backup.summary.counts.paymentMethods.toLocaleString(),
    },
    {
      label: "Payment Records",
      value: backup.summary.counts.payments.toLocaleString(),
    },
    {
      label: "Settings",
      value: backup.data.userSettings ? "Configured" : "None",
    },
  ]

  const exportedDate = formatExportedDate(backup.exportedAt)

  const handleClose = () => {
    if (isRestoring) return
    onClose()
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
          backgroundColor: "rgba(0, 0, 0, 0.7)",
          justifyContent: "center",
          alignItems: "center",
          padding: 20,
        }}
      >
        <Pressable
          disabled={isRestoring}
          onPress={handleClose}
          accessibilityLabel="Close restore preview backdrop"
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
          }}
        />

        <View
          style={{
            width: "100%",
            maxWidth: 420,
            maxHeight: "90%",
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 24,
            padding: 20,
            gap: 16,
          }}
        >
          <View style={{ gap: 6 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "600",
                  letterSpacing: -0.2,
                  color: colors.text,
                }}
              >
                Restore Backup
              </Text>
              <TouchableOpacity
                onPress={handleClose}
                disabled={isRestoring}
                accessibilityLabel="Close"
                hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
                style={{
                  padding: 4,
                  opacity: isRestoring ? 0.4 : 1,
                }}
              >
                <X size={18} color={colors.mutedText} />
              </TouchableOpacity>
            </View>
            <Text
              style={{
                fontSize: 12,
                lineHeight: 17,
                color: colors.mutedText,
              }}
            >
              Review backup contents before replacing data.
            </Text>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ gap: 14 }}
          >
            <View
              style={{
                backgroundColor: colors.surfaceInset,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 14,
                paddingHorizontal: 12,
                paddingVertical: 10,
                flexDirection: "row",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <Text style={{ fontSize: 12, color: colors.mutedText }}>
                  Format
                </Text>
                <Badge
                  variant="secondary"
                  style={{
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                  textStyle={{
                    textTransform: "none",
                    fontSize: 11,
                    letterSpacing: 0,
                    color: colors.text,
                  }}
                >
                  {getVersionLabel(backup.version)}
                </Badge>
              </View>
              {exportedDate ? (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Text style={{ fontSize: 12, color: colors.mutedText }}>
                    Exported:
                  </Text>
                  <Numeral style={{ fontSize: 12 }}>{exportedDate}</Numeral>
                </View>
              ) : null}
            </View>

            <View
              style={{
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 16,
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  backgroundColor: colors.surfaceInset,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                  flexDirection: "row",
                  justifyContent: "space-between",
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "500",
                    color: colors.mutedText,
                  }}
                >
                  Category
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "500",
                    color: colors.mutedText,
                    textAlign: "right",
                  }}
                >
                  Records
                </Text>
              </View>

              {breakdownItems.map((item, index) => (
                <View
                  key={item.label}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingHorizontal: 14,
                    paddingVertical: 9,
                    borderTopWidth: index > 0 ? 1 : 0,
                    borderTopColor: colors.border,
                  }}
                >
                  <Text style={{ fontSize: 13, color: colors.text }}>
                    {item.label}
                  </Text>
                  <Numeral
                    style={{
                      fontSize: 13,
                      fontWeight: "500",
                      textAlign: "right",
                    }}
                  >
                    {item.value}
                  </Numeral>
                </View>
              ))}
            </View>

            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                gap: 10,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.destructiveBackground,
                padding: 12,
              }}
            >
              <AlertTriangle
                size={16}
                color={colors.destructive}
                style={{ marginTop: 1 }}
              />
              <Text
                style={{
                  flex: 1,
                  fontSize: 12,
                  lineHeight: 17,
                  color: colors.destructive,
                }}
              >
                Restoring this backup will replace existing data in the affected
                categories. This action cannot be reversed.
              </Text>
            </View>
          </ScrollView>

          <View
            style={{
              flexDirection: "row",
              justifyContent: "flex-end",
              gap: 10,
            }}
          >
            <Button
              variant="outline"
              disabled={isRestoring}
              onPress={handleClose}
              style={{ flex: 1 }}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={isRestoring}
              onPress={() => void onConfirm()}
              style={{ flex: 1 }}
            >
              Restore Data
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  )
}
