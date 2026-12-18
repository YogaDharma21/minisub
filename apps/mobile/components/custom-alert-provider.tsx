import React, { useState, useCallback, ReactNode } from "react"
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  Linking,
  Image,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import {
  AlertTriangle,
  Info,
  CheckCircle2,
  XCircle,
  Code2,
  X,
  ExternalLink,
  Shield,
  Layers,
  Sparkles,
} from "lucide-react-native"
import { useThemeColor } from "@/hooks/use-theme-color"
import { GlobalUiContext, AlertButton, AlertOptions, AccountEditing } from "@/hooks/use-alert"
import { SearchModal } from "@/components/command-palette"
import { AddTransactionSheet } from "@/components/add-transaction-sheet"
import { AddSubscriptionSheet } from "@/components/add-subscription-sheet"
import { AddAccountSheet } from "@/components/add-account-sheet"
import { AddBudgetSheet } from "@/components/add-budget-sheet"

export type { AlertButton, AlertOptions }

export function CustomAlertProvider({ children }: { children: ReactNode }) {
  const { colors } = useThemeColor()

  // Alert State
  const [alertConfig, setAlertConfig] = useState<AlertOptions | null>(null)

  // Toast State
  const [toastMessage, setToastMessage] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null)

  // About Modal State
  const [aboutModalOpen, setAboutModalOpen] = useState(false)

  // Search Modal State
  const [searchModalOpen, setSearchModalOpen] = useState(false)

  // Add Transaction Sheet State
  const [addTxnOpen, setAddTxnOpen] = useState(false)

  // Add Subscription Sheet State
  const [addSubOpen, setAddSubOpen] = useState(false)

  // Add Account Sheet State
  const [addAccountOpen, setAddAccountOpen] = useState(false)
  const [accountEditing, setAccountEditing] = useState<AccountEditing | null>(null)

  // Add Budget Sheet State
  const [addBudgetOpen, setAddBudgetOpen] = useState(false)

  const showAlert = useCallback(
    (options: AlertOptions | string, message?: string, buttons?: AlertButton[]) => {
      if (typeof options === "string") {
        setAlertConfig({
          title: options,
          message: message || "",
          buttons: buttons && buttons.length > 0 ? buttons : [{ text: "OK", style: "default" }],
        })
      } else {
        setAlertConfig(options)
      }
    },
    []
  )

  const showToast = useCallback((message: string, type: "success" | "error" | "info" = "success") => {
    setToastMessage({ message, type })
    setTimeout(() => {
      setToastMessage((prev) => (prev?.message === message ? null : prev))
    }, 2800)
  }, [])

  const showAboutModal = useCallback(() => {
    setAboutModalOpen(true)
  }, [])

  const showSearchModal = useCallback(() => {
    setSearchModalOpen(true)
  }, [])

  const showAddTransaction = useCallback(() => {
    setAddTxnOpen(true)
  }, [])

  const showAddSubscription = useCallback(() => {
    setAddSubOpen(true)
  }, [])

  const showAddAccount = useCallback((editing?: AccountEditing | null) => {
    setAccountEditing(editing ?? null)
    setAddAccountOpen(true)
  }, [])

  const showAddBudget = useCallback(() => {
    setAddBudgetOpen(true)
  }, [])

  const closeAlert = () => {
    setAlertConfig(null)
  }

  const renderAlertIcon = () => {
    if (!alertConfig) return null
    if (alertConfig.icon === "warning") {
      return (
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(245, 158, 11, 0.15)", alignItems: "center", justifyContent: "center", marginBottom: 12 }}>
          <AlertTriangle size={24} color={colors.amber} />
        </View>
      )
    }
    if (alertConfig.icon === "error") {
      return (
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(239, 68, 68, 0.15)", alignItems: "center", justifyContent: "center", marginBottom: 12 }}>
          <XCircle size={24} color={colors.destructive} />
        </View>
      )
    }
    if (alertConfig.icon === "success") {
      return (
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(16, 185, 129, 0.15)", alignItems: "center", justifyContent: "center", marginBottom: 12 }}>
          <CheckCircle2 size={24} color={colors.emerald} />
        </View>
      )
    }
    return (
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceHover, alignItems: "center", justifyContent: "center", marginBottom: 12 }}>
        <Info size={24} color={colors.primary} />
      </View>
    )
  }

  return (
    <GlobalUiContext.Provider value={{ showAlert, showToast, showAboutModal, showSearchModal, showAddTransaction, showAddSubscription, showAddAccount, showAddBudget }}>
      {children}

      {/* Custom Global Toast */}
      {toastMessage && (
        <SafeAreaView
          edges={["top"]}
          style={{
            position: "absolute",
            top: 10,
            left: 16,
            right: 16,
            zIndex: 9999,
            alignItems: "center",
            pointerEvents: "none",
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor:
                toastMessage.type === "error"
                  ? colors.destructive
                  : toastMessage.type === "success"
                  ? colors.emerald
                  : colors.primary,
              paddingHorizontal: 16,
              paddingVertical: 10,
              borderRadius: 24,
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.25,
              shadowRadius: 10,
              elevation: 8,
            }}
          >
            {toastMessage.type === "error" ? (
              <XCircle size={16} color={colors.destructive} />
            ) : toastMessage.type === "success" ? (
              <CheckCircle2 size={16} color={colors.emerald} />
            ) : (
              <Info size={16} color={colors.primary} />
            )}
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text }}>
              {toastMessage.message}
            </Text>
          </View>
        </SafeAreaView>
      )}

      {/* Custom Alert / Confirmation Dialog */}
      {alertConfig && (
        <Modal
          visible={!!alertConfig}
          transparent={true}
          animationType="fade"
          onRequestClose={closeAlert}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: "rgba(0, 0, 0, 0.65)",
              justifyContent: "center",
              alignItems: "center",
              paddingHorizontal: 24,
            }}
          >
            <View
              style={{
                width: "100%",
                maxWidth: 340,
                backgroundColor: colors.card,
                borderRadius: 20,
                borderWidth: 1,
                borderColor: colors.border,
                padding: 20,
                alignItems: "center",
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 10 },
                shadowOpacity: 0.35,
                shadowRadius: 20,
                elevation: 12,
              }}
            >
              {renderAlertIcon()}

              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "800",
                  color: colors.text,
                  textAlign: "center",
                  marginBottom: alertConfig.message ? 8 : 16,
                }}
              >
                {alertConfig.title}
              </Text>

              {alertConfig.message ? (
                <Text
                  style={{
                    fontSize: 13,
                    color: colors.mutedText,
                    textAlign: "center",
                    lineHeight: 18,
                    marginBottom: 20,
                  }}
                >
                  {alertConfig.message}
                </Text>
              ) : null}

              {/* Action Buttons */}
              <View
                style={{
                  width: "100%",
                  flexDirection:
                    alertConfig.buttons && alertConfig.buttons.length > 2
                      ? "column"
                      : "row",
                  gap: 10,
                }}
              >
                {(alertConfig.buttons && alertConfig.buttons.length > 0
                  ? alertConfig.buttons
                  : ([{ text: "OK", style: "default" }] as AlertButton[])
                ).map((btn, index) => {
                  const isCancel = btn.style === "cancel"
                  const isDestructive = btn.style === "destructive"

                  return (
                    <TouchableOpacity
                      key={index}
                      activeOpacity={0.7}
                      onPress={() => {
                        closeAlert()
                        btn.onPress?.()
                      }}
                      style={{
                        flex: alertConfig.buttons && alertConfig.buttons.length > 2 ? undefined : 1,
                        paddingVertical: 12,
                        paddingHorizontal: 14,
                        borderRadius: 12,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: isDestructive
                          ? colors.destructive
                          : isCancel
                          ? colors.surface
                          : colors.primary,
                        borderWidth: isCancel ? 1 : 0,
                        borderColor: colors.border,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: "700",
                          color: isDestructive
                            ? "#ffffff"
                            : isCancel
                            ? colors.text
                            : colors.primaryForeground,
                        }}
                      >
                        {btn.text}
                      </Text>
                    </TouchableOpacity>
                  )
                })}
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* Custom About MiniSub Modal */}
      <Modal
        visible={aboutModalOpen}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setAboutModalOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0, 0, 0, 0.7)",
            justifyContent: "center",
            alignItems: "center",
            paddingHorizontal: 20,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 360,
              backgroundColor: colors.card,
              borderRadius: 22,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 22,
              alignItems: "center",
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 12 },
              shadowOpacity: 0.4,
              shadowRadius: 24,
              elevation: 16,
            }}
          >
            {/* Top Close Button */}
            <TouchableOpacity
              onPress={() => setAboutModalOpen(false)}
              style={{
                position: "absolute",
                top: 14,
                right: 14,
                width: 28,
                height: 28,
                borderRadius: 14,
                backgroundColor: colors.surface,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={16} color={colors.mutedText} />
            </TouchableOpacity>

            {/* App Icon */}
            <Image
              source={require("@/assets/images/icon.png")}
              style={{
                width: 64,
                height: 64,
                borderRadius: 16,
                marginTop: 8,
                marginBottom: 12,
                shadowColor: "#000000",
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.3,
                shadowRadius: 8,
              }}
              resizeMode="contain"
            />

            <Text style={{ fontSize: 19, fontWeight: "900", color: colors.text }}>
              MiniSub
            </Text>

            <View
              style={{
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                paddingHorizontal: 8,
                paddingVertical: 3,
                borderRadius: 8,
                marginTop: 4,
                marginBottom: 12,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: "700", color: colors.primary }}>
                v0.1.0
              </Text>
            </View>

            <Text
              style={{
                fontSize: 13,
                color: colors.mutedText,
                textAlign: "center",
                lineHeight: 18,
                marginBottom: 16,
              }}
            >
              Sleek personal finance tracker with budgets, accounts, and a subscription tracker built in.
            </Text>

            {/* Feature Badges */}
            <View style={{ width: "100%", gap: 8, marginBottom: 18 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  backgroundColor: colors.surface,
                  padding: 10,
                  borderRadius: 10,
                }}
              >
                <Layers size={16} color={colors.primary} />
                <Text style={{ fontSize: 12, fontWeight: "600", color: colors.text }}>
                  Expenses, Budgets & Net Worth Tracking
                </Text>
              </View>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  backgroundColor: colors.surface,
                  padding: 10,
                  borderRadius: 10,
                }}
              >
                <Shield size={16} color={colors.emerald} />
                <Text style={{ fontSize: 12, fontWeight: "600", color: colors.text }}>
                  Encrypted Card Vault & Expiration Alerts
                </Text>
              </View>
            </View>

            {/* Action Buttons */}
            <View style={{ width: "100%", gap: 8 }}>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => Linking.openURL("https://github.com/YogaDharma21/minisub")}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.border,
                  paddingVertical: 12,
                  borderRadius: 12,
                }}
              >
                <Code2 size={16} color={colors.text} />
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>
                  View on GitHub
                </Text>
                <ExternalLink size={14} color={colors.mutedText} />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setAboutModalOpen(false)}
                style={{
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: colors.primary,
                  paddingVertical: 12,
                  borderRadius: 12,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.primaryForeground }}>
                  Done
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Global Search Modal */}
      <SearchModal
        visible={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
      />

      {/* Global Add Transaction Sheet */}
      <AddTransactionSheet
        visible={addTxnOpen}
        onClose={() => setAddTxnOpen(false)}
      />

      {/* Global Add Subscription Sheet */}
      <AddSubscriptionSheet
        visible={addSubOpen}
        onClose={() => setAddSubOpen(false)}
      />

      {/* Global Add Account Sheet */}
      <AddAccountSheet
        key={accountEditing?._id ?? "new"}
        visible={addAccountOpen}
        onClose={() => {
          setAddAccountOpen(false)
          setAccountEditing(null)
        }}
        editing={accountEditing}
      />

      {/* Global Add Budget Sheet */}
      <AddBudgetSheet
        visible={addBudgetOpen}
        onClose={() => setAddBudgetOpen(false)}
      />
    </GlobalUiContext.Provider>
  )
}
