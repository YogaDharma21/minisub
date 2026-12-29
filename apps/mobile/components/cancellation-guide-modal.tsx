import React, { useMemo, useState } from "react"
import {
  Linking,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native"
import { Check, X } from "lucide-react-native"
import { Button } from "@/components/ui/button"
import { Radii } from "@/constants/theme"
import { getCancellationGuide } from "@/constants/default-templates"
import { useThemeColor } from "@/hooks/use-theme-color"

function safeHttpUrl(raw?: string | null): string | null {
  if (!raw) return null
  try {
    const u = new URL(raw)
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null
  } catch {
    return null
  }
}

interface CancellationGuideModalProps {
  visible: boolean
  onClose: () => void
  subscriptionName: string
  customCancelUrl?: string
}

function CancellationGuideContent({
  subscriptionName,
  customCancelUrl,
  onClose,
}: {
  subscriptionName: string
  customCancelUrl?: string
  onClose: () => void
}) {
  const { colors } = useThemeColor()
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({})

  const guide = useMemo(
    () => getCancellationGuide(subscriptionName, customCancelUrl),
    [subscriptionName, customCancelUrl]
  )

  const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(
    `how to cancel ${subscriptionName} subscription`
  )}`
  const safeTargetUrl = safeHttpUrl(guide.cancelUrl || searchUrl)

  return (
    <View
      style={{
        width: "100%",
        maxWidth: 400,
        maxHeight: "85%",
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
          gap: 12,
        }}
      >
        <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: "500", color: colors.text, flex: 1 }}>
          How to cancel {subscriptionName}
        </Text>
        <TouchableOpacity onPress={onClose} accessibilityLabel="Close dialog">
          <X size={16} color={colors.mutedText} />
        </TouchableOpacity>
      </View>

      <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false}>
        {guide.steps.map((step, index) => {
          const isDone = !!checkedSteps[index]
          return (
            <TouchableOpacity
              key={index}
              activeOpacity={0.75}
              onPress={() => setCheckedSteps((prev) => ({ ...prev, [index]: !prev[index] }))}
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                gap: 12,
                paddingVertical: 12,
                borderBottomWidth: 1,
                borderBottomColor: colors.borderLight,
              }}
            >
              <View
                style={{
                  marginTop: 2,
                  width: 18,
                  height: 18,
                  borderRadius: 4,
                  backgroundColor: isDone ? colors.signal : colors.surface,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {isDone ? (
                  <Check size={12} color={colors.signalForeground} strokeWidth={2.5} />
                ) : (
                  <Text style={{ fontSize: 11, color: colors.mutedText, fontVariant: ["tabular-nums"] }}>
                    {index + 1}
                  </Text>
                )}
              </View>
              <Text
                style={{
                  flex: 1,
                  fontSize: 13,
                  lineHeight: 19,
                  color: isDone ? colors.subtleText : colors.text,
                }}
              >
                {step}
              </Text>
            </TouchableOpacity>
          )
        })}
      </ScrollView>

      <View
        style={{
          backgroundColor: colors.well,
          borderRadius: Radii.control,
          padding: 12,
          gap: 8,
        }}
      >
        <Text numberOfLines={1} style={{ fontSize: 12, color: colors.mutedText }}>
          {guide.cancelUrl || searchUrl}
        </Text>
        {safeTargetUrl ? (
          <TouchableOpacity
            onPress={() => Linking.openURL(safeTargetUrl)}
            style={{ alignSelf: "flex-start" }}
          >
            <Text style={{ fontSize: 12, color: colors.signal }}>
              {guide.cancelUrl ? "Open link" : "Search steps"}
            </Text>
          </TouchableOpacity>
        ) : (
          <Text style={{ fontSize: 12, color: colors.subtleText }}>
            Invalid link
          </Text>
        )}
      </View>

      <View style={{ flexDirection: "row", justifyContent: "flex-end" }}>
        <Button size="sm" onPress={onClose}>Done</Button>
      </View>
    </View>
  )
}

export function CancellationGuideModal({
  visible,
  onClose,
  subscriptionName,
  customCancelUrl,
}: CancellationGuideModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(10,10,15,0.72)",
          justifyContent: "center",
          alignItems: "center",
          padding: 20,
        }}
      >
        {visible ? (
          <CancellationGuideContent
            key={`${subscriptionName}-${customCancelUrl ?? ""}-${visible}`}
            subscriptionName={subscriptionName}
            customCancelUrl={customCancelUrl}
            onClose={onClose}
          />
        ) : null}
      </View>
    </Modal>
  )
}
