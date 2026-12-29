"use client"

import { SignInButton, SignUpButton } from "@clerk/nextjs"

export function LandingPage() {
  return (
    <div className="min-h-screen bg-bg text-fg">
      <header className="mx-auto flex h-[52px] w-full max-w-[960px] items-center justify-between px-4 sm:px-6">
        <span className="text-[14px] font-medium tracking-[-0.01em] text-fg">
          MiniSub
        </span>
        <SignInButton mode="modal">
          <button
            type="button"
            className="inline-flex min-h-[28px] items-center text-[13px] text-fg-muted transition-colors hover:text-fg"
          >
            Sign in
          </button>
        </SignInButton>
      </header>

      <main className="mx-auto w-full max-w-[960px] px-4 py-20 sm:px-6 md:py-24">
        <div className="grid grid-cols-1 items-center gap-12 md:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] md:gap-14">
          <div className="flex flex-col gap-6">
            <h1 className="m-0 text-[clamp(2.1rem,4.8vw,3.5rem)] font-medium leading-[1.04] tracking-[-0.04em] text-fg">
              Every bill. Every balance. Quietly clear.
            </h1>

            <div className="flex flex-wrap items-center gap-5 pt-2">
              <SignInButton mode="modal">
                <button
                  type="button"
                  className="inline-flex min-h-[42px] items-center justify-center rounded-[6px] bg-stone px-[22px] text-[13px] font-semibold text-stone-fg transition-all hover:brightness-105 active:scale-[0.98]"
                >
                  Open MiniSub
                </button>
              </SignInButton>
              <SignUpButton mode="modal">
                <button
                  type="button"
                  className="inline-flex min-h-[36px] items-center text-[13px] text-fg-muted transition-colors hover:text-fg"
                >
                  Create account
                </button>
              </SignUpButton>
            </div>
          </div>

          <div className="flex flex-col gap-5 border-t border-border-subtle pt-5">
            <div>
              <p className="mb-1.5 text-[12px] font-medium text-fg-muted">
                Net worth
              </p>
              <p className="numeral m-0 text-[clamp(24px,3vw,32px)] font-normal leading-[1.1] tracking-[-0.025em] text-fg">
                Rp128.400.000
              </p>
            </div>

            <div className="focal-strip gap-1 px-[18px] py-4">
              <span className="text-[12px] text-pigment-muted">
                Recurring monthly
              </span>
              <span className="numeral text-[20px] font-normal text-pigment-fg">
                Rp1.4jt
              </span>
            </div>

            <div className="flex min-h-[46px] items-center justify-between pt-0">
              <span className="text-[14px] text-fg">Spotify</span>
              <span className="numeral text-[12px] text-fg-subtle">Oct 28</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
