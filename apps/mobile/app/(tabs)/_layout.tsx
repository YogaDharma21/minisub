import { Tabs, useRouter, useSegments } from "expo-router"
import { View, Text, TouchableOpacity } from "react-native"
import { useState } from "react"
import { Image as ExpoImage } from "expo-image"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useUser } from "@clerk/expo"
import { useThemeColor } from "@/hooks/use-theme-color"
import { useAlert } from "@/hooks/use-alert"
import { Radii } from "@/constants/theme"
import { QuickAddSheet, QuickAddKind } from "@/components/quick-add-sheet"
import { SectionHeader } from "@/components/section-header"
import { ClerkUserMenu } from "@/components/clerk-user-menu"
import {
  Home,
  Repeat,
  Wallet,
  Plus,
  BarChart3,
  Search,
} from "lucide-react-native"

const PRIMARY_TABS: {
  label: string
  icon: typeof Home
  href: string
  match: string[]
}[] = [
  {
    label: "Home",
    icon: Home,
    href: "/(tabs)",
    match: ["index"],
  },
  {
    label: "Money",
    icon: Wallet,
    href: "/(tabs)/transactions",
    match: ["transactions", "accounts"],
  },
  {
    label: "Bills",
    icon: Repeat,
    href: "/(tabs)/subscriptions",
    match: ["subscriptions", "calendar"],
  },
  {
    label: "Insights",
    icon: BarChart3,
    href: "/(tabs)/stats",
    match: ["stats", "budgets"],
  },
]

const SECTION_TABS = {
  money: {
    title: "Money",
    tabs: [
      { name: "transactions", label: "Ledger" },
      { name: "accounts", label: "Accounts" },
    ],
  },
  bills: {
    title: "Bills",
    tabs: [
      { name: "subscriptions", label: "List" },
      { name: "calendar", label: "Calendar" },
    ],
  },
  insights: {
    title: "Insights",
    tabs: [
      { name: "stats", label: "Trends" },
      { name: "budgets", label: "Budgets" },
    ],
  },
} as const

const TAB_TO_SECTION: Record<string, keyof typeof SECTION_TABS> = {
  transactions: "money",
  accounts: "money",
  subscriptions: "bills",
  calendar: "bills",
  stats: "insights",
  budgets: "insights",
}

function getInitials(value: string) {
  const parts = value.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "U"
  return parts
    .slice(0, 2)
    .map((p) => p[0] || "")
    .join("")
    .toUpperCase()
}

export default function TabLayout() {
  const router = useRouter()
  const segments = useSegments()
  const { colors } = useThemeColor()
  const {
    showSearchModal,
    showAddTransaction,
    showAddSubscription,
    showAddAccount,
    showAddBudget,
  } = useAlert()
  const { user } = useUser()
  const insets = useSafeAreaInsets()
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  const handleQuickAddSelect = (kind: QuickAddKind) => {
    setQuickAddOpen(false)
    if (kind === "transaction") {
      showAddTransaction()
    } else if (kind === "subscription") {
      showAddSubscription()
    } else if (kind === "budget") {
      showAddBudget()
    } else if (kind === "account") {
      showAddAccount()
    }
  }

  const avatarLabel =
    user?.fullName || user?.primaryEmailAddress?.emailAddress || "Profile"
  const avatarInitials = getInitials(avatarLabel)

  const activeTab =
    (segments as string[]).length >= 2 ? String((segments as string[])[1]) : "index"
  const sectionKey = TAB_TO_SECTION[activeTab]
  const section = sectionKey ? SECTION_TABS[sectionKey] : null
  const splitIndex = Math.ceil(PRIMARY_TABS.length / 2)
  const leftTabs = PRIMARY_TABS.slice(0, splitIndex)
  const rightTabs = PRIMARY_TABS.slice(splitIndex)

  const renderTab = (item: (typeof PRIMARY_TABS)[number]) => {
    const Icon = item.icon
    const isActive = item.match.includes(activeTab)
    return (
      <TouchableOpacity
        key={item.label}
        activeOpacity={0.75}
        accessibilityLabel={item.label}
        accessibilityState={{ selected: isActive }}
        onPress={() => router.push(item.href as never)}
        style={{
          flex: 1,
          minHeight: 48,
          alignItems: "center",
          justifyContent: "center",
          gap: 3,
        }}
      >
        <Icon
          size={17}
          color={isActive ? colors.text : colors.subtleText}
          strokeWidth={isActive ? 2 : 1.6}
        />
        <Text
          numberOfLines={1}
          style={{
            fontSize: 11,
            fontWeight: isActive ? "500" : "400",
            color: isActive ? colors.text : colors.subtleText,
          }}
        >
          {item.label}
        </Text>
      </TouchableOpacity>
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        style={{
          paddingTop: insets.top,
          backgroundColor: colors.background,
          borderBottomWidth: 1,
          borderBottomColor: colors.borderLight,
        }}
      >
        <View
          style={{
            height: 44,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 16,
          }}
        >
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push("/(tabs)" as never)}
            style={{ minHeight: 44, justifyContent: "center" }}
          >
            <Text
              style={{
                fontSize: 14,
                fontWeight: "500",
                color: colors.text,
                letterSpacing: -0.2,
              }}
            >
              MiniSub
            </Text>
          </TouchableOpacity>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={showSearchModal}
              accessibilityLabel="Search"
              style={{
                width: 44,
                height: 44,
                borderRadius: Radii.control,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Search size={16} color={colors.mutedText} strokeWidth={1.6} />
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setUserMenuOpen(true)}
              accessibilityLabel={avatarLabel}
              style={{
                width: 44,
                height: 44,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {user?.imageUrl ? (
                <ExpoImage
                  source={{ uri: user.imageUrl }}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: Radii.full,
                  }}
                  contentFit="cover"
                />
              ) : (
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: Radii.full,
                    backgroundColor: colors.surface,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "600",
                      color: colors.text,
                    }}
                  >
                    {avatarInitials}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <View style={{ flex: 1 }}>
        {section ? (
          <SectionHeader
            title={section.title}
            tabs={[...section.tabs]}
            activeTab={activeTab}
            onSelect={(tab) => router.push(`/(tabs)/${tab.name}` as never)}
          />
        ) : null}

        <Tabs
          screenOptions={{
            headerShown: false,
            sceneStyle: { backgroundColor: colors.background },
            tabBarStyle: { display: "none" },
          }}
        >
          <Tabs.Screen name="index" />
          <Tabs.Screen name="transactions" />
          <Tabs.Screen name="subscriptions" />
          <Tabs.Screen name="budgets" />
          <Tabs.Screen name="accounts" />
          <Tabs.Screen name="stats" />
          <Tabs.Screen name="calendar" />
          <Tabs.Screen name="settings" />
        </Tabs>
      </View>

      <View
        style={{
          backgroundColor: colors.well,
          borderTopWidth: 1,
          borderTopColor: colors.borderLight,
          paddingBottom: insets.bottom,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 4,
          }}
        >
          {leftTabs.map(renderTab)}

          <View
            style={{
              flex: 1,
              minHeight: 48,
              alignItems: "center",
              justifyContent: "center",
              paddingVertical: 6,
            }}
          >
            <TouchableOpacity
              activeOpacity={0.8}
              accessibilityLabel="Quick add"
              onPress={() => setQuickAddOpen(true)}
              style={{
                width: 48,
                height: 36,
                borderRadius: Radii.control,
                backgroundColor: colors.stone,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Plus size={18} color={colors.stoneForeground} strokeWidth={2.2} />
            </TouchableOpacity>
          </View>

          {rightTabs.map(renderTab)}
        </View>
      </View>

      <QuickAddSheet
        visible={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onSelect={handleQuickAddSelect}
      />

      <ClerkUserMenu
        visible={userMenuOpen}
        onClose={() => setUserMenuOpen(false)}
        topOffset={insets.top + 48}
      />
    </View>
  )
}
