import { Toaster as Sonner, ToasterProps } from "sonner"

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast rounded-[10px] bg-[var(--active)] text-[var(--fg)] border border-[var(--border)] shadow-[var(--shadow-overlay)] text-[12px]",
          description: "text-[var(--fg-muted)]",
          actionButton:
            "rounded-[6px] bg-[var(--stone)] text-[var(--stone-fg)] font-semibold",
          cancelButton:
            "rounded-[6px] bg-[var(--surface)] text-[var(--fg-muted)]",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
