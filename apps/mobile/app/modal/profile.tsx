import React, { useState } from "react"
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useRouter } from "expo-router"
import { useUser, useAuth } from "@clerk/expo"
import { Image } from "expo-image"
import { format } from "date-fns"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Radii } from "@/constants/theme"
import { useThemeColor } from "@/hooks/use-theme-color"
import { useAlert } from "@/hooks/use-alert"

export default function ProfileModal() {
  const router = useRouter()
  const { colors } = useThemeColor()
  const { user, isLoaded } = useUser()
  const { signOut } = useAuth()
  const { showAlert, showToast } = useAlert()

  const [firstName, setFirstName] = useState(user?.firstName || "")
  const [lastName, setLastName] = useState(user?.lastName || "")
  const [savingName, setSavingName] = useState(false)
  const [syncedUserId, setSyncedUserId] = useState<string | null>(null)

  if (user && user.id !== syncedUserId) {
    setSyncedUserId(user.id)
    setFirstName(user.firstName || "")
    setLastName(user.lastName || "")
  }

  const handleSaveName = async () => {
    if (!user) return
    setSavingName(true)
    try {
      await user.update({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      })
      showToast("Profile updated", "success")
    } catch {
      showAlert({
        title: "Update failed",
        message: "Could not update profile name.",
        icon: "error",
      })
    } finally {
      setSavingName(false)
    }
  }

  const handleSignOut = () => {
    showAlert({
      title: "Sign out",
      message: "Sign out of this device?",
      icon: "info",
      buttons: [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign out",
          style: "destructive",
          onPress: async () => {
            router.back()
            await signOut()
          },
        },
      ],
    })
  }

  if (!isLoaded || !user) {
    return (
      <SafeAreaView
        edges={["top", "bottom", "left", "right"]}
        style={{
          flex: 1,
          backgroundColor: colors.background,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ActivityIndicator size="small" color={colors.mutedText} />
      </SafeAreaView>
    )
  }

  const displayName =
    user.fullName || `${user.firstName || ""} ${user.lastName || ""}`.trim() || "User"
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] || "")
    .join("")
    .toUpperCase()

  return (
    <SafeAreaView
      edges={["top", "bottom", "left", "right"]}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <View
        style={{
          height: 52,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 16,
          borderBottomWidth: 1,
          borderBottomColor: colors.borderLight,
        }}
      >
        <Text style={{ fontSize: 18, fontWeight: "500", color: colors.text }}>
          Profile
        </Text>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => router.back()}
          style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 4 }}
        >
          <Text style={{ fontSize: 13, color: colors.mutedText }}>Done</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingVertical: 20,
          gap: 24,
          paddingBottom: 48,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          {user.imageUrl ? (
            <Image
              source={{ uri: user.imageUrl }}
              style={{ width: 44, height: 44, borderRadius: Radii.full }}
            />
          ) : (
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: Radii.full,
                backgroundColor: colors.pigment,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: "600",
                  color: colors.pigmentForeground,
                }}
              >
                {initials}
              </Text>
            </View>
          )}
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 15, fontWeight: "500", color: colors.text }}>
              {displayName}
            </Text>
            <Text style={{ fontSize: 12, color: colors.mutedText }}>
              {user.primaryEmailAddress?.emailAddress}
            </Text>
          </View>
        </View>

        <View style={{ gap: 12 }}>
          <Input
            label="First name"
            value={firstName}
            onChangeText={setFirstName}
            placeholder="First name"
          />
          <Input
            label="Last name"
            value={lastName}
            onChangeText={setLastName}
            placeholder="Last name"
          />
        </View>

        <View>
          <View
            style={{
              minHeight: 48,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottomWidth: 1,
              borderBottomColor: colors.borderLight,
            }}
          >
            <Text style={{ fontSize: 13, color: colors.mutedText }}>Created</Text>
            <Text
              style={{
                fontSize: 13,
                color: colors.text,
                fontVariant: ["tabular-nums"],
              }}
            >
              {user.createdAt ? format(new Date(user.createdAt), "yyyy-MM-dd") : "Unknown"}
            </Text>
          </View>
          <View
            style={{
              minHeight: 48,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottomWidth: 1,
              borderBottomColor: colors.borderLight,
            }}
          >
            <Text style={{ fontSize: 13, color: colors.mutedText }}>Last signed in</Text>
            <Text
              style={{
                fontSize: 13,
                color: colors.text,
                fontVariant: ["tabular-nums"],
              }}
            >
              {user.lastSignInAt
                ? format(new Date(user.lastSignInAt), "yyyy-MM-dd")
                : "Now"}
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 20 }}>
          <Button
            onPress={handleSaveName}
            loading={savingName}
            disabled={savingName}
          >
            Save
          </Button>
          <TouchableOpacity
            onPress={handleSignOut}
            style={{ minHeight: 44, justifyContent: "center" }}
          >
            <Text style={{ fontSize: 13, color: colors.negative }}>Sign out</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}
