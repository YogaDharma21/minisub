import React, { useMemo, useState } from "react"
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useMutation, useQuery } from "convex/react"
import { useAuth } from "@clerk/expo"
import { api } from "@/convex/_generated/api"
import { ReconcileAccountSheet } from "@/components/reconcile-account-sheet"
import { Numeral } from "@/components/ui/surface"
import { usePrimaryCurrency } from "@/hooks/use-primary-currency"
import { useThemeColor } from "@/hooks/use-theme-color"
import { useAlert } from "@/hooks/use-alert"
import { convertCurrency, formatCurrencyAmount } from "@/lib/currency"
import { accountTypeMeta } from "@/constants/finance"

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

export default function AccountsScreen() {
  const { colors } = useThemeColor()
  const { isSignedIn } = useAuth()
  const { showAlert, showToast, showAddAccount } = useAlert()
  const [reconciling, setReconciling] = useState<AccountDoc | null>(null)

  const accounts = useQuery(
    api.accounts.list,
    isSignedIn ? { includeArchived: true } : "skip"
  )
  const archiveMutation = useMutation(api.accounts.archive)
  const removeMutation = useMutation(api.accounts.remove)

  const { primaryCurrency, rates } = usePrimaryCurrency()

  const { active, archived, totalNetWorth } = useMemo(() => {
    const all = accounts || []
    const active = all.filter((a) => !a.isArchived)
    const archived = all.filter((a) => a.isArchived)
    const totalNetWorth = active.reduce(
      (s, a) => s + convertCurrency(a.balance, a.currency, primaryCurrency, rates),
      0
    )
    return { active, archived, totalNetWorth }
  }, [accounts, primaryCurrency, rates])

  const handleArchive = async (a: AccountDoc) => {
    try {
      await archiveMutation({ id: a._id as never })
      showToast(a.isArchived ? "Account restored" : "Account archived", "success")
    } catch {
      showToast("Failed to update account", "error")
    }
  }

  const handleDelete = (a: AccountDoc) => {
    showAlert({
      title: "Delete account",
      message: `Remove ${a.name}? Linked entries remain detached.`,
      icon: "warning",
      buttons: [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await removeMutation({ id: a._id as never })
              showToast("Account deleted", "success")
            } catch {
              showToast("Failed to delete account", "error")
            }
          },
        },
      ],
    })
  }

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
          gap: 28,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <View style={{ gap: 6, flex: 1 }}>
            <Text style={{ fontSize: 12, fontWeight: "500", color: colors.mutedText }}>
              Total balance
            </Text>
            {accounts === undefined ? (
              <ActivityIndicator
                size="small"
                color={colors.mutedText}
                style={{ alignSelf: "flex-start" }}
              />
            ) : (
              <Numeral
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{
                  fontSize: 34,
                  fontWeight: "400",
                  letterSpacing: -0.9,
                  lineHeight: 38,
                }}
              >
                {formatCurrencyAmount(totalNetWorth, primaryCurrency)}
              </Numeral>
            )}
          </View>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => showAddAccount()}
            style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 4 }}
          >
            <Text style={{ fontSize: 12, fontWeight: "500", color: colors.mutedText }}>
              Add account
            </Text>
          </TouchableOpacity>
        </View>

        {accounts === undefined ? (
          <ActivityIndicator size="small" color={colors.mutedText} style={{ marginTop: 12 }} />
        ) : active.length === 0 && archived.length === 0 ? (
          <Text style={{ fontSize: 13, color: colors.mutedText, paddingVertical: 16 }}>
            No accounts yet
          </Text>
        ) : (
          <View>
            {active.map((a) => {
              const meta = accountTypeMeta(a.type)
              return (
                <View
                  key={a._id}
                  style={{
                    minHeight: 64,
                    paddingVertical: 14,
                    gap: 10,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.borderLight,
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                    }}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        numberOfLines={1}
                        style={{ fontSize: 14, fontWeight: "400", color: colors.text }}
                      >
                        {a.name}
                      </Text>
                      <Text
                        style={{
                          fontSize: 12,
                          color: colors.subtleText,
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {a.last4 ? `${meta.label} ${a.last4}` : meta.label}
                      </Text>
                    </View>

                    <View style={{ alignItems: "flex-end", gap: 2 }}>
                      <Numeral style={{ fontSize: 14, fontWeight: "400" }}>
                        {formatCurrencyAmount(
                          convertCurrency(a.balance, a.currency, primaryCurrency, rates),
                          primaryCurrency
                        )}
                      </Numeral>
                      {a.currency !== primaryCurrency ? (
                        <Text
                          style={{
                            fontSize: 11,
                            color: colors.subtleText,
                            fontVariant: ["tabular-nums"],
                          }}
                        >
                          {a.balance.toLocaleString()} {a.currency}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  <View style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
                    <TouchableOpacity
                      onPress={() => setReconciling(a)}
                      hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                    >
                      <Text style={{ fontSize: 12, color: colors.mutedText }}>
                        Reconcile
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => showAddAccount(a)}
                      hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                    >
                      <Text style={{ fontSize: 12, color: colors.mutedText }}>
                        Edit
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleArchive(a)}
                      hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                    >
                      <Text style={{ fontSize: 12, color: colors.mutedText }}>
                        Archive
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleDelete(a)}
                      hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                      style={{ marginLeft: "auto" }}
                    >
                      <Text style={{ fontSize: 12, color: colors.negative }}>
                        Delete
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )
            })}
          </View>
        )}

        {archived.length > 0 ? (
          <View style={{ gap: 6 }}>
            <Text style={{ fontSize: 12, fontWeight: "500", color: colors.mutedText }}>
              Archived
            </Text>
            {archived.map((a) => (
              <View
                key={a._id}
                style={{
                  minHeight: 48,
                  paddingVertical: 10,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.borderLight,
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{ fontSize: 14, color: colors.mutedText, flex: 1 }}
                >
                  {a.name}
                </Text>
                <View style={{ flexDirection: "row", gap: 16 }}>
                  <TouchableOpacity
                    onPress={() => handleArchive(a)}
                    hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                  >
                    <Text style={{ fontSize: 12, color: colors.mutedText }}>
                      Restore
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleDelete(a)}
                    hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                  >
                    <Text style={{ fontSize: 12, color: colors.negative }}>
                      Delete
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>

      <ReconcileAccountSheet
        visible={!!reconciling}
        onClose={() => setReconciling(null)}
        account={reconciling}
      />
    </SafeAreaView>
  )
}
