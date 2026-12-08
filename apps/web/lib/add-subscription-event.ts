export const OPEN_ADD_SUBSCRIPTION_EVENT = "minisub_open_add_subscription"

export function openAddSubscriptionSheet() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_ADD_SUBSCRIPTION_EVENT))
  }
}
