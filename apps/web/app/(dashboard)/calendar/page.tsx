"use client"

import { useQuery } from "convex/react"
import { useAuth } from "@clerk/nextjs"
import { api } from "@/convex/_generated/api"
import { CalendarGrid } from "@/components/calendar-grid"
import { SectionHeader } from "@/components/section-nav"
import { Skeleton } from "@/components/ui/skeleton"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { subscriptionTabs } from "@/lib/navigation"

export default function CalendarPage() {
  useDocumentTitle("Calendar")
  const { isSignedIn } = useAuth()
  const subscriptions = useQuery(api.subscriptions.list, isSignedIn ? {} : "skip")

  return (
    <div className="flex flex-col gap-9">
      <SectionHeader title="Bills" tabs={subscriptionTabs} />

      {subscriptions ? (
        <CalendarGrid subscriptions={subscriptions} />
      ) : (
        <div className="flex flex-col gap-6">
          <Skeleton className="h-[320px] w-full rounded-[8px]" />
          <Skeleton className="h-14 w-full rounded-[6px]" />
        </div>
      )}
    </div>
  )
}
