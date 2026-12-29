import { useState, useMemo, useDeferredValue, useRef } from "react"
import { X, Check, Upload } from "lucide-react"
import { Input } from "@/components/ui/input"
import { DynamicIcon } from "@/components/dynamic-icon"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const SEARCH_ALIASES: Record<string, string[]> = {
  chat: ["MessageSquare", "MessageCircle", "MessagesSquare", "Send", "Bot", "Phone", "Mail", "Speech", "Share2", "Users", "Sparkles", "Headphones", "Inbox", "AtSign", "PhoneCall"],
  video: ["Film", "Tv", "Video", "Clapperboard", "Play", "Monitor", "Camera", "Youtube", "Tv2", "Presentation"],
  music: ["Music", "Headphones", "Radio", "Mic", "Podcast", "Volume2", "Music2", "Disc", "Guitar"],
  game: ["Gamepad", "Gamepad2", "Trophy", "Crosshair", "Sword", "Puzzle", "Dice5", "Joystick"],
  money: ["Wallet", "CreditCard", "Receipt", "BarChart3", "DollarSign", "Coins", "Briefcase", "Banknote", "PiggyBank", "Landmark"],
  cloud: ["Cloud", "HardDrive", "Database", "Server", "Folder", "CloudDownload", "CloudUpload"],
  ai: ["Brain", "Bot", "Sparkles", "Zap", "Wand2", "WandSparkles"],
  health: ["Dumbbell", "HeartPulse", "Activity", "Footprints", "Bicycle", "Heart", "Stethoscope", "Pill"],
  store: ["ShoppingCart", "ShoppingBag", "Store", "Tag", "Gift", "Box", "Package", "Percent"],
  code: ["Code", "Terminal", "Laptop", "GitBranch", "FileCode", "FolderGit2"],
  work: ["Briefcase", "Building2", "Laptop", "Folder", "FileText", "Calendar", "Clock"],
  food: ["Utensils", "Coffee", "Pizza", "Apple", "Cake", "Beer", "Wine", "CupSoda"],
}

const ICON_CATEGORIES: Record<string, string[]> = {
  Popular: [
    "Tv", "Music", "Film", "MessageSquare", "MessageCircle", "CreditCard", "Wallet", "Cloud",
    "Gamepad2", "Laptop", "Phone", "Mail", "Globe", "Dumbbell", "Brain",
    "Sparkles", "ShoppingCart", "Zap", "Heart", "Briefcase", "BookOpen", "Receipt", "BarChart3"
  ],
  Media: [
    "Tv", "Film", "Video", "Clapperboard", "Play", "Camera", "Youtube", "Music", "Headphones",
    "Radio", "Mic", "Podcast", "Volume2", "Music2", "Disc"
  ],
  Finance: [
    "Wallet", "CreditCard", "Receipt", "BarChart3", "DollarSign", "Coins", "Briefcase",
    "Banknote", "PiggyBank", "Landmark", "ShoppingCart", "ShoppingBag", "Store", "Tag", "Gift", "Percent"
  ],
  Tools: [
    "Laptop", "Monitor", "Cloud", "Shield", "Brain", "Rocket", "Zap",
    "HardDrive", "Database", "Server", "Code", "Terminal", "WandSparkles", "Folder"
  ],
  Lifestyle: [
    "Dumbbell", "HeartPulse", "Footprints", "Bicycle", "Flower2", "Moon", "Sun", "Globe",
    "MapPin", "Plane", "Car", "Utensils", "Coffee", "Apple"
  ],
}

const ALL_LUCIDE_ICONS: string[] = Array.from(
  new Set([
    ...Object.values(ICON_CATEGORIES).flat(),
    ...Object.values(SEARCH_ALIASES).flat(),
  ])
).sort()

interface IconPickerProps {
  selected: string | null
  onSelect: (icon: string) => void
  open: boolean
  onClose: () => void
  defaultDomain?: string
}

export function IconPicker({ selected, onSelect, open, onClose, defaultDomain }: IconPickerProps) {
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
    for (const [alias, names] of Object.entries(SEARCH_ALIASES)) {
      if (alias.includes(q) || q.includes(alias)) {
        for (const name of names) matchesSet.add(name)
      }
    }
    for (const name of ALL_LUCIDE_ICONS) {
      if (name.toLowerCase().includes(q)) matchesSet.add(name)
    }
    return Array.from(matchesSet)
  }, [q, activeCategory])

  const displayedIcons = filteredIcons.slice(0, visibleCount)
  const hasMore = filteredIcons.length > visibleCount

  const cleanDomain = domainInput.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "")
  const googleFaviconUrl = cleanDomain ? `https://www.google.com/s2/favicons?domain=${cleanDomain}&sz=128` : ""
  const clearbitLogoUrl = cleanDomain ? `https://logo.clearbit.com/${cleanDomain}` : ""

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
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0a0a0f]/75 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="overlay-surface flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <h3 className="text-[15px] font-medium text-[var(--fg)]">Choose icon</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close picker"
            className="flex size-8 cursor-pointer items-center justify-center rounded-[6px] text-[var(--fg-muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)]"
          >
            <X className="size-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex items-center gap-4 border-b border-[var(--border-subtle)] px-5 py-2.5">
          <button type="button" onClick={() => setTab("lucide")} aria-pressed={tab === "lucide"} className="inline-tab text-[12px]">
            Icons
          </button>
          <button type="button" onClick={() => setTab("domain")} aria-pressed={tab === "domain"} className="inline-tab text-[12px]">
            Domain logo
          </button>
          <button type="button" onClick={() => setTab("upload")} aria-pressed={tab === "upload"} className="inline-tab text-[12px]">
            Upload
          </button>
        </div>

        {tab === "lucide" && (
          <div className="flex min-h-0 flex-1 flex-col gap-3 p-5">
            <Input
              placeholder="Search icons"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setVisibleCount(72)
              }}
            />

            {!search && (
              <div className="flex flex-wrap gap-3">
                {["Popular", ...Object.keys(ICON_CATEGORIES).filter((c) => c !== "Popular"), "All"].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setActiveCategory(cat)
                      setVisibleCount(72)
                    }}
                    aria-pressed={activeCategory === cat}
                    className="inline-tab text-[12px]"
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            <div className="max-h-[42vh] flex-1 overflow-y-auto pr-1">
              {filteredIcons.length === 0 ? (
                <p className="py-10 text-center text-[12px] text-[var(--fg-subtle)]">
                  No matching icons
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-6 gap-2">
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
                            "relative flex aspect-square cursor-pointer items-center justify-center rounded-[6px] transition-colors",
                            isSelected
                              ? "bg-[var(--pigment)] text-[var(--pigment-fg)]"
                              : "bg-[var(--bg-well)] text-[var(--fg-muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)]"
                          )}
                        >
                          <DynamicIcon name={icon} className="size-4" />
                          {isSelected && (
                            <Check className="absolute right-1 top-1 size-3" strokeWidth={2} />
                          )}
                        </button>
                      )
                    })}
                  </div>
                  {hasMore && (
                    <div className="py-2 text-center">
                      <Button variant="outline" size="sm" onClick={() => setVisibleCount((prev) => prev + 72)}>
                        Load more
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "domain" && (
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Domain</span>
              <Input
                placeholder="spotify.com"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
              />
            </label>

            {cleanDomain ? (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onSelect(googleFaviconUrl)
                    onClose()
                  }}
                  className="surface-inset flex cursor-pointer flex-col items-center gap-2 p-4 hover:bg-[var(--surface)]"
                >
                  <img src={googleFaviconUrl} alt="Google favicon" className="size-10 object-contain" />
                  <span className="text-[12px] text-[var(--fg)]">Google favicon</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSelect(clearbitLogoUrl)
                    onClose()
                  }}
                  className="surface-inset flex cursor-pointer flex-col items-center gap-2 p-4 hover:bg-[var(--surface)]"
                >
                  <img src={clearbitLogoUrl} alt="Clearbit logo" className="size-10 object-contain" />
                  <span className="text-[12px] text-[var(--fg)]">Clearbit logo</span>
                </button>
              </div>
            ) : (
              <p className="py-8 text-center text-[12px] text-[var(--fg-subtle)]">
                Enter a domain to preview logos
              </p>
            )}
          </div>
        )}

        {tab === "upload" && (
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileUpload}
            />

            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              className="h-20 w-full flex-col gap-1.5"
            >
              <Upload className="size-4" strokeWidth={1.5} />
              <span>Upload PNG, JPG, or SVG</span>
            </Button>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-[var(--fg-muted)]">Image URL</span>
              <Input
                placeholder="https://example.com/logo.png"
                value={customUrlInput}
                onChange={(e) => setCustomUrlInput(e.target.value)}
              />
            </label>

            <Button
              onClick={() => {
                if (customUrlInput.trim()) {
                  onSelect(customUrlInput.trim())
                  onClose()
                }
              }}
              disabled={!customUrlInput.trim()}
            >
              Use URL
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
