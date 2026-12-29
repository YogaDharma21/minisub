import React from "react"
import { View, Text, StyleProp, ViewStyle, TextStyle } from "react-native"
import { useThemeColor } from "@/hooks/use-theme-color"

import { Radii } from "@/constants/theme"

export interface BadgeProps {
  children: React.ReactNode
  variant?: "default" | "secondary" | "outline" | "emerald" | "amber" | "blue" | "destructive"
  style?: StyleProp<ViewStyle>
  textStyle?: StyleProp<TextStyle>
}

export function Badge({
  children,
  variant = "default",
  style,
  textStyle,
}: BadgeProps) {
  const { colors } = useThemeColor()

  const getBadgeStyle = (): { container: ViewStyle; text: TextStyle } => {
    switch (variant) {
      case "emerald":
        return {
          container: { backgroundColor: colors.emeraldBackground },
          text: { color: colors.emerald, fontWeight: "500" },
        }
      case "amber":
        return {
          container: { backgroundColor: colors.amberBackground },
          text: { color: colors.amber, fontWeight: "500" },
        }
      case "blue":
        return {
          container: { backgroundColor: colors.blueBackground },
          text: { color: colors.signal, fontWeight: "500" },
        }
      case "destructive":
        return {
          container: { backgroundColor: colors.destructiveBackground },
          text: { color: colors.destructive, fontWeight: "500" },
        }
      case "secondary":
        return {
          container: { backgroundColor: colors.surface },
          text: { color: colors.mutedText, fontWeight: "500" },
        }
      case "outline":
        return {
          container: { backgroundColor: colors.well },
          text: { color: colors.mutedText, fontWeight: "500" },
        }
      default:
        return {
          container: { backgroundColor: colors.pigment },
          text: { color: colors.pigmentForeground, fontWeight: "500" },
        }
    }
  }

  const s = getBadgeStyle()

  return (
    <View
      style={[
        {
          paddingHorizontal: 8,
          paddingVertical: 3,
          borderRadius: Radii.control,
          alignSelf: "flex-start",
          alignItems: "center",
          justifyContent: "center",
        },
        s.container,
        style,
      ]}
    >
      {typeof children === "string" ? (
        <Text
          style={[
            {
              fontSize: 11,
              fontWeight: "500",
              letterSpacing: 0,
            },
            s.text,
            textStyle,
          ]}
        >
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  )
}
