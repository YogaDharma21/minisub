"use client"

import { useState, useMemo, useDeferredValue, useRef } from "react"
import { Search, X, Check, Globe, Upload } from "lucide-react"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { DynamicIcon } from "@/components/dynamic-icon"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const SEARCH_ALIASES: Record<string, string[]> = {
  chat: ["MessageSquare", "MessageCircle", "MessagesSquare", "Send", "Bot", "Phone", "Mail", "Speech", "Share2", "Users", "Sparkles", "Headphones", "Inbox", "AtSign", "PhoneCall"],
  talk: ["MessageSquare", "MessageCircle", "MessagesSquare", "Speech", "Phone", "Mic", "PhoneCall"],
  message: ["MessageSquare", "MessageCircle", "MessagesSquare", "Mail", "Send", "Inbox", "AtSign"],
  social: ["Users", "UserCheck", "UserPlus", "Share2", "Globe", "MessageCircle", "Heart", "ThumbsUp"],
  video: ["Film", "Tv", "Video", "Clapperboard", "Play", "Monitor", "Camera", "Youtube", "Tv2", "Presentation"],
  stream: ["Tv", "Film", "Video", "Radio", "Wifi", "Play", "Monitor", "Youtube"],
  music: ["Music", "Headphones", "Radio", "Mic", "Podcast", "Volume2", "Music2", "Disc", "Guitar"],
  audio: ["Headphones", "Radio", "Mic", "Podcast", "Volume2", "Volume", "Music"],
  movie: ["Film", "Clapperboard", "Tv", "Video", "Ticket", "Popcorn"],
  game: ["Gamepad", "Gamepad2", "Trophy", "Crosshair", "Sword", "Puzzle", "Dice5", "Joystick"],
  money: ["Wallet", "CreditCard", "Receipt", "BarChart3", "DollarSign", "Coins", "Briefcase", "Banknote", "PiggyBank", "Landmark"],
  finance: ["Wallet", "CreditCard", "Receipt", "BarChart3", "DollarSign", "Coins", "Briefcase", "Banknote", "PiggyBank", "Landmark", "TrendingUp"],
  cloud: ["Cloud", "HardDrive", "Database", "Server", "Folder", "CloudDownload", "CloudUpload"],
  ai: ["Brain", "Bot", "Sparkles", "Zap", "Wand2", "WandSparkles"],
  health: ["Dumbbell", "HeartPulse", "Activity", "Footprints", "Bicycle", "Heart", "Stethoscope", "Pill"],
  shop: ["ShoppingCart", "ShoppingBag", "Store", "Tag", "Gift", "Box", "Package"],
  code: ["Code", "Terminal", "Laptop", "GitBranch", "FileCode", "FolderGit2"],
  work: ["Briefcase", "Building2", "Laptop", "Folder", "FileText", "Calendar", "Clock"],
  food: ["Utensils", "Coffee", "Pizza", "Apple", "Cake", "Beer", "Wine", "CupSoda"],
}

const ICON_CATEGORIES: Record<string, string[]> = {
  Popular: [
    "Tv", "Music", "Film", "MessageSquare", "MessageCircle", "CreditCard", "Wallet", "Cloud",
    "Gamepad2", "Laptop", "Phone", "Mail", "Globe", "Dumbbell", "Brain",
    "Sparkles", "ShoppingCart", "Zap", "Heart", "Briefcase", "BookOpen", "Receipt", "BarChart3",
  ],
  Social: [
    "MessageSquare", "MessageCircle", "MessagesSquare", "Send", "Bot", "Phone", "Mail", "Speech",
    "Share2", "Users", "UserCheck", "Inbox", "AtSign", "PhoneCall", "Video",
  ],
  Media: [
    "Tv", "Film", "Video", "Clapperboard", "Play", "Camera", "Youtube", "Music", "Headphones",
    "Radio", "Mic", "Podcast", "Volume2", "Music2", "Disc",
  ],
  Finance: [
    "Wallet", "CreditCard", "Receipt", "BarChart3", "DollarSign", "Coins", "Briefcase",
    "Banknote", "PiggyBank", "Landmark", "ShoppingCart", "ShoppingBag", "Store", "Tag", "Gift", "Percent",
  ],
  Tech: [
    "Laptop", "Monitor", "Cloud", "Shield", "Brain", "Rocket", "Zap",
    "HardDrive", "Database", "Server", "Code", "Terminal", "WandSparkles", "Folder",
  ],
  Life: [
    "Dumbbell", "HeartPulse", "Footprints", "Bicycle", "Flower2", "Moon", "Sun", "Globe",
    "MapPin", "Plane", "Car", "Utensils", "Coffee", "Apple",
  ],
}

const ALL_LUCIDE_ICONS: string[] = Array.from(
  new Set([
    ...Object.values(ICON_CATEGORIES).flat(),
    ...Object.values(SEARCH_ALIASES).flat(),
  ])
).sort()

const INDEXED_ALIASES = Object.entries(SEARCH_ALIASES).map(([alias, names]) => ({
  alias: alias.toLowerCase(),
  names,
}))

const INDEXED_ALL_ICONS = ALL_LUCIDE_ICONS.map((name) => ({
  name,
  lower: name.toLowerCase(),
}))

interface IconPickerProps {
  selected: string | null
  onSelect: (icon: string) => void
  open: boolean
  onClose: () => void
  defaultDomain?: string
}

export function IconPicker({
  selected,
  onSelect,
  open,
  onClose,
  defaultDomain,
}: IconPickerProps) {
  const [tab, setTab] = useState<"lucide" | "domain" | "upload">("lucide")
  const [search, setSearch] = useState("")
  const deferredSearch = useDeferredValue(search)
  const [activeCategory, setActiveCategory] = useState("Popular")
  const [visibleCount, setVisibleCount] = useState(72)
  const [domainInput, setDomainInput] = useState(defaultDomain || "")
  const [customUrlInput, setCustomUrlInput] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)

  const q = deferredSearch.trim().toLowerCase()

  const filteredIcons = useMemo(() => {
    if (!q) {
      if (activeCategory === "All") return ALL_LUCIDE_ICONS
      return ICON_CATEGORIES[activeCategory] || ICON_CATEGORIES.Popular
    }
    const matchesSet = new Set<string>()
    for (const item of INDEXED_ALIASES) {
      if (item.alias.includes(q) || q.includes(item.alias)) {
        for (const name of item.names) matchesSet.add(name)
      }
    }
    for (const item of INDEXED_ALL_ICONS) {
      if (item.lower.includes(q)) matchesSet.add(item.name)
    }
    return Array.from(matchesSet)
  }, [q, activeCategory])

  const displayedIcons = useMemo(
    () => filteredIcons.slice(0, visibleCount),
    [filteredIcons, visibleCount]
  )
  const hasMore = filteredIcons.length > visibleCount

  const cleanDomain = domainInput
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
  const googleFaviconUrl = cleanDomain
    ? `https://www.google.com/s2/favicons?domain=${cleanDomain}&sz=128`
    : ""
  const clearbitLogoUrl = cleanDomain
    ? `https://logo.clearbit.com/${cleanDomain}`
    : ""

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (evt) => {
      const dataUrl = evt.target?.result as string
      if (dataUrl) {
        onSelect(dataUrl)
        onClose()
      }
    }
    reader.readAsDataURL(file)
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0a0a0f]/75 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Choose icon"
        className="flex max-h-[85vh] w-full flex-col overflow-hidden rounded-t-[10px] border border-border bg-card shadow-[0_18px_36px_-18px_rgba(0,0,0,0.72)] sm:max-w-lg sm:rounded-[10px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4">
          <h3 className="text-[15px] font-medium text-fg">Choose icon</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex size-8 items-center justify-center rounded-[6px] text-fg-muted hover:bg-surface hover:text-fg"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex items-center gap-5 border-b border-border-subtle px-5 py-2.5 text-[13px]">
          {(
            [
              { id: "lucide", label: "Icons" },
              { id: "domain", label: "Domain logo" },
              { id: "upload", label: "Upload" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-pressed={tab === t.id}
              className={cn(
                "border-b pb-0.5 transition-colors",
                tab === t.id
                  ? "border-fg font-medium text-fg"
                  : "border-transparent text-fg-subtle hover:text-fg"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "lucide" && (
          <div className="space-y-3 p-5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-fg-subtle" />
              <Input
                placeholder="Search icons"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setVisibleCount(72)
                }}
                className="pr-8 pl-9"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("")
                    setVisibleCount(72)
                  }}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-fg-subtle hover:text-fg"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            {!search && (
              <div className="quiet-scroll flex gap-4 overflow-x-auto pb-1 text-[12px]">
                {[
                  "Popular",
                  ...Object.keys(ICON_CATEGORIES).filter((c) => c !== "Popular"),
                  "All",
                ].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setActiveCategory(cat)
                      setVisibleCount(72)
                    }}
                    className={cn(
                      "shrink-0 whitespace-nowrap border-b pb-0.5 transition-colors",
                      activeCategory === cat
                        ? "border-fg font-medium text-fg"
                        : "border-transparent text-fg-subtle hover:text-fg"
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            <ScrollArea className="h-[40vh] pr-2">
              {filteredIcons.length === 0 ? (
                <p className="py-10 text-center text-[13px] text-fg-subtle">
                  No icons found.
                </p>
              ) : (
                <div className="space-y-3 p-1">
                  <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
                    {displayedIcons.map((icon) => {
                      const isSelected = selected === icon
                      return (
                        <button
                          key={icon}
                          type="button"
                          title={icon}
                          onClick={() => {
                            onSelect(icon)
                            onClose()
                          }}
                          className={cn(
                            "relative flex aspect-square items-center justify-center rounded-[6px] transition-colors",
                            isSelected
                              ? "bg-pigment text-pigment-fg"
                              : "bg-bg-well text-fg hover:bg-surface"
                          )}
                        >
                          <DynamicIcon name={icon} className="size-5" />
                          {isSelected && (
                            <span className="sr-only">Selected</span>
                          )}
                          {isSelected && (
                            <Check className="absolute top-1 right-1 size-2.5" />
                          )}
                        </button>
                      )
                    })}
                  </div>
                  {hasMore && (
                    <div className="py-2 text-center">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setVisibleCount((prev) => prev + 72)}
                      >
                        Load more
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </ScrollArea>
          </div>
        )}

        {tab === "domain" && (
          <div className="space-y-4 p-5">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-fg-muted">Website domain</span>
              <div className="relative">
                <Globe className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-fg-subtle" />
                <Input
                  placeholder="spotify.com"
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                  className="pl-9"
                />
              </div>
            </label>

            {cleanDomain ? (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onSelect(googleFaviconUrl)
                    onClose()
                  }}
                  className="flex flex-col items-center gap-2 rounded-[6px] bg-bg-well p-4 transition-colors hover:bg-surface"
                >
                  <img
                    src={googleFaviconUrl}
                    alt="Google favicon"
                    className="size-10 object-contain"
                    onError={(e) => {
                      ;(e.target as HTMLElement).style.display = "none"
                    }}
                  />
                  <span className="text-[12px] text-fg">Google favicon</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSelect(clearbitLogoUrl)
                    onClose()
                  }}
                  className="flex flex-col items-center gap-2 rounded-[6px] bg-bg-well p-4 transition-colors hover:bg-surface"
                >
                  <img
                    src={clearbitLogoUrl}
                    alt="Clearbit logo"
                    className="size-10 object-contain"
                    onError={(e) => {
                      ;(e.target as HTMLElement).style.display = "none"
                    }}
                  />
                  <span className="text-[12px] text-fg">Clearbit logo</span>
                </button>
              </div>
            ) : (
              <p className="py-8 text-center text-[12px] text-fg-subtle">
                Enter a domain above to fetch logos.
              </p>
            )}
          </div>
        )}

        {tab === "upload" && (
          <div className="space-y-4 p-5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileUpload}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-24 w-full flex-col items-center justify-center gap-2 rounded-[6px] bg-bg-well text-[12px] text-fg-muted transition-colors hover:bg-surface hover:text-fg"
            >
              <Upload className="size-5" />
              <span>Upload PNG, JPG, or SVG</span>
            </button>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-fg-muted">Image URL</span>
              <Input
                placeholder="https://example.com/logo.png"
                value={customUrlInput}
                onChange={(e) => setCustomUrlInput(e.target.value)}
              />
            </label>

            <Button
              size="sm"
              className="w-full"
              disabled={!customUrlInput}
              onClick={() => {
                if (customUrlInput) {
                  onSelect(customUrlInput.trim())
                  onClose()
                }
              }}
            >
              Use URL
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
