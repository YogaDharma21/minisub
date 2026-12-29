import React from "react"
import { ScrollView, ActivityIndicator } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useQuery } from "convex/react"
import { useAuth } from "@clerk/expo"
import { api } from "@/convex/_generated/api"
import { CalendarGrid } from "@/components/calendar-grid"
import { useThemeColor } from "@/hooks/use-theme-color"

export default function CalendarScreen() {
  const { colors } = useThemeColor()
  const { isSignedIn } = useAuth()
  const subscriptions = useQuery(api.subscriptions.list, isSignedIn ? {} : "skip")

  return (
    <SafeAreaView
      edges={["left", "right"]}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 18,
          paddingBottom: 40,
        }}
      >
        {subscriptions ? (
          <CalendarGrid subscriptions={subscriptions} />
        ) : (
          <ActivityIndicator
            size="small"
            color={colors.mutedText}
            style={{ marginTop: 28 }}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  )
}
