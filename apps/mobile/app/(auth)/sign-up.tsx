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
import { useSignUp } from "@clerk/expo/legacy"
import { GoogleOAuthButton } from "@/components/google-oauth-button"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Radii, Type } from "@/constants/theme"
import { useThemeColor } from "@/hooks/use-theme-color"

export default function SignUpScreen() {
  const router = useRouter()
  const { colors } = useThemeColor()
  const { isLoaded, signUp, setActive } = useSignUp()

  const [emailAddress, setEmailAddress] = useState("")
  const [password, setPassword] = useState("")
  const [pendingVerification, setPendingVerification] = useState(false)
  const [code, setCode] = useState("")
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState("")

  const onSignUpPress = async () => {
    if (!isLoaded) return

    if (!emailAddress.trim() || !password.trim()) {
      setErrorMsg("Enter email and password.")
      return
    }

    setLoading(true)
    setErrorMsg("")

    try {
      await signUp.create({
        emailAddress: emailAddress.trim(),
        password: password,
      })

      await signUp.prepareEmailAddressVerification({ strategy: "email_code" })
      setPendingVerification(true)
    } catch (err: unknown) {
      const error = err as { errors?: { message?: string; longMessage?: string }[] }
      const msg =
        error.errors?.[0]?.longMessage ||
        error.errors?.[0]?.message ||
        "Account creation failed."
      setErrorMsg(msg)
    } finally {
      setLoading(false)
    }
  }

  const onPressVerify = async () => {
    if (!isLoaded) return

    if (!code.trim()) {
      setErrorMsg("Enter the verification code sent to your email.")
      return
    }

    setLoading(true)
    setErrorMsg("")

    try {
      const completeSignUp = await signUp.attemptEmailAddressVerification({
        code: code.trim(),
      })

      if (completeSignUp.status === "complete") {
        await setActive({ session: completeSignUp.createdSessionId })
        router.replace("/(tabs)" as never)
      } else {
        setErrorMsg("Verification incomplete.")
      }
    } catch (err: unknown) {
      const error = err as { errors?: { message?: string; longMessage?: string }[] }
      const msg =
        error.errors?.[0]?.longMessage ||
        error.errors?.[0]?.message ||
        "Invalid verification code."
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
              {pendingVerification ? "Verify email" : "Create account"}
            </Text>
            {pendingVerification ? (
              <Text style={{ fontSize: 12, color: colors.mutedText }}>
                Enter the six digit code sent to {emailAddress}
              </Text>
            ) : null}
          </View>

          {!pendingVerification ? (
            <>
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
                  onPress={onSignUpPress}
                  loading={loading}
                  style={{ marginTop: 4 }}
                >
                  Create account
                </Button>
              </View>
            </>
          ) : (
            <View style={{ gap: 14 }}>
              <Input
                label="Six digit code"
                placeholder="123456"
                value={code}
                onChangeText={setCode}
                keyboardType="number-pad"
                maxLength={6}
                style={Type.numeral}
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
                onPress={onPressVerify}
                loading={loading}
                style={{ marginTop: 4 }}
              >
                Verify and enter
              </Button>
            </View>
          )}

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push("/(auth)/sign-in" as never)}
            style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}
          >
            <Text style={{ fontSize: 13, color: colors.mutedText }}>
              Already have an account
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
