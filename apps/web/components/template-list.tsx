"use client"

import { useState, useMemo, useDeferredValue, memo, useCallback } from "react"
import { Search, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import { categories } from "@/lib/constants"
import {
  DEFAULT_TEMPLATES,
  type SubscriptionTemplate,
} from "@/lib/default-templates"
import { cn } from "@/lib/utils"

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
      className="zen-row zen-row-click min-h-[46px] py-2.5"
    >
      <span className="truncate text-[14px] text-fg">{template.name}</span>
      <span className="numeral shrink-0 text-[12px] text-fg-subtle">
        ${template.defaultPrice}/mo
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
      const matchesCategory =
        activeCategory === "all" || t.category === activeCategory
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
    <div className="flex h-full flex-col gap-3">
      <div className="relative shrink-0">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-fg-subtle" />
        <Input
          placeholder="Search templates"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pr-8 pl-9"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            aria-label="Clear search"
            className="absolute top-1/2 right-2.5 -translate-y-1/2 text-fg-subtle hover:text-fg"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      <div className="quiet-scroll flex shrink-0 gap-4 overflow-x-auto border-b border-border-subtle pb-2">
        {categories.map((cat) => (
          <button
            key={cat.value}
            type="button"
            onClick={() => setActiveCategory(cat.value)}
            aria-pressed={activeCategory === cat.value}
            className={cn(
              "shrink-0 whitespace-nowrap border-b pb-0.5 text-[12px] transition-colors",
              activeCategory === cat.value
                ? "border-fg font-medium text-fg"
                : "border-transparent text-fg-subtle hover:text-fg"
            )}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="flex h-[300px] flex-col overflow-y-auto overscroll-contain pr-1">
        {filteredTemplates.length > 0 ? (
          filteredTemplates.map((template) => (
            <TemplateRow
              key={template.name}
              template={template}
              onSelect={handleSelect}
            />
          ))
        ) : (
          <p className="py-10 text-center text-[13px] text-fg-subtle">
            No templates found.
          </p>
        )}
      </div>
    </div>
  )
}
