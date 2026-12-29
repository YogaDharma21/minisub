import { useEffect, useState } from "react"
import { Menu, Minus, Search, Square, Copy, X } from "lucide-react"

interface DesktopTitlebarProps {
  activeSubCount?: number
  totalSubCount?: number
  currentView?: string
  onOpenCommandPalette?: () => void
  onAddSubscription?: () => void
  onToggleSidebar?: () => void
  isLanding?: boolean
}

const noDragStyle = {
  WebkitAppRegion: "no-drag",
} as React.CSSProperties

const dragStyle = {
  WebkitAppRegion: "drag",
} as React.CSSProperties

export function DesktopTitlebar({
  onOpenCommandPalette,
  onToggleSidebar,
  isLanding = false,
}: DesktopTitlebarProps) {
  const [isMaximized, setIsMaximized] = useState(false)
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

  return (
    <header
      className={`sticky top-0 z-50 flex h-10 w-full shrink-0 select-none items-center justify-between border-b border-[var(--border)] bg-[var(--bg-well)] ${
        isMac ? "pl-20 pr-2.5" : "pl-3.5 pr-2.5"
      }`}
    >
      <div className="flex items-center gap-2 app-no-drag" style={noDragStyle}>
        {!isLanding && onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            style={noDragStyle}
            aria-label="Toggle sidebar"
            className="flex size-7 items-center justify-center rounded-[6px] text-[var(--fg-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--fg)] cursor-pointer"
          >
            <Menu className="size-3.5 pointer-events-none" strokeWidth={1.5} />
          </button>
        )}
        <span className="text-[12px] font-medium tracking-[-0.01em] text-[var(--fg)]">
          MiniSub
        </span>
      </div>

      <div
        className="flex-1 h-full min-w-4 cursor-default app-drag-region"
        style={dragStyle}
        onDoubleClick={handleMaximize}
      />

      <div className="flex items-center gap-1 app-no-drag" style={noDragStyle}>
        {!isLanding && onOpenCommandPalette && (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            style={noDragStyle}
            aria-label="Search"
            className="flex size-7 items-center justify-center rounded-[6px] text-[var(--fg-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--fg)] cursor-pointer"
          >
            <Search className="size-3.5 pointer-events-none" strokeWidth={1.5} />
          </button>
        )}

        {!isMac && (
          <div className="flex items-center gap-0.5 ml-1" style={noDragStyle}>
            <button
              type="button"
              onClick={handleMinimize}
              style={noDragStyle}
              aria-label="Minimize"
              className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--fg-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--fg)] cursor-pointer"
            >
              <Minus className="size-3.5 pointer-events-none" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={handleMaximize}
              style={noDragStyle}
              aria-label={isMaximized ? "Restore" : "Maximize"}
              className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--fg-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--fg)] cursor-pointer"
            >
              {isMaximized ? (
                <Copy className="size-3 rotate-180 pointer-events-none" strokeWidth={1.5} />
              ) : (
                <Square className="size-2.5 pointer-events-none" strokeWidth={1.5} />
              )}
            </button>
            <button
              type="button"
              onClick={handleClose}
              style={noDragStyle}
              aria-label="Close"
              className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--fg-muted)] transition-colors hover:bg-[var(--err)] hover:text-[var(--signal-fg)] cursor-pointer"
            >
              <X className="size-3.5 pointer-events-none" strokeWidth={1.5} />
            </button>
          </div>
        )}
      </div>
    </header>
  )
}
