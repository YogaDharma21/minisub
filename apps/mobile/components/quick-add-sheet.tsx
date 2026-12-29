import React, { useEffect, useRef, useState } from "react"
import { Animated, Easing, Modal, Text, TouchableOpacity, View } from "react-native"
import { X } from "lucide-react-native"
import { Radii } from "@/constants/theme"
import { useThemeColor } from "@/hooks/use-theme-color"

export type QuickAddKind = "transaction" | "subscription" | "account" | "budget"

interface QuickAddSheetProps {
  visible: boolean
  onClose: () => void
  onSelect: (kind: QuickAddKind) => void
}

const options: {
  kind: QuickAddKind
  label: string
  detail: string
}[] = [
  {
    kind: "subscription",
    label: "Bill",
    detail: "Recurring charge or trial",
  },
  {
    kind: "transaction",
    label: "Entry",
    detail: "Expense, income, or transfer",
  },
  {
    kind: "account",
    label: "Account",
    detail: "Bank, cash, or wallet",
  },
  {
    kind: "budget",
    label: "Budget",
    detail: "Monthly category cap",
  },
]

const SHEET_HIDDEN_Y = 420

export function QuickAddSheet({ visible, onClose, onSelect }: QuickAddSheetProps) {
  const { colors } = useThemeColor()
  const [mounted, setMounted] = useState(visible)
  const [backdropOpacity] = useState(() => new Animated.Value(0))
  const [sheetTranslate] = useState(() => new Animated.Value(SHEET_HIDDEN_Y))
  const exitAnim = useRef<Animated.CompositeAnimation | null>(null)

  if (visible && !mounted) {
    setMounted(true)
  }

  useEffect(() => {
    if (visible) {
      exitAnim.current?.stop()
      exitAnim.current = null
      return
    }

    if (!mounted) return

    exitAnim.current = Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 140,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(sheetTranslate, {
        toValue: SHEET_HIDDEN_Y,
        duration: 180,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ])
    exitAnim.current.start(() => {
      exitAnim.current = null
      setMounted(false)
    })
  }, [visible, mounted, backdropOpacity, sheetTranslate])

  useEffect(() => {
    if (mounted && visible) {
      backdropOpacity.setValue(0)
      sheetTranslate.setValue(SHEET_HIDDEN_Y)
      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 160,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(sheetTranslate, {
          toValue: 0,
          duration: 200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start()
    }
  }, [mounted, visible, backdropOpacity, sheetTranslate])

  if (!mounted) return null

  return (
    <Modal
      visible
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Animated.View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(10,10,15,0.72)",
            opacity: backdropOpacity,
          }}
        >
          <TouchableOpacity activeOpacity={1} onPress={onClose} style={{ flex: 1 }} />
        </Animated.View>
        <Animated.View
          style={{
            backgroundColor: colors.card,
            borderTopLeftRadius: Radii.overlay,
            borderTopRightRadius: Radii.overlay,
            borderTopWidth: 1,
            borderColor: colors.border,
            paddingHorizontal: 18,
            paddingTop: 14,
            paddingBottom: 32,
            transform: [{ translateY: sheetTranslate }],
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
              New
            </Text>
            <TouchableOpacity
              onPress={onClose}
              accessibilityLabel="Close quick add"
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

          {options.map((opt, idx) => (
            <TouchableOpacity
              key={opt.kind}
              activeOpacity={0.75}
              onPress={() => onSelect(opt.kind)}
              accessibilityLabel={`Add ${opt.label}`}
              style={{
                minHeight: 54,
                paddingVertical: 12,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                borderBottomWidth: idx === options.length - 1 ? 0 : 1,
                borderBottomColor: colors.borderLight,
              }}
            >
              <Text style={{ fontSize: 14, color: colors.text }}>
                {opt.label}
              </Text>
              <Text style={{ fontSize: 12, color: colors.subtleText }}>
                {opt.detail}
              </Text>
            </TouchableOpacity>
          ))}
        </Animated.View>
      </View>
    </Modal>
  )
}
