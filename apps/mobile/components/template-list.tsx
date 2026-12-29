import React, { useState, useMemo } from "react"
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  FlatList,
} from "react-native"
import { X } from "lucide-react-native"
import { DEFAULT_TEMPLATES, SubscriptionTemplate } from "@/constants/default-templates"
import { categories } from "@/constants/categories"
import { Radii } from "@/constants/theme"
import { useThemeColor } from "@/hooks/use-theme-color"

interface TemplateListProps {
  onSelect: (template: SubscriptionTemplate) => void
  onCustomCreate: () => void
}

export function TemplateList({ onSelect, onCustomCreate }: TemplateListProps) {
  const { colors } = useThemeColor()
  const [search, setSearch] = useState("")
  const [activeCategory, setActiveCategory] = useState("all")

  const q = search.trim().toLowerCase()

  const filteredTemplates = useMemo(() => {
    return DEFAULT_TEMPLATES.filter((t) => {
      const matchesCat = activeCategory === "all" || t.category === activeCategory
      const matchesSearch = !q || t.name.toLowerCase().includes(q)
      return matchesCat && matchesSearch
    })
  }, [q, activeCategory])

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 18, paddingTop: 14, paddingBottom: 8 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: colors.well,
            borderRadius: Radii.control,
            paddingHorizontal: 12,
            height: 44,
            gap: 8,
          }}
        >
          <TextInput
            placeholder="Search templates"
            placeholderTextColor={colors.subtleText}
            value={search}
            onChangeText={setSearch}
            style={{ flex: 1, color: colors.text, fontSize: 13, paddingVertical: 0 }}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch("")} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <X size={15} color={colors.mutedText} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <View style={{ height: 42, justifyContent: "center", flexGrow: 0 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 18, gap: 14, alignItems: "center" }}
        >
          {categories.map((cat) => {
            const isSelected = activeCategory === cat.value
            return (
              <TouchableOpacity
                key={cat.value}
                onPress={() => setActiveCategory(cat.value)}
                activeOpacity={0.75}
                style={{
                  minHeight: 32,
                  justifyContent: "center",
                  borderBottomWidth: 1,
                  borderBottomColor: isSelected ? colors.text : "transparent",
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: isSelected ? "500" : "400",
                    color: isSelected ? colors.text : colors.subtleText,
                  }}
                >
                  {cat.label}
                </Text>
              </TouchableOpacity>
            )
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filteredTemplates}
        keyExtractor={(item) => item.name}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 24 }}
        ListHeaderComponent={
          <TouchableOpacity
            onPress={onCustomCreate}
            activeOpacity={0.75}
            style={{
              minHeight: 50,
              paddingVertical: 12,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottomWidth: 1,
              borderBottomColor: colors.borderLight,
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: "500", color: colors.text }}>
              Custom bill
            </Text>
            <Text style={{ fontSize: 12, color: colors.signal }}>Create</Text>
          </TouchableOpacity>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => onSelect(item)}
            activeOpacity={0.75}
            style={{
              minHeight: 50,
              paddingVertical: 12,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              borderBottomWidth: 1,
              borderBottomColor: colors.borderLight,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, color: colors.text }}>
                {item.name}
              </Text>
              <Text style={{ fontSize: 12, color: colors.subtleText, textTransform: "capitalize" }}>
                {item.category}
              </Text>
            </View>
            <Text style={{ fontSize: 12, color: colors.mutedText, fontVariant: ["tabular-nums"] }}>
              ${item.defaultPrice}
            </Text>
          </TouchableOpacity>
        )}
      />
    </View>
  )
}
