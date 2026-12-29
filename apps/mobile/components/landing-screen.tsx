import React from "react"
import { View, Text, TouchableOpacity } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useRouter } from "expo-router"
import { GoogleOAuthButton } from "@/components/google-oauth-button"
import { useThemeColor } from "@/hooks/use-theme-color"

export function LandingScreen() {
  const router = useRouter()
  const { colors } = useThemeColor()

  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: colors.background,
        justifyContent: "center",
        alignItems: "center",
        paddingHorizontal: 24,
      }}
    >
      <View style={{ width: "100%", maxWidth: 320, alignItems: "center", gap: 28 }}>
        <Text
          style={{
            fontSize: 28,
            fontWeight: "500",
            letterSpacing: -0.8,
            color: colors.text,
          }}
        >
          MiniSub
        </Text>

        <View style={{ width: "100%", gap: 14 }}>
          <GoogleOAuthButton
            title="Continue with Google"
            onSuccess={() => router.replace("/(tabs)" as never)}
          />

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push("/(auth)/sign-in" as never)}
            style={{
              minHeight: 44,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: 13, color: colors.mutedText }}>
              Sign in with email
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  )
}
