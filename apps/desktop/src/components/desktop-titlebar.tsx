import { useEffect, useState } from "react"
import { Minus, Square, Copy, X, Sun, Moon, Command } from "lucide-react"
import { useTheme } from "@/components/theme-provider"

interface DesktopTitlebarProps {
  activeSubCount?: number
  totalSubCount?: number
  currentView?: string
  onOpenCommandPalette?: () => void
  onAddSubscription?: () => void
  isLanding?: boolean
}

const noDragStyle = {
  WebkitAppRegion: "no-drag",
} as React.CSSProperties

const dragStyle = {
  WebkitAppRegion: "drag",
} as React.CSSProperties

export function DesktopTitlebar({
  activeSubCount = 0,
  totalSubCount = 0,
  currentView = "dashboard",
  onOpenCommandPalette,
  isLanding = false,
}: DesktopTitlebarProps) {
  const [isMaximized, setIsMaximized] = useState(false)
  const { setTheme, resolvedTheme } = useTheme()
  const isMac =
    (typeof window !== "undefined" && window.electronAPI?.platform === "darwin") ||
    (typeof navigator !== "undefined" &&
      navigator.userAgent.toLowerCase().includes("mac") &&
      !navigator.userAgent.toLowerCase().includes("win"))

  useEffect(() => {
    if (!window.electronAPI) return

    window.electronAPI.isMaximized().then(setIsMaximized).catch(() => {})
    const unsubscribe = window.electronAPI.onMaximizeChange?.((maximized) => {
      setIsMaximized(maximized)
    })

    return () => {
      unsubscribe?.()
    }
  }, [])

  const handleMinimize = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    window.electronAPI?.minimize()
  }

  const handleMaximize = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (window.electronAPI?.maximize) {
      const max = await window.electronAPI.maximize()
      setIsMaximized(max)
    }
  }

  const handleClose = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    window.electronAPI?.close()
  }

  const viewNameMap: Record<string, string> = {
    dashboard: "Home",
    transactions: "Money",
    accounts: "Money",
    subscriptions: "Subscriptions",
    calendar: "Subscriptions",
    stats: "Insights",
    budgets: "Insights",
    settings: "Settings",
    detail: "Subscriptions",
  }

  const sectionName = viewNameMap[currentView] || "Home"
  const countRatio = `${activeSubCount}/${totalSubCount}`

  if (isLanding) {
    return (
      <header
        className={`sticky top-0 z-50 flex h-11 w-full select-none items-center justify-between border-b border-border bg-background ${
          isMac ? "pl-20 pr-3" : "px-3"
        }`}
      >
        {/* Left: App Brand */}
        <div className="flex items-center gap-2 app-no-drag" style={noDragStyle}>
          <img
            src="/app-icon.png"
            alt="MiniSub"
            className="size-5 rounded-lg object-contain shadow-none"
          />
          <span className="text-[12px] font-medium tracking-[-0.01em] text-foreground">MiniSub</span>
        </div>

        {/* Center: Draggable Spacer Only */}
        <div
          className="flex-1 h-full min-w-4 cursor-default app-drag-region"
          style={dragStyle}
          onDoubleClick={handleMaximize}
        />

        {/* Right: Window Controls */}
        <div className="flex items-center gap-1.5 app-no-drag" style={noDragStyle}>
          {!isMac && (
            <div className="flex items-center ml-1 gap-0.5" style={noDragStyle}>
              <button
                type="button"
                onClick={handleMinimize}
                style={noDragStyle}
                className="flex h-7 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                title="Minimize"
              >
                <Minus className="h-3.5 w-3.5 pointer-events-none" />
              </button>
              <button
                type="button"
                onClick={handleMaximize}
                style={noDragStyle}
                className="flex h-7 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                title={isMaximized ? "Restore" : "Maximize"}
              >
                {isMaximized ? (
                  <Copy className="h-3 w-3 rotate-180 pointer-events-none" />
                ) : (
                  <Square className="h-3 w-3 pointer-events-none" />
                )}
              </button>
              <button
                type="button"
                onClick={handleClose}
                style={noDragStyle}
                className="flex h-7 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive hover:text-destructive-foreground transition-colors cursor-pointer"
                title="Close"
              >
                <X className="h-3.5 w-3.5 pointer-events-none" />
              </button>
            </div>
          )}
        </div>
      </header>
    )
  }

  return (
    <header
      className={`sticky top-0 z-50 flex h-11 w-full select-none items-center justify-between border-b border-border bg-background/90 backdrop-blur-md ${
        isMac ? "pl-20 pr-3" : "px-3"
      }`}
    >
      {/* Left: App Brand & Breadcrumb */}
      <div className="flex items-center gap-2 app-no-drag" style={noDragStyle}>
        <img
          src="/app-icon.png"
          alt="MiniSub"
          className="size-5 rounded-lg object-contain shadow-none"
        />
        <span className="text-[12px] font-medium tracking-[-0.01em] text-foreground">MiniSub</span>
        {sectionName && (
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
            <span className="text-border">/</span>
            <span className="text-foreground/90">{sectionName}</span>
            {totalSubCount > 0 && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-foreground border border-border">
                {countRatio}
              </span>
            )}
          </span>
        )}
      </div>

      {/* Center: Draggable Window Spacer Only */}
      <div
        className="flex-1 h-full min-w-4 cursor-default app-drag-region"
        style={dragStyle}
        onDoubleClick={handleMaximize}
      />

      {/* Right: Actions & Window Controls */}
      <div className="flex items-center gap-1.5 app-no-drag" style={noDragStyle}>
        {onOpenCommandPalette && (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            style={noDragStyle}
            className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            title="Command Palette (Ctrl+K)"
          >
            <Command className="h-3.5 w-3.5 pointer-events-none" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          style={noDragStyle}
          className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
          title="Toggle Theme (D)"
        >
          {resolvedTheme === "dark" ? (
            <Sun className="h-3.5 w-3.5 pointer-events-none" />
          ) : (
            <Moon className="h-3.5 w-3.5 pointer-events-none" />
          )}
        </button>

        {!isMac && (
          <div className="flex items-center ml-1 gap-0.5" style={noDragStyle}>
            <button
              type="button"
              onClick={handleMinimize}
              style={noDragStyle}
              className="flex h-7 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
              title="Minimize"
            >
              <Minus className="h-3.5 w-3.5 pointer-events-none" />
            </button>
            <button
              type="button"
              onClick={handleMaximize}
              style={noDragStyle}
              className="flex h-7 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
              title={isMaximized ? "Restore" : "Maximize"}
            >
              {isMaximized ? (
                <Copy className="h-3 w-3 rotate-180 pointer-events-none" />
              ) : (
                <Square className="h-3 w-3 pointer-events-none" />
              )}
            </button>
            <button
              type="button"
              onClick={handleClose}
              style={noDragStyle}
              className="flex h-7 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive hover:text-destructive-foreground transition-colors cursor-pointer"
              title="Close"
            >
              <X className="h-3.5 w-3.5 pointer-events-none" />
            </button>
          </div>
        )}
      </div>
    </header>
  )
}
