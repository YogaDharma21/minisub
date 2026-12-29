import React, { useState } from "react"
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useRouter } from "expo-router"
import { useSignIn } from "@clerk/expo/legacy"
import { GoogleOAuthButton } from "@/components/google-oauth-button"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Radii } from "@/constants/theme"
import { useThemeColor } from "@/hooks/use-theme-color"

export default function SignInScreen() {
  const router = useRouter()
  const { colors } = useThemeColor()
  const { signIn, setActive, isLoaded } = useSignIn()

  const [emailAddress, setEmailAddress] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState("")

  const handleSignIn = async () => {
    if (!isLoaded) return

    if (!emailAddress.trim() || !password.trim()) {
      setErrorMsg("Enter email and password.")
      return
    }

    setLoading(true)
    setErrorMsg("")

    try {
      const result = await signIn.create({
        identifier: emailAddress.trim(),
        password: password,
      })

      if (result.status === "complete") {
        await setActive({ session: result.createdSessionId })
        router.replace("/(tabs)" as never)
      } else {
        setErrorMsg("Additional verification required.")
      }
    } catch (err: unknown) {
      const error = err as { errors?: { message?: string; longMessage?: string }[] }
      const msg =
        error.errors?.[0]?.longMessage ||
        error.errors?.[0]?.message ||
        "Sign in failed. Check email and password."
      setErrorMsg(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            paddingHorizontal: 20,
            paddingVertical: 32,
            gap: 24,
          }}
        >
          <View style={{ gap: 6 }}>
            <Text style={{ fontSize: 12, color: colors.mutedText }}>
              MiniSub
            </Text>
            <Text
              style={{
                fontSize: 22,
                fontWeight: "500",
                letterSpacing: -0.4,
                color: colors.text,
              }}
            >
              Sign in
            </Text>
          </View>

          <GoogleOAuthButton
            title="Continue with Google"
            onSuccess={() => router.replace("/(tabs)" as never)}
          />

          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: colors.borderLight,
            }}
          />

          <View style={{ gap: 14 }}>
            <Input
              label="Email"
              placeholder="name@example.com"
              value={emailAddress}
              onChangeText={setEmailAddress}
              autoCapitalize="none"
              keyboardType="email-address"
            />

            <Input
              label="Password"
              placeholder="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />

            {errorMsg ? (
              <View
                style={{
                  backgroundColor: colors.destructiveBackground,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderRadius: Radii.control,
                }}
              >
                <Text style={{ fontSize: 12, color: colors.destructive }}>
                  {errorMsg}
                </Text>
              </View>
            ) : null}

            <Button
              size="lg"
              variant="secondary"
              onPress={handleSignIn}
              loading={loading}
              style={{ marginTop: 4 }}
            >
              Sign in
            </Button>
          </View>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push("/(auth)/sign-up" as never)}
            style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}
          >
            <Text style={{ fontSize: 13, color: colors.mutedText }}>
              Need an account
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
