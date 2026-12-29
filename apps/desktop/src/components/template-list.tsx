import { useState, useMemo, useDeferredValue, memo, useCallback } from "react"
import { categories } from "@/lib/constants"
import { Input } from "@/components/ui/input"
import { DEFAULT_TEMPLATES, type SubscriptionTemplate } from "@/lib/default-templates"

interface TemplateListProps {
  onSelect: (template: {
    name: string
    icon: string
    color: string
    category: string
    price: number
    currency: string
    cancelUrl?: string
  }) => void
}

const TemplateRow = memo(function TemplateRow({
  template,
  onSelect,
}: {
  template: SubscriptionTemplate
  onSelect: (t: SubscriptionTemplate) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(template)}
      className="zen-row-compact zen-row-hover cursor-pointer px-1"
    >
      <span className="truncate text-[13px] text-[var(--fg)]">{template.name}</span>
      <span className="mono shrink-0 text-[12px] text-[var(--fg-muted)]">
        {template.defaultCurrency} {template.defaultPrice}
      </span>
    </button>
  )
})

export function TemplateList({ onSelect }: TemplateListProps) {
  const [search, setSearch] = useState("")
  const deferredSearch = useDeferredValue(search)
  const [activeCategory, setActiveCategory] = useState("all")

  const filteredTemplates = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase()
    return DEFAULT_TEMPLATES.filter((t) => {
      const matchesCategory = activeCategory === "all" || t.category === activeCategory
      const matchesSearch = !q || t.name.toLowerCase().includes(q)
      return matchesCategory && matchesSearch
    })
  }, [deferredSearch, activeCategory])

  const handleSelect = useCallback(
    (template: SubscriptionTemplate) => {
      onSelect({
        name: template.name,
        icon: template.icon,
        color: template.color,
        category: template.category,
        price: template.defaultPrice,
        currency: template.defaultCurrency,
        cancelUrl: template.cancelUrl,
      })
    },
    [onSelect]
  )

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-3">
      <Input
        placeholder="Search templates"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label="Search templates"
      />

      <div className="flex flex-wrap gap-3 shrink-0">
        {categories.map((cat) => (
          <button
            key={cat.value}
            type="button"
            onClick={() => setActiveCategory(cat.value)}
            aria-pressed={activeCategory === cat.value}
            className="inline-tab text-[12px]"
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {filteredTemplates.length > 0 ? (
          <div className="flex flex-col">
            {filteredTemplates.map((template) => (
              <TemplateRow
                key={template.name}
                template={template}
                onSelect={handleSelect}
              />
            ))}
          </div>
        ) : (
          <p className="py-10 text-center text-[12px] text-[var(--fg-subtle)]">
            No matching services
          </p>
        )}
      </div>
    </div>
  )
}
