import React, { createContext, useContext, useState, useEffect } from "react"
import { Appearance } from "react-native"
import AsyncStorage from "@react-native-async-storage/async-storage"
import * as SystemUI from "expo-system-ui"
import { Colors, ThemeColors } from "@/constants/theme"

export type ThemeMode = "system" | "light" | "dark"

export interface ThemeContextType {
  themeMode: ThemeMode
  setThemeMode: (mode: ThemeMode) => Promise<void>
  colorScheme: "light" | "dark"
  colors: ThemeColors
  isDark: boolean
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

const THEME_STORAGE_KEY = "minisub_theme_mode"

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>("dark")

  useEffect(() => {
    Appearance.setColorScheme("dark")
    SystemUI.setBackgroundColorAsync(Colors.dark.background).catch(() => {})
  }, [])

  const setThemeMode = async (mode: ThemeMode) => {
    setThemeModeState("dark")
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, mode === "light" ? "dark" : mode)
      Appearance.setColorScheme("dark")
    } catch {
      // ignore storage errors
    }
  }

  return (
    <ThemeContext.Provider
      value={{
        themeMode,
        setThemeMode,
        colorScheme: "dark",
        colors: Colors.dark,
        isDark: true,
      }}
    >
      {children}
    </ThemeContext.Provider>
  )
}

export function useThemeColor(): ThemeContextType {
  const context = useContext(ThemeContext)
  if (context) return context

  return {
    themeMode: "dark",
    setThemeMode: async () => {},
    colorScheme: "dark",
    colors: Colors.dark,
    isDark: true,
  }
}
