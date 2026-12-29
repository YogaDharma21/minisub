import { Skeleton } from "@/components/ui/skeleton"

export function SubscriptionDetailSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-col gap-9 pb-16">
      <Skeleton className="h-4 w-14" />

      <div className="flex flex-col gap-3">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>

      <Skeleton className="h-16 w-full rounded-[8px]" />

      <div className="flex flex-col gap-3">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    </div>
  )
}
