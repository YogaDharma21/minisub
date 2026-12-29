export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4 py-12 text-fg">
      <div className="w-full max-w-[400px]">{children}</div>
    </div>
  )
}
