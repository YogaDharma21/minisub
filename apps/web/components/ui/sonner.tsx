"use client"

import { Toaster as Sonner, ToasterProps } from "sonner"

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-active group-[.toaster]:text-fg group-[.toaster]:border group-[.toaster]:border-border group-[.toaster]:shadow-[0_18px_36px_-18px_rgba(0,0,0,0.72)] group-[.toaster]:rounded-[10px] group-[.toaster]:text-[12px]",
          description: "group-[.toast]:text-fg-muted",
          actionButton: "group-[.toast]:bg-stone group-[.toast]:text-stone-fg",
          cancelButton: "group-[.toast]:bg-surface group-[.toast]:text-fg-muted",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
