import React from "react"
import { View, Text, TouchableOpacity, Modal } from "react-native"
import { Image as ExpoImage } from "expo-image"
import { useRouter } from "expo-router"
import { useUser, useAuth } from "@clerk/expo"
import { Settings, LogOut, User } from "lucide-react-native"
import { Radii } from "@/constants/theme"
import { useThemeColor } from "@/hooks/use-theme-color"
import { useAlert } from "@/hooks/use-alert"
import { isClerkDevMode } from "@/lib/clerk-portal"

interface ClerkUserMenuProps {
  visible: boolean
  onClose: () => void
  topOffset: number
}

export function ClerkUserMenu({ visible, onClose, topOffset }: ClerkUserMenuProps) {
  const router = useRouter()
  const { colors } = useThemeColor()
  const { user } = useUser()
  const { signOut } = useAuth()
  const { showAlert } = useAlert()

  const displayName =
    user?.fullName || user?.primaryEmailAddress?.emailAddress || "User"
  const email = user?.primaryEmailAddress?.emailAddress || ""
  const initial = (displayName || "U").charAt(0).toUpperCase()

  const handleManageAccount = () => {
    onClose()
    router.push("/modal/profile" as never)
  }

  const handleSettings = () => {
    onClose()
    router.push("/(tabs)/settings" as never)
  }

  const handleSignOut = () => {
    onClose()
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
            await signOut()
          },
        },
      ],
    })
  }

  const rowStyle = {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 12,
    minHeight: 46,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        activeOpacity={1}
        onPress={onClose}
        style={{ flex: 1, backgroundColor: "rgba(10,10,15,0.6)" }}
      >
        <View
          style={{
            position: "absolute",
            top: topOffset,
            right: 12,
            width: 280,
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: Radii.overlay,
            overflow: "hidden",
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 12 },
            shadowOpacity: 0.55,
            shadowRadius: 20,
            elevation: 16,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              padding: 16,
            }}
          >
            {user?.imageUrl ? (
              <ExpoImage
                source={{ uri: user.imageUrl }}
                style={{ width: 38, height: 38, borderRadius: Radii.full }}
                contentFit="cover"
              />
            ) : (
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: Radii.full,
                  backgroundColor: colors.pigment,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: "600",
                    color: colors.pigmentForeground,
                  }}
                >
                  {initial}
                </Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text
                numberOfLines={1}
                style={{ fontSize: 14, fontWeight: "500", color: colors.text }}
              >
                {displayName}
              </Text>
              <Text
                numberOfLines={1}
                style={{ fontSize: 11, color: colors.mutedText, marginTop: 2 }}
              >
                {email}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={handleManageAccount}
            style={rowStyle}
          >
            <User size={16} color={colors.mutedText} strokeWidth={1.6} />
            <Text style={{ fontSize: 13, fontWeight: "400", color: colors.text }}>
              Profile
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={handleSettings}
            style={rowStyle}
          >
            <Settings size={16} color={colors.mutedText} strokeWidth={1.6} />
            <Text style={{ fontSize: 13, fontWeight: "400", color: colors.text }}>
              Settings
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={handleSignOut}
            style={rowStyle}
          >
            <LogOut size={16} color={colors.negative} strokeWidth={1.6} />
            <Text style={{ fontSize: 13, fontWeight: "400", color: colors.negative }}>
              Sign out
            </Text>
          </TouchableOpacity>

          {isClerkDevMode() ? (
            <View
              style={{
                alignItems: "center",
                paddingVertical: 10,
                borderTopWidth: 1,
                borderTopColor: colors.borderLight,
              }}
            >
              <Text style={{ fontSize: 11, color: colors.amber }}>
                Development mode
              </Text>
            </View>
          ) : null}
        </View>
      </TouchableOpacity>
    </Modal>
  )
}
