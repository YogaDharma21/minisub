import React, { useMemo, useState } from "react"
import {
  Linking,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native"
import {
  Check,
  Compass,
  ExternalLink,
  RotateCcw,
  X,
} from "lucide-react-native"
import { Button } from "@/components/ui/button"
import { getCancellationGuide } from "@/constants/default-templates"
import { useThemeColor } from "@/hooks/use-theme-color"

interface CancellationGuideModalProps {
  visible: boolean
  onClose: () => void
  subscriptionName: string
  customCancelUrl?: string
}

interface CancellationGuideContentProps {
  subscriptionName: string
  customCancelUrl?: string
  onClose: () => void
}

function CancellationGuideContent({
  subscriptionName,
  customCancelUrl,
  onClose,
}: CancellationGuideContentProps) {
  const { colors } = useThemeColor()
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({})

  const guide = useMemo(
    () => getCancellationGuide(subscriptionName, customCancelUrl),
    [subscriptionName, customCancelUrl]
  )

  const toggleStep = (index: number) => {
    setCheckedSteps((prev) => ({
      ...prev,
      [index]: !prev[index],
    }))
  }

  const completedCount = useMemo(
    () => guide.steps.filter((_, idx) => !!checkedSteps[idx]).length,
    [guide.steps, checkedSteps]
  )

  const progressPercentage =
    guide.steps.length > 0
      ? Math.round((completedCount / guide.steps.length) * 100)
      : 0

  const allCompleted =
    completedCount === guide.steps.length && guide.steps.length > 0

  const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(
    `how to cancel ${subscriptionName} subscription`
  )}`

  return (
    <View
      style={{
        width: "100%",
        maxWidth: 400,
        maxHeight: "85%",
        backgroundColor: colors.card,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: colors.border,
        padding: 20,
        gap: 14,
      }}
    >
      {/* Header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            flex: 1,
          }}
        >
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              backgroundColor: colors.surfaceInset,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Compass size={18} color={colors.text} />
          </View>
          <View style={{ flex: 1 }}>
            <Text
              numberOfLines={1}
              style={{
                fontSize: 16,
                fontWeight: "600",
                color: colors.text,
              }}
            >
              Cancel {subscriptionName}
            </Text>
            <Text
              numberOfLines={1}
              style={{
                fontSize: 12,
                color: colors.mutedText,
                marginTop: 1,
              }}
            >
              {guide.isGeneric
                ? "Standard cancellation walkthrough"
                : "Step-by-step walkthrough guide"}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={onClose}
          activeOpacity={0.7}
          style={{
            width: 30,
            height: 30,
            borderRadius: 999,
            backgroundColor: colors.surfaceInset,
            borderWidth: 1,
            borderColor: colors.border,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <X size={15} color={colors.mutedText} />
        </TouchableOpacity>
      </View>

      {/* Direct Cancellation Page Callout or Search Fallback */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surfaceInset,
          padding: 12,
        }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            style={{
              fontSize: 12,
              fontWeight: "600",
              color: colors.text,
            }}
          >
            {guide.cancelUrl
              ? "Direct Cancellation Page"
              : "Search Provider Settings"}
          </Text>
          <Text
            numberOfLines={1}
            style={{
              fontSize: 11,
              color: colors.mutedText,
            }}
          >
            {guide.cancelUrl
              ? guide.cancelUrl
              : `Find online cancellation for ${subscriptionName}`}
          </Text>
        </View>

        {guide.cancelUrl ? (
          <Button
            variant="primary"
            size="sm"
            onPress={() => Linking.openURL(guide.cancelUrl!)}
            icon={<ExternalLink size={12} color={colors.primaryForeground} />}
          >
            Open
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onPress={() => Linking.openURL(searchUrl)}
            icon={<ExternalLink size={12} color={colors.text} />}
          >
            Search
          </Button>
        )}
      </View>

      {/* Checklist Progress */}
      <View style={{ gap: 6 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text style={{ fontSize: 12, color: colors.mutedText }}>
            Checklist
          </Text>
          <Text
            style={{
              fontSize: 11,
              color: allCompleted ? colors.emerald : colors.mutedText,
              fontVariant: ["tabular-nums"],
            }}
          >
            {completedCount} / {guide.steps.length} completed (
            {progressPercentage}%)
          </Text>
        </View>

        <View
          style={{
            height: 6,
            width: "100%",
            borderRadius: 999,
            backgroundColor: colors.surfaceInset,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: "100%",
              width: `${progressPercentage}%`,
              borderRadius: 999,
              backgroundColor: allCompleted ? colors.emerald : colors.primary,
            }}
          />
        </View>
      </View>

      {/* Interactive Step List */}
      <ScrollView
        style={{ maxHeight: 280 }}
        contentContainerStyle={{ gap: 8 }}
        showsVerticalScrollIndicator={false}
      >
        {guide.steps.map((step, index) => {
          const isDone = !!checkedSteps[index]
          return (
            <TouchableOpacity
              key={index}
              activeOpacity={0.7}
              onPress={() => toggleStep(index)}
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                gap: 10,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surfaceInset,
                padding: 12,
                opacity: isDone ? 0.7 : 1,
              }}
            >
              <View
                style={{
                  marginTop: 1,
                  width: 20,
                  height: 20,
                  borderRadius: 6,
                  borderWidth: 1,
                  borderColor: isDone ? colors.emerald : colors.border,
                  backgroundColor: isDone
                    ? colors.emeraldBackground
                    : colors.surface,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {isDone ? (
                  <Check size={12} color={colors.emerald} />
                ) : (
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: "600",
                      color: colors.mutedText,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {index + 1}
                  </Text>
                )}
              </View>

              <Text
                style={{
                  flex: 1,
                  fontSize: 12,
                  lineHeight: 18,
                  color: isDone ? colors.mutedText : colors.text,
                  textDecorationLine: isDone ? "line-through" : "none",
                }}
              >
                {step}
              </Text>
            </TouchableOpacity>
          )
        })}
      </ScrollView>

      {/* Footer */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          paddingTop: 2,
        }}
      >
        {completedCount > 0 ? (
          <Button
            variant="ghost"
            size="sm"
            onPress={() => setCheckedSteps({})}
            icon={<RotateCcw size={12} color={colors.mutedText} />}
            textStyle={{ color: colors.mutedText }}
          >
            Reset
          </Button>
        ) : (
          <View />
        )}

        <Button variant="outline" size="sm" onPress={onClose}>
          Done
        </Button>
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
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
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
        {visible && (
          <CancellationGuideContent
            key={`${subscriptionName}-${customCancelUrl ?? ""}-${visible}`}
            subscriptionName={subscriptionName}
            customCancelUrl={customCancelUrl}
            onClose={onClose}
          />
        )}
      </View>
    </Modal>
  )
}
