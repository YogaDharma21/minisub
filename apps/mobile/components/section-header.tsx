import React from "react"
import { View, Text, TouchableOpacity } from "react-native"
import { useThemeColor } from "@/hooks/use-theme-color"
import { PageTitle } from "@/components/ui/surface"

export interface SectionTab {
  name: string
  label: string
}

interface SectionHeaderProps {
  title: string
  tabs: SectionTab[]
  activeTab: string
  onSelect: (tab: SectionTab) => void
}

export function SectionHeader({
  title,
  tabs,
  activeTab,
  onSelect,
}: SectionHeaderProps) {
  const { colors } = useThemeColor()

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "baseline",
        flexWrap: "wrap",
        gap: 20,
        paddingHorizontal: 16,
        paddingTop: 18,
        paddingBottom: 6,
      }}
    >
      <PageTitle>{title}</PageTitle>

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 16,
        }}
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.name
          return (
            <TouchableOpacity
              key={tab.name}
              activeOpacity={0.75}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              onPress={() => onSelect(tab)}
              style={{
                minHeight: 36,
                justifyContent: "center",
                borderBottomWidth: 1,
                borderBottomColor: isActive ? colors.text : "transparent",
                paddingBottom: 2,
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: isActive ? "500" : "400",
                  color: isActive ? colors.text : colors.subtleText,
                }}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>
    </View>
  )
}
