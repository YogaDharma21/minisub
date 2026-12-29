import { useEffect, useState } from "react"
import { useClerk, useAuth } from "@clerk/clerk-react"
import { ExternalLink, Loader2 } from "lucide-react"

export function DesktopCallbackPage() {
  const { isSignedIn, isLoaded } = useAuth()
  const clerk = useClerk()
  const [status, setStatus] = useState<"connecting" | "prompted">("connecting")

  const triggerDesktopHandoff = async () => {
    try {
      const session = clerk.session
      const sessionId = session?.id
      const token = await session?.getToken()

      await fetch("http://127.0.0.1:49221/auth-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          token,
          __clerk_created_session_id: sessionId,
        }),
      })
    } catch {
      // Loopback post failed or app listens via deep link
    }

    try {
      const deepLink = `minisub://auth-callback${window.location.search}`
      window.location.href = deepLink
      setStatus("prompted")
    } catch {
      setStatus("prompted")
    }
  }

  useEffect(() => {
    if (isLoaded) {
      triggerDesktopHandoff()
    }
  }, [isLoaded, isSignedIn])

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[var(--bg)] p-6 text-[var(--fg)]">
      <div className="flex w-full max-w-[380px] flex-col gap-5">
        <h1 className="page-title">Continue in desktop app</h1>

        <div className="surface-inset px-3.5 py-3 mono text-[12px] text-[var(--fg-muted)] break-all">
          http://127.0.0.1:49221/auth-token
        </div>

        <div className="surface-inset px-3.5 py-3 mono text-[12px] text-[var(--fg-muted)] break-all">
          minisub://auth-callback
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1">
          <button
            type="button"
            onClick={triggerDesktopHandoff}
            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[6px] bg-[var(--stone)] px-4 text-[12px] font-semibold text-[var(--stone-fg)] transition-all hover:brightness-105"
          >
            <ExternalLink className="size-3.5" strokeWidth={1.5} />
            <span>Open MiniSub</span>
          </button>

          <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--fg-subtle)]">
            {status === "connecting" ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Connecting</span>
              </>
            ) : (
              <span>Close this tab once opened</span>
            )}
          </span>
        </div>
      </div>
    </div>
  )
}
