import React from "react"
import { View, Text, ScrollView, TouchableOpacity } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useRouter } from "expo-router"
import { ChevronLeft } from "lucide-react-native"
import { Radii } from "@/constants/theme"
import { useThemeColor } from "@/hooks/use-theme-color"
import { Skeleton } from "@/components/ui/skeleton"

export function SubscriptionDetailSkeleton() {
  const router = useRouter()
  const { colors } = useThemeColor()

  return (
    <SafeAreaView
      edges={["top", "bottom", "left", "right"]}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <View
        style={{
          height: 44,
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 16,
        }}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={{
            minHeight: 44,
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
          }}
        >
          <ChevronLeft size={16} color={colors.mutedText} />
          <Text style={{ fontSize: 13, color: colors.mutedText }}>Bills</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 40,
          gap: 28,
        }}
      >
        <View style={{ gap: 10 }}>
          <Skeleton width="45%" height={20} borderRadius={Radii.control} />
          <Skeleton width="60%" height={34} borderRadius={Radii.control} />
          <Skeleton width="55%" height={14} borderRadius={Radii.cell} />
        </View>

        <Skeleton width="100%" height={60} borderRadius={Radii.card} />

        <View>
          {[0, 1, 2, 3].map((idx) => (
            <View
              key={idx}
              style={{
                minHeight: 48,
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                borderBottomWidth: 1,
                borderBottomColor: colors.borderLight,
              }}
            >
              <Skeleton width={80} height={13} borderRadius={Radii.cell} />
              <Skeleton width={120} height={13} borderRadius={Radii.cell} />
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}
