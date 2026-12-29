import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-[6px] border border-transparent bg-clip-padding text-[12px] font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:not-aria-[haspopup]:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-stone text-stone-fg font-semibold hover:brightness-105",
        outline:
          "border-border bg-transparent text-fg hover:bg-surface aria-expanded:bg-surface",
        secondary:
          "bg-surface text-fg hover:bg-active aria-expanded:bg-active",
        ghost:
          "text-fg-muted hover:bg-surface hover:text-fg aria-expanded:bg-surface aria-expanded:text-fg",
        destructive:
          "bg-err/15 text-err hover:bg-err/25",
        link: "text-fg-muted underline-offset-4 hover:text-fg hover:underline",
      },
      size: {
        default: "h-9 gap-1.5 px-3.5",
        xs: "h-7 gap-1 px-2.5 text-[11px]",
        sm: "h-8 gap-1.5 px-3 text-[12px]",
        lg: "h-10 gap-2 px-4 text-[13px]",
        icon: "size-9",
        "icon-xs": "size-7",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
