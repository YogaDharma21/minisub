import React from "react"
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
  StyleProp,
} from "react-native"
import { useThemeColor } from "@/hooks/use-theme-color"

import { Radii } from "@/constants/theme"

export interface ButtonProps {
  children: React.ReactNode
  onPress?: () => void
  variant?: "primary" | "secondary" | "outline" | "ghost" | "destructive"
  size?: "sm" | "md" | "lg"
  disabled?: boolean
  loading?: boolean
  style?: StyleProp<ViewStyle>
  textStyle?: StyleProp<TextStyle>
  icon?: React.ReactNode
}

export function Button({
  children,
  onPress,
  variant = "primary",
  size = "md",
  disabled = false,
  loading = false,
  style,
  textStyle,
  icon,
}: ButtonProps) {
  const { colors } = useThemeColor()

  const getContainerStyle = (): ViewStyle => {
    const sizeStyle: ViewStyle =
      size === "sm"
        ? { paddingHorizontal: 12, paddingVertical: 8, minHeight: 36 }
        : size === "lg"
          ? { paddingHorizontal: 20, paddingVertical: 12, minHeight: 44 }
          : { paddingHorizontal: 14, paddingVertical: 10, minHeight: 44 }

    const variantStyle: ViewStyle =
      variant === "primary"
        ? { backgroundColor: colors.stone }
        : variant === "secondary"
          ? { backgroundColor: colors.surface }
          : variant === "outline"
            ? {
                backgroundColor: "transparent",
                borderWidth: 1,
                borderColor: colors.border,
              }
            : variant === "destructive"
              ? { backgroundColor: colors.destructiveBackground }
              : { backgroundColor: "transparent" }

    return {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      borderRadius: Radii.control,
      gap: 8,
      ...sizeStyle,
      ...variantStyle,
      ...(disabled || loading ? { opacity: 0.45 } : {}),
    }
  }

  const getTextStyle = (): TextStyle => {
    const fontSize = size === "sm" ? 12 : size === "lg" ? 13 : 12
    const color =
      variant === "primary"
        ? colors.stoneForeground
        : variant === "secondary" || variant === "outline" || variant === "ghost"
          ? colors.text
          : colors.destructive

    return { fontWeight: variant === "primary" ? "600" : "500", letterSpacing: 0, fontSize, color }
  }

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={onPress}
      disabled={disabled || loading}
      style={[getContainerStyle(), style]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={
            variant === "primary" ? colors.stoneForeground : colors.text
          }
        />
      ) : (
        <>
          {icon}
          {typeof children === "string" ? (
            <Text style={[getTextStyle(), textStyle]}>{children}</Text>
          ) : (
            children
          )}
        </>
      )}
    </TouchableOpacity>
  )
}
