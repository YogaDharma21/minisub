export interface ReconciliationAccountRef {
  _id: string
  name: string
  balance: number
  currency: string
  icon?: string
  color?: string
}

export interface ReconciliationResult {
  isValid: boolean
  actual: number
  delta: number
  hasDiscrepancy: boolean
  direction: "income" | "expense"
  absAmount: number
}

export interface ReconciliationPayload {
  type: "income" | "expense"
  amount: number
  currency: string
  category: "Adjustment"
  date: string
  note: string
  accountId: string
}

const ZERO_EPSILON = 0.000001
const DEFAULT_NOTE = "Reconciliation adjustment"

/**
 * Computes balance reconciliation state from recorded balance and raw user input.
 */
export function computeReconciliation(
  recordedBalance: number,
  actualInput: string
): ReconciliationResult {
  const trimmed = actualInput.trim()
  const parsedActual = trimmed === "" ? Number.NaN : Number(trimmed)
  const isValid = Number.isFinite(parsedActual)
  const actual = isValid ? parsedActual : 0
  const rawDelta = isValid ? actual - recordedBalance : 0
  const roundedDelta = Math.round(rawDelta * 100) / 100
  const delta = Math.abs(roundedDelta) < ZERO_EPSILON ? 0 : roundedDelta
  const hasDiscrepancy = isValid && delta !== 0
  const direction: "income" | "expense" = delta >= 0 ? "income" : "expense"
  const absAmount = Math.abs(delta)

  return {
    isValid,
    actual,
    delta,
    hasDiscrepancy,
    direction,
    absAmount,
  }
}

/**
 * Builds the `transactions.create` mutation payload for a reconciliation adjustment.
 */
export function buildReconciliationPayload(
  account: ReconciliationAccountRef,
  delta: number,
  note: string,
  date: string
): ReconciliationPayload {
  return {
    type: delta > 0 ? "income" : "expense",
    amount: Math.abs(delta),
    currency: account.currency,
    category: "Adjustment",
    date,
    note: note.trim() || DEFAULT_NOTE,
    accountId: account._id,
  }
}
