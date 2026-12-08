export const RECURRING_FREQUENCIES = [
  "daily",
  "weekly",
  "bi-weekly",
  "monthly",
  "yearly",
] as const

export type RecurringFrequency = (typeof RECURRING_FREQUENCIES)[number]

export type RecurringTypeFilter = "all" | "expense" | "income" | "transfer"

export const FREQUENCY_OPTIONS: readonly {
  value: RecurringFrequency
  label: string
}[] = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "bi-weekly", label: "Bi-weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
]

const MONTHLY_MULTIPLIERS: Record<string, number> = {
  daily: 30,
  weekly: 52 / 12,
  "bi-weekly": 26 / 12,
  monthly: 1,
  yearly: 1 / 12,
}

const FREQUENCY_LABELS: Record<string, string> = {
  daily: "Daily",
  weekly: "Weekly",
  "bi-weekly": "Bi-weekly",
  monthly: "Monthly",
  yearly: "Yearly",
}

const VALID_TYPES = ["expense", "income", "transfer"] as const

export interface RecurringTransactionDoc {
  _id: string
  _creationTime?: number
  userId?: string
  name: string
  type: string
  amount: number
  currency: string
  category: string
  frequency: string
  startDate: string
  nextDueDate: string
  endDate?: string
  accountId?: string
  toAccountId?: string
  isActive: boolean
  note?: string
  icon?: string
  color?: string
  lastProcessedDate?: string
}

export interface RecurringTotals {
  monthlyInflow: number
  monthlyCommitment: number
  netMonthly: number
  activeCount: number
  totalCount: number
}

export interface RecurringValidationInput {
  name: string
  type: string
  amount: string | number
  frequency: string
  startDate: string
  nextDueDate: string
  accountId?: string
  toAccountId?: string
}

export type RecurringValidationResult =
  | { valid: true; parsedAmount: number }
  | { valid: false; error: string }

export type CurrencyConvertFn = (
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  rates: Record<string, number>
) => number

export function monthlyMultiplier(frequency: string): number {
  const key = frequency.toLowerCase()
  return MONTHLY_MULTIPLIERS[key] ?? 1
}

export function formatFrequencyLabel(frequency: string): string {
  const key = frequency.toLowerCase()
  if (FREQUENCY_LABELS[key]) {
    return FREQUENCY_LABELS[key]
  }
  if (!frequency) return ""
  return frequency.charAt(0).toUpperCase() + frequency.slice(1)
}

export function computeRecurringTotals(
  rules: readonly RecurringTransactionDoc[],
  primaryCurrency: string,
  rates: Record<string, number>,
  convertFn: CurrencyConvertFn
): RecurringTotals {
  let monthlyInflow = 0
  let monthlyCommitment = 0
  let activeCount = 0

  for (const rule of rules) {
    if (!rule.isActive) continue
    activeCount += 1

    if (rule.type !== "income" && rule.type !== "expense") continue

    const converted = convertFn(rule.amount, rule.currency, primaryCurrency, rates)
    const monthlyAmount = converted * monthlyMultiplier(rule.frequency)

    if (rule.type === "income") {
      monthlyInflow += monthlyAmount
    } else {
      monthlyCommitment += monthlyAmount
    }
  }

  return {
    monthlyInflow,
    monthlyCommitment,
    netMonthly: monthlyInflow - monthlyCommitment,
    activeCount,
    totalCount: rules.length,
  }
}

export function filterAndSortRecurring(
  rules: readonly RecurringTransactionDoc[],
  typeFilter: RecurringTypeFilter,
  query: string,
  categoryLabelFn: (category: string) => string
): RecurringTransactionDoc[] {
  const normalizedQuery = query.trim().toLowerCase()

  return rules
    .filter((rule) => {
      if (typeFilter !== "all" && rule.type !== typeFilter) {
        return false
      }
      if (!normalizedQuery) return true

      const searchableFields = [
        rule.name,
        rule.note ?? "",
        categoryLabelFn(rule.category),
        rule.category,
        rule.frequency,
        rule.nextDueDate,
      ]

      return searchableFields.some((field) =>
        field.toLowerCase().includes(normalizedQuery)
      )
    })
    .slice()
    .sort((a, b) => {
      if (a.nextDueDate < b.nextDueDate) return -1
      if (a.nextDueDate > b.nextDueDate) return 1
      return 0
    })
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split("-").map(Number)
  if (month < 1 || month > 12 || day < 1 || day > 31) return false
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

export function validateRecurringInput(
  input: RecurringValidationInput
): RecurringValidationResult {
  if (!input.name || !input.name.trim()) {
    return { valid: false, error: "Name is required." }
  }

  if (!VALID_TYPES.includes(input.type as (typeof VALID_TYPES)[number])) {
    return { valid: false, error: "Invalid transaction type." }
  }

  let parsedAmount: number
  if (typeof input.amount === "number") {
    parsedAmount = input.amount
  } else {
    const trimmedAmount = input.amount.trim()
    if (!trimmedAmount) {
      return { valid: false, error: "Amount must be a positive number." }
    }
    parsedAmount = Number(trimmedAmount)
  }

  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    return { valid: false, error: "Amount must be a positive number." }
  }

  if (
    !RECURRING_FREQUENCIES.includes(input.frequency as RecurringFrequency)
  ) {
    return { valid: false, error: "Invalid frequency." }
  }

  if (!isValidIsoDate(input.startDate)) {
    return { valid: false, error: "Start date must be a valid YYYY-MM-DD date." }
  }

  if (!isValidIsoDate(input.nextDueDate)) {
    return { valid: false, error: "Next due date must be a valid YYYY-MM-DD date." }
  }

  if (input.type === "transfer") {
    const fromAccountId = input.accountId?.trim() ?? ""
    const toAccountId = input.toAccountId?.trim() ?? ""
    if (!fromAccountId || !toAccountId) {
      return {
        valid: false,
        error: "Source and destination accounts are required for transfers.",
      }
    }
    if (fromAccountId === toAccountId) {
      return {
        valid: false,
        error: "Source and destination accounts must be different.",
      }
    }
  }

  return { valid: true, parsedAmount }
}
