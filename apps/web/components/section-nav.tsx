"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import type { SectionTab } from "@/lib/navigation"

interface SectionTabsProps {
  tabs: SectionTab[]
  className?: string
}

interface SectionHeaderProps {
  title: string
  tabs: SectionTab[]
  action?: React.ReactNode
}

export function SectionHeader({ title, tabs, action }: SectionHeaderProps) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-3">
      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
        <h1 className="page-title text-fg">{title}</h1>
        <SectionTabs tabs={tabs} />
      </div>
      {action ? <div className="flex items-center gap-2 shrink-0">{action}</div> : null}
    </div>
  )
}

export function SectionTabs({ tabs, className }: SectionTabsProps) {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Section"
      className={cn("flex flex-wrap items-center gap-4", className)}
    >
      {tabs.map((tab) => {
        const isActive =
          pathname === tab.href || pathname.startsWith(`${tab.href}/`)
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "inline-flex min-h-[28px] shrink-0 items-center whitespace-nowrap border-b pb-0.5 text-[13px] transition-colors",
              isActive
                ? "border-fg font-medium text-fg"
                : "border-transparent text-fg-subtle hover:text-fg"
            )}
          >
            {tab.label}
          </Link>
        )
      })}
    </nav>
  )
}
