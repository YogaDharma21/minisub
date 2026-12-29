import * as React from "react"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"

interface SheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
  className?: string
}

function Sheet({ open, onOpenChange, children, className }: SheetProps) {
  React.useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false)
    }
    window.addEventListener("keydown", handleKey)
    return () => window.removeEventListener("keydown", handleKey)
  }, [open, onOpenChange])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        className="fixed inset-0 bg-[#0a0a0f]/75 transition-opacity"
        onClick={() => onOpenChange(false)}
      />
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10">
        <div
          role="dialog"
          aria-modal="true"
          className={cn(
            "w-screen max-w-lg bg-[var(--card)] border-l border-[var(--border)] shadow-[var(--shadow-overlay)] flex flex-col h-full",
            className
          )}
        >
          {children}
        </div>
      </div>
    </div>
  )
}

function SheetContent({
  className,
  children,
  onClose,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { onClose?: () => void }) {
  return (
    <div className={cn("relative flex-1 flex flex-col p-5 overflow-y-auto", className)} {...props}>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close panel"
          className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-[6px] text-[var(--fg-muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)] cursor-pointer z-10 transition-colors"
        >
          <X className="size-4" />
        </button>
      )}
      {children}
    </div>
  )
}

function SheetHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex flex-col space-y-1 pb-3.5 border-b border-[var(--border-subtle)] mb-4",
        className
      )}
      {...props}
    />
  )
}

function SheetTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={cn("text-[15px] font-medium tracking-[-0.01em] text-[var(--fg)]", className)}
      {...props}
    />
  )
}

function SheetDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn("text-[12px] text-[var(--fg-muted)]", className)}
      {...props}
    />
  )
}

export { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription }
