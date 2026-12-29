import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 rounded-[6px] text-[12px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)] disabled:pointer-events-none disabled:opacity-45 select-none cursor-pointer whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "bg-[var(--stone)] text-[var(--stone-fg)] font-semibold hover:brightness-105",
        destructive: "bg-[var(--err)]/15 text-[var(--err)] hover:bg-[var(--err)]/25",
        outline: "bg-[var(--surface)] text-[var(--fg)] hover:bg-[var(--active)]",
        secondary: "bg-[var(--surface)] text-[var(--fg)] hover:bg-[var(--active)]",
        ghost: "bg-transparent text-[var(--fg-muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)]",
        link: "bg-transparent text-[var(--fg-muted)] hover:text-[var(--fg)] p-0 h-auto",
        signal: "bg-[var(--signal)] text-[var(--signal-fg)] font-semibold hover:brightness-105",
      },
      size: {
        default: "h-9 px-3.5",
        xs: "h-7 px-2 text-[11px]",
        sm: "h-8 px-3 text-[12px]",
        lg: "h-10 px-5 text-[13px]",
        icon: "size-8",
        "icon-xs": "size-7",
        "icon-sm": "size-8",
        "icon-lg": "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
