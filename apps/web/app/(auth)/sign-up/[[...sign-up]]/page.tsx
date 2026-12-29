"use client"

import { SignUp } from "@clerk/nextjs"

export default function SignUpPage() {
  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] font-medium text-fg-muted">MiniSub</span>
        <h1 className="page-title text-fg">Create account</h1>
      </div>
      <SignUp />
    </div>
  )
}
