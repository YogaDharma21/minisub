import { useState, useEffect, useCallback } from "react"
import { useSignIn } from "@clerk/clerk-react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

export function LandingPage() {
  const { signIn, setActive, isLoaded } = useSignIn()
  const [loading, setLoading] = useState(false)
  const isElectron = !!window.electronAPI?.isElectron

  const handleAuthCallback = useCallback(
    async (data: { query: Record<string, string>; url: string }) => {
      if (!isLoaded || !signIn) return

      try {
        setLoading(true)
        const { query } = data

        const createdSessionId =
          query.__clerk_created_session_id ||
          query.created_session_id ||
          query.sessionId ||
          query.session_id
        if (createdSessionId) {
          await setActive({ session: createdSessionId })
          toast.success("Signed in")
          setLoading(false)
          return
        }

        const ticket = query.__clerk_ticket || query.ticket
        if (ticket) {
          const res = await signIn.create({
            strategy: "ticket",
            ticket,
          })
          if (res.status === "complete" && res.createdSessionId) {
            await setActive({ session: res.createdSessionId })
            toast.success("Signed in")
            setLoading(false)
            return
          }
        }

        await signIn.reload()
        if (signIn.status === "complete" && signIn.createdSessionId) {
          await setActive({ session: signIn.createdSessionId })
          toast.success("Signed in")
          setLoading(false)
        }
      } catch (err: unknown) {
        console.error("Auth callback error:", err)
        const error = err as { errors?: { message?: string }[]; message?: string }
        const msg = error.errors?.[0]?.message || error.message || "Authentication failed"
        toast.error(msg)
        setLoading(false)
      }
    },
    [isLoaded, signIn, setActive]
  )

  useEffect(() => {
    if (window.electronAPI?.onAuthCallback) {
      const unsubscribe = window.electronAPI.onAuthCallback(handleAuthCallback)
      return () => {
        unsubscribe()
      }
    }
  }, [handleAuthCallback])

  useEffect(() => {
    if (!loading || !signIn || !isLoaded) return

    let cancelled = false
    const interval = setInterval(async () => {
      if (cancelled) return
      try {
        await signIn.reload()
        if (signIn.status === "complete" && signIn.createdSessionId) {
          cancelled = true
          await setActive({ session: signIn.createdSessionId })
          toast.success("Signed in")
          setLoading(false)
        }
      } catch {
        // Keep polling while browser auth completes
      }
    }, 1000)

    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [loading, signIn, isLoaded, setActive])

  const handleContinueWithGoogle = async () => {
    if (!isLoaded || !signIn) return
    setLoading(true)

    try {
      if (isElectron && window.electronAPI?.startBrowserAuth) {
        const callbackUrl = "http://127.0.0.1:49221/auth-callback"

        const res = await signIn.create({
          strategy: "oauth_google",
          redirectUrl: callbackUrl,
          actionCompleteRedirectUrl: callbackUrl,
        })

        const externalVerificationUrl =
          res.firstFactorVerification?.externalVerificationRedirectURL?.href ||
          (typeof res.firstFactorVerification?.externalVerificationRedirectURL === "string"
            ? res.firstFactorVerification.externalVerificationRedirectURL
            : undefined)

        await window.electronAPI.startBrowserAuth(externalVerificationUrl)
        toast.info("Opening browser for sign in", { duration: 4000 })
      } else {
        await signIn.authenticateWithRedirect({
          strategy: "oauth_google",
          redirectUrl: "/sso-callback",
          redirectUrlComplete: "/",
        })
      }
    } catch (err: unknown) {
      console.warn("Direct OAuth creation fallback:", err)
      if (isElectron && window.electronAPI?.startBrowserAuth) {
        await window.electronAPI.startBrowserAuth()
        toast.info("Opening browser for sign in", { duration: 4000 })
      }
    }
  }

  return (
    <div className="flex min-h-full w-full items-center justify-center bg-[var(--bg)] px-6 py-12 text-[var(--fg)]">
      <div className="flex flex-col items-center gap-7 text-center">
        <h1 className="text-[26px] font-medium tracking-[-0.03em] text-[var(--fg)]">
          MiniSub
        </h1>

        <button
          type="button"
          onClick={handleContinueWithGoogle}
          disabled={loading}
          className="inline-flex h-[42px] cursor-pointer items-center justify-center gap-2.5 rounded-[6px] bg-[var(--stone)] px-6 text-[12px] font-semibold text-[var(--stone-fg)] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Waiting for browser</span>
            </>
          ) : (
            <span>Continue with Google</span>
          )}
        </button>
      </div>
    </div>
  )
}
