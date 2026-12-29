import React, { useState, useCallback, ReactNode } from "react"
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  Linking,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { X } from "lucide-react-native"
import { Radii } from "@/constants/theme"
import { useThemeColor } from "@/hooks/use-theme-color"
import { GlobalUiContext, AlertButton, AlertOptions, AccountEditing } from "@/hooks/use-alert"
import { SearchModal } from "@/components/command-palette"
import { AddTransactionSheet } from "@/components/add-transaction-sheet"
import { AddSubscriptionSheet } from "@/components/add-subscription-sheet"
import { AddAccountSheet } from "@/components/add-account-sheet"
import { AddBudgetSheet } from "@/components/add-budget-sheet"
import { Button } from "@/components/ui/button"

export type { AlertButton, AlertOptions }

export function CustomAlertProvider({ children }: { children: ReactNode }) {
  const { colors } = useThemeColor()

  const [alertConfig, setAlertConfig] = useState<AlertOptions | null>(null)
  const [toastMessage, setToastMessage] = useState<{
    message: string
    type: "success" | "error" | "info"
  } | null>(null)
  const [aboutModalOpen, setAboutModalOpen] = useState(false)
  const [searchModalOpen, setSearchModalOpen] = useState(false)
  const [addTxnOpen, setAddTxnOpen] = useState(false)
  const [addSubOpen, setAddSubOpen] = useState(false)
  const [addAccountOpen, setAddAccountOpen] = useState(false)
  const [accountEditing, setAccountEditing] = useState<AccountEditing | null>(null)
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

  const showToast = useCallback(
    (message: string, type: "success" | "error" | "info" = "success") => {
      setToastMessage({ message, type })
      setTimeout(() => {
        setToastMessage((prev) => (prev?.message === message ? null : prev))
      }, 2800)
    },
    []
  )

  const showAboutModal = useCallback(() => setAboutModalOpen(true), [])
  const showSearchModal = useCallback(() => setSearchModalOpen(true), [])
  const showAddTransaction = useCallback(() => setAddTxnOpen(true), [])
  const showAddSubscription = useCallback(() => setAddSubOpen(true), [])
  const showAddAccount = useCallback((editing?: AccountEditing | null) => {
    setAccountEditing(editing ?? null)
    setAddAccountOpen(true)
  }, [])
  const showAddBudget = useCallback(() => setAddBudgetOpen(true), [])

  const closeAlert = () => setAlertConfig(null)

  return (
    <GlobalUiContext.Provider
      value={{
        showAlert,
        showToast,
        showAboutModal,
        showSearchModal,
        showAddTransaction,
        showAddSubscription,
        showAddAccount,
        showAddBudget,
      }}
    >
      {children}

      {toastMessage ? (
        <SafeAreaView
          edges={["top"]}
          style={{
            position: "absolute",
            top: 8,
            left: 16,
            right: 16,
            zIndex: 9999,
            alignItems: "center",
            pointerEvents: "none",
          }}
        >
          <View
            style={{
              backgroundColor: colors.surfaceHover,
              borderWidth: 1,
              borderColor: colors.border,
              paddingHorizontal: 14,
              paddingVertical: 10,
              borderRadius: Radii.overlay,
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: "500",
                color:
                  toastMessage.type === "error"
                    ? colors.destructive
                    : colors.text,
              }}
            >
              {toastMessage.message}
            </Text>
          </View>
        </SafeAreaView>
      ) : null}

      {alertConfig ? (
        <Modal
          visible={!!alertConfig}
          transparent
          animationType="fade"
          onRequestClose={closeAlert}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: "rgba(10,10,15,0.72)",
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
                borderRadius: Radii.overlay,
                borderWidth: 1,
                borderColor: colors.border,
                padding: 20,
                gap: 14,
              }}
            >
              <Text style={{ fontSize: 15, fontWeight: "500", color: colors.text }}>
                {alertConfig.title}
              </Text>

              {alertConfig.message ? (
                <Text
                  style={{
                    fontSize: 13,
                    color: colors.mutedText,
                    lineHeight: 19,
                  }}
                >
                  {alertConfig.message}
                </Text>
              ) : null}

              <View
                style={{
                  flexDirection:
                    alertConfig.buttons && alertConfig.buttons.length > 2
                      ? "column"
                      : "row",
                  justifyContent: "flex-end",
                  gap: 10,
                  paddingTop: 4,
                }}
              >
                {(alertConfig.buttons && alertConfig.buttons.length > 0
                  ? alertConfig.buttons
                  : ([{ text: "OK", style: "default" }] as AlertButton[])
                ).map((btn, index) => {
                  const isCancel = btn.style === "cancel"
                  const isDestructive = btn.style === "destructive"
                  return (
                    <Button
                      key={index}
                      size="sm"
                      variant={
                        isDestructive
                          ? "destructive"
                          : isCancel
                          ? "ghost"
                          : "primary"
                      }
                      onPress={() => {
                        closeAlert()
                        btn.onPress?.()
                      }}
                    >
                      {btn.text}
                    </Button>
                  )
                })}
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      <Modal
        visible={aboutModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAboutModalOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(10,10,15,0.72)",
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
              borderRadius: Radii.overlay,
              borderWidth: 1,
              borderColor: colors.border,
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
                MiniSub
              </Text>
              <TouchableOpacity
                onPress={() => setAboutModalOpen(false)}
                accessibilityLabel="Close dialog"
              >
                <X size={16} color={colors.mutedText} />
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 13, color: colors.mutedText, lineHeight: 19 }}>
              Personal ledger, bills, budgets, and card tracking in one quiet place.
            </Text>

            <View
              style={{
                minHeight: 44,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                borderTopWidth: 1,
                borderBottomWidth: 1,
                borderColor: colors.borderLight,
              }}
            >
              <Text style={{ fontSize: 13, color: colors.mutedText }}>Version</Text>
              <Text
                style={{
                  fontSize: 13,
                  color: colors.text,
                  fontVariant: ["tabular-nums"],
                }}
              >
                0.0.1
              </Text>
            </View>

            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
              <TouchableOpacity
                onPress={() => Linking.openURL("https://github.com/YogaDharma21/minisub")}
                style={{ minHeight: 40, justifyContent: "center" }}
              >
                <Text style={{ fontSize: 12, color: colors.signal }}>GitHub</Text>
              </TouchableOpacity>
              <Button size="sm" onPress={() => setAboutModalOpen(false)}>
                Done
              </Button>
            </View>
          </View>
        </View>
      </Modal>

      <SearchModal
        visible={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
      />

      <AddTransactionSheet
        visible={addTxnOpen}
        onClose={() => setAddTxnOpen(false)}
      />

      <AddSubscriptionSheet
        visible={addSubOpen}
        onClose={() => setAddSubOpen(false)}
      />

      <AddAccountSheet
        key={accountEditing?._id ?? "new"}
        visible={addAccountOpen}
        onClose={() => {
          setAddAccountOpen(false)
          setAccountEditing(null)
        }}
        editing={accountEditing}
      />

      <AddBudgetSheet
        visible={addBudgetOpen}
        onClose={() => setAddBudgetOpen(false)}
      />
    </GlobalUiContext.Provider>
  )
}
