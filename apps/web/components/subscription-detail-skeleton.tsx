import { Skeleton } from "@/components/ui/skeleton"

export function SubscriptionDetailSkeleton() {
  return (
    <div className="flex flex-col gap-9">
      <Skeleton className="h-5 w-16 rounded-[6px]" />

      <div className="flex flex-col gap-2.5">
        <Skeleton className="h-6 w-44 rounded-[6px]" />
        <Skeleton className="h-9 w-36 rounded-[6px]" />
        <Skeleton className="h-4 w-52 rounded-[6px]" />
      </div>

      <Skeleton className="h-[72px] w-full rounded-[8px]" />

      <div className="flex flex-col">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="flex min-h-[46px] items-center justify-between border-b border-border-subtle py-2.5"
          >
            <Skeleton className="h-4 w-24 rounded-[6px]" />
            <Skeleton className="h-4 w-32 rounded-[6px]" />
          </div>
        ))}
      </div>
    </div>
  )
}
