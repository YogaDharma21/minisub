"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Plus } from "lucide-react"
import { cn } from "@/lib/utils"
import { primaryNav, type PrimaryNavItem } from "@/lib/navigation"

interface BottomNavProps {
  onAddClick?: () => void
}

export function BottomNav({ onAddClick }: BottomNavProps) {
  const pathname = usePathname()
  const splitIndex = Math.ceil(primaryNav.length / 2)
  const leftItems = primaryNav.slice(0, splitIndex)
  const rightItems = primaryNav.slice(splitIndex)

  const renderItem = (item: PrimaryNavItem) => {
    const Icon = item.icon
    const isActive = item.match.some((href) =>
      href === "/"
        ? pathname === "/"
        : pathname === href || pathname.startsWith(`${href}/`)
    )
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[11px] transition-colors",
          isActive
            ? "font-medium text-fg"
            : "text-fg-subtle hover:text-fg"
        )}
      >
        <Icon className="size-4" strokeWidth={1.6} />
        <span>{item.label}</span>
      </Link>
    )
  }

  return (
    <nav
      aria-label="Mobile tabs"
      className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 border-t border-border-subtle bg-bg-well pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {leftItems.map(renderItem)}

      <button
        type="button"
        onClick={onAddClick}
        title="Quick add"
        aria-label="Quick add"
        className="mx-2 my-1.5 flex min-h-[36px] items-center justify-center rounded-[6px] bg-stone text-stone-fg transition-transform active:scale-[0.98]"
      >
        <Plus className="size-[18px]" strokeWidth={2} />
      </button>

      {rightItems.map(renderItem)}
    </nav>
  )
}
