export interface SplitMember {
  name: string
  shareAmount: number
  isPaid?: boolean
}

export interface ReimbursementAccount {
  _id: string
  currency: string
}

export interface BuildReimbursementTransactionParams {
  amount: number
  subscriptionCurrency: string
  subscriptionId: string
  date: string
  note?: string
  selectedAccount?: ReimbursementAccount | null
  rates?: Record<string, number>
  convertFn?: (
    amount: number,
    fromCurrency: string,
    toCurrency: string,
    rates?: Record<string, number>
  ) => number
}

export interface ReimbursementTransactionPayload {
  type: "income"
  amount: number
  currency: string
  category: "other-income"
  date: string
  note?: string
  accountId?: string
  subscriptionId: string
  icon: "Plus"
  color: "#A7B3A2"
}

export const fallbackRates: Record<string, number> = {
  USD: 1,
  IDR: 16200.0,
}

export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  rates: Record<string, number> = fallbackRates
): number {
  if (!amount || isNaN(amount)) return 0
  const from = (fromCurrency || "USD").toUpperCase()
  const to = (toCurrency || "USD").toUpperCase()

  if (from === to) return amount

  const fromRate = rates[from] || fallbackRates[from] || 1
  const toRate = rates[to] || fallbackRates[to] || 1

  const amountInUSD = amount / fromRate
  return amountInUSD * toRate
}

export function buildReimbursementTransaction({
  amount,
  subscriptionCurrency,
  subscriptionId,
  date,
  note,
  selectedAccount,
  rates,
  convertFn,
}: BuildReimbursementTransactionParams): ReimbursementTransactionPayload {
  const hasAccount = Boolean(selectedAccount && selectedAccount._id)
  const subCurrency = (subscriptionCurrency || "USD").toUpperCase()
  const accountCurrency = selectedAccount?.currency
    ? selectedAccount.currency.toUpperCase()
    : subCurrency
  const isConverted = Boolean(
    hasAccount && selectedAccount && accountCurrency !== subCurrency
  )

  const converter = convertFn ?? convertCurrency
  const finalAmount =
    isConverted && selectedAccount
      ? Math.round(
          converter(amount, subscriptionCurrency, selectedAccount.currency, rates) *
            100
        ) / 100
      : amount

  const finalCurrency =
    isConverted && selectedAccount
      ? selectedAccount.currency
      : subscriptionCurrency

  const trimmedNote = note?.trim()

  return {
    type: "income",
    amount: finalAmount,
    currency: finalCurrency,
    category: "other-income",
    date,
    note: trimmedNote ? trimmedNote : undefined,
    accountId: hasAccount && selectedAccount ? selectedAccount._id : undefined,
    subscriptionId,
    icon: "Plus",
    color: "#A7B3A2",
  }
}

export function setSplitMemberPaid(
  splitMembers: readonly SplitMember[] | null | undefined,
  index: number,
  isPaid: boolean
): { name: string; shareAmount: number; isPaid: boolean }[] {
  if (!splitMembers || splitMembers.length === 0) return []
  return splitMembers.map((member, idx) => ({
    name: member.name,
    shareAmount: member.shareAmount,
    isPaid: idx === index ? Boolean(isPaid) : Boolean(member.isPaid),
  }))
}
