"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Plus, Search, Settings } from "lucide-react"
import { UserButton } from "@clerk/nextjs"
import { primaryNav } from "@/lib/navigation"
import { cn } from "@/lib/utils"

interface TopNavbarProps {
  onSearchClick?: () => void
  onAddClick?: () => void
}

export function TopNavbar({ onSearchClick, onAddClick }: TopNavbarProps) {
  const pathname = usePathname()

  return (
    <header className="sticky top-0 z-40 h-[52px] bg-bg/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full w-full max-w-[960px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-8 min-w-0">
          <Link
            href="/"
            className="shrink-0 whitespace-nowrap text-[14px] font-medium tracking-[-0.01em] text-fg transition-opacity hover:opacity-80"
          >
            MiniSub
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-5">
            {primaryNav.map((item) => {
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
                    "inline-flex min-h-[36px] items-center whitespace-nowrap border-b text-[13px] transition-colors",
                    isActive
                      ? "border-fg font-medium text-fg"
                      : "border-transparent text-fg-subtle hover:text-fg"
                  )}
                >
                  {item.label}
                </Link>
              )
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onSearchClick}
            title="Search"
            aria-label="Search"
            className="inline-flex size-8 items-center justify-center rounded-[6px] text-fg-muted transition-colors hover:bg-surface hover:text-fg"
          >
            <Search className="size-4" />
          </button>

          <button
            type="button"
            onClick={onAddClick}
            title="Quick add"
            aria-label="Quick add"
            className="hidden md:inline-flex size-8 items-center justify-center rounded-[6px] text-fg-muted transition-colors hover:bg-surface hover:text-fg"
          >
            <Plus className="size-4" />
          </button>

          <div className="ml-0.5 flex items-center">
            <UserButton>
              <UserButton.MenuItems>
                <UserButton.Link
                  label="Settings"
                  labelIcon={<Settings className="size-4" />}
                  href="/more"
                />
              </UserButton.MenuItems>
            </UserButton>
          </div>
        </div>
      </div>
    </header>
  )
}
