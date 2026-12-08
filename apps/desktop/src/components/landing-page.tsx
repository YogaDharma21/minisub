import { useState, useEffect, useCallback } from "react"
import { useSignIn } from "@clerk/clerk-react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

export function LandingPage() {
  const { signIn, setActive, isLoaded } = useSignIn()
  const [loading, setLoading] = useState(false)
  const isElectron = !!window.electronAPI?.isElectron

  // Listen for loopback OAuth callback or deep link from external browser
  const handleAuthCallback = useCallback(
    async (data: { query: Record<string, string>; url: string }) => {
      if (!isLoaded || !signIn) return

      try {
        setLoading(true)
        const { query } = data

        // 1. Created Session ID based auth
        const createdSessionId =
          query.__clerk_created_session_id ||
          query.created_session_id ||
          query.sessionId ||
          query.session_id
        if (createdSessionId) {
          await setActive({ session: createdSessionId })
          toast.success("Successfully signed in!")
          setLoading(false)
          return
        }

        // 2. Ticket based auth
        const ticket = query.__clerk_ticket || query.ticket
        if (ticket) {
          const res = await signIn.create({
            strategy: "ticket",
            ticket,
          })
          if (res.status === "complete" && res.createdSessionId) {
            await setActive({ session: res.createdSessionId })
            toast.success("Successfully signed in!")
            setLoading(false)
            return
          }
        }

        // 3. Fallback: reload status
        await signIn.reload()
        if (signIn.status === "complete" && signIn.createdSessionId) {
          await setActive({ session: signIn.createdSessionId })
          toast.success("Successfully signed in!")
          setLoading(false)
        }
      } catch (err: unknown) {
        console.error("Auth callback error:", err)
        const error = err as { errors?: { message?: string }[]; message?: string }
        const msg = error.errors?.[0]?.message || error.message || "Failed to complete authentication"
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

  // Active polling while loading to immediately catch completed browser login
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
          toast.success("Successfully signed in!")
          setLoading(false)
        }
      } catch {
        // Keep polling silently while user completes Google auth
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

        // Create Google OAuth flow in Clerk to obtain the exact verification redirect URL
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
        toast.info("Opening Google Sign-In in your browser...", { duration: 4000 })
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
        toast.info("Opening Google Sign-In in your browser...", { duration: 4000 })
      }
    }
  }

  return (
    <div className="min-h-full w-full bg-background text-foreground flex flex-col items-center justify-center px-4 py-8 selection:bg-foreground/10 selection:text-foreground select-none">
      <div className="w-full max-w-sm mx-auto flex flex-col items-center text-center space-y-7 sm:space-y-8 animate-in fade-in zoom-in-95 duration-300">
        {/* MiniSub App Icon */}
        <img
          src="/app-icon.png"
          alt="MiniSub"
          className="size-24 sm:size-28 rounded-[28px] object-contain shadow-2xl"
        />

        {/* Brand Title: SUB (white) + KEEP (gray) */}
        <div className="space-y-3">
          <h1 className="text-[2rem] sm:text-[2.4rem] font-medium tracking-[0.2em] uppercase">
            <span className="text-foreground">SUB</span>
            <span className="text-muted-foreground">KEEP</span>
          </h1>

          {/* Tagline Subtitle */}
          <div className="space-y-1 text-[13px] text-muted-foreground leading-relaxed max-w-xs mx-auto">
            <p>All your money in one place — budgets, bills, and subscriptions.</p>
            <p>Track spending, tame trials, and never miss a payment.</p>
          </div>
        </div>

        {/* Primary Action CTA: Exactly 1 Button */}
        <div className="w-full pt-2">
          <button
            onClick={handleContinueWithGoogle}
            disabled={loading}
            className="flex h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-full bg-foreground text-[11px] font-medium uppercase tracking-[0.18em] text-background transition-colors hover:bg-foreground/90 disabled:cursor-not-allowed disabled:opacity-75 sm:h-14"
          >
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin text-background" />
                <span>Waiting for browser</span>
              </>
            ) : (
              <>
                {/* Google 'G' Icon */}
                <svg
                  className="size-5 shrink-0 fill-current"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>CONTINUE WITH GOOGLE</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
