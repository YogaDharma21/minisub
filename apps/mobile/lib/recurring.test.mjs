import { describe, it } from "node:test"
import assert from "node:assert/strict"
import {
  FREQUENCY_OPTIONS,
  RECURRING_FREQUENCIES,
  computeRecurringTotals,
  filterAndSortRecurring,
  formatFrequencyLabel,
  monthlyMultiplier,
  validateRecurringInput,
} from "./recurring.ts"

function makeRule(overrides = {}) {
  return {
    _id: "rec_1",
    name: "Apartment Rent",
    type: "expense",
    amount: 1000,
    currency: "USD",
    category: "housing",
    frequency: "monthly",
    startDate: "2026-01-01",
    nextDueDate: "2026-02-01",
    isActive: true,
    ...overrides,
  }
}

function makeValidationInput(overrides = {}) {
  return {
    name: "Salary",
    type: "income",
    amount: "5000",
    frequency: "monthly",
    startDate: "2026-01-01",
    nextDueDate: "2026-02-01",
    ...overrides,
  }
}

const sampleRates = {
  USD: 1,
  EUR: 0.9,
  IDR: 16200,
}

function testConvert(amount, fromCurrency, toCurrency, rates) {
  if (fromCurrency === toCurrency) return amount
  const fromRate = rates[fromCurrency] ?? 1
  const toRate = rates[toCurrency] ?? 1
  return (amount / fromRate) * toRate
}

describe("constants", () => {
  it("exposes expected frequencies and options", () => {
    assert.deepEqual(RECURRING_FREQUENCIES, [
      "daily",
      "weekly",
      "bi-weekly",
      "monthly",
      "yearly",
    ])
    assert.deepEqual(FREQUENCY_OPTIONS, [
      { value: "daily", label: "Daily" },
      { value: "weekly", label: "Weekly" },
      { value: "bi-weekly", label: "Bi-weekly" },
      { value: "monthly", label: "Monthly" },
      { value: "yearly", label: "Yearly" },
    ])
  })
})

describe("monthlyMultiplier", () => {
  it("returns exact multipliers for known frequencies", () => {
    assert.equal(monthlyMultiplier("daily"), 30)
    assert.equal(monthlyMultiplier("weekly"), 52 / 12)
    assert.equal(monthlyMultiplier("bi-weekly"), 26 / 12)
    assert.equal(monthlyMultiplier("monthly"), 1)
    assert.equal(monthlyMultiplier("yearly"), 1 / 12)
  })

  it("handles case differences and falls back to 1 for unknown values", () => {
    assert.equal(monthlyMultiplier("DAILY"), 30)
    assert.equal(monthlyMultiplier("quarterly"), 1)
    assert.equal(monthlyMultiplier(""), 1)
  })
})

describe("formatFrequencyLabel", () => {
  it("formats all supported frequencies", () => {
    assert.equal(formatFrequencyLabel("daily"), "Daily")
    assert.equal(formatFrequencyLabel("weekly"), "Weekly")
    assert.equal(formatFrequencyLabel("bi-weekly"), "Bi-weekly")
    assert.equal(formatFrequencyLabel("monthly"), "Monthly")
    assert.equal(formatFrequencyLabel("yearly"), "Yearly")
  })

  it("handles unknown and empty frequencies safely", () => {
    assert.equal(formatFrequencyLabel("quarterly"), "Quarterly")
    assert.equal(formatFrequencyLabel(""), "")
  })
})

describe("computeRecurringTotals", () => {
  it("returns zero totals for an empty rule list", () => {
    const totals = computeRecurringTotals([], "USD", sampleRates, testConvert)
    assert.deepEqual(totals, {
      monthlyInflow: 0,
      monthlyCommitment: 0,
      netMonthly: 0,
      activeCount: 0,
      totalCount: 0,
    })
  })

  it("normalizes frequencies, converts currencies, and ignores paused and transfer rules for totals", () => {
    const rules = [
      makeRule({
        _id: "inc_monthly",
        name: "Salary",
        type: "income",
        amount: 3000,
        currency: "USD",
        frequency: "monthly",
        isActive: true,
      }),
      makeRule({
        _id: "inc_weekly_eur",
        name: "Consulting",
        type: "income",
        amount: 90,
        currency: "EUR", // 90 EUR = 100 USD
        frequency: "weekly",
        isActive: true,
      }),
      makeRule({
        _id: "exp_daily",
        name: "Coffee",
        type: "expense",
        amount: 5,
        currency: "USD",
        frequency: "daily", // 5 * 30 = 150
        isActive: true,
      }),
      makeRule({
        _id: "exp_yearly",
        name: "Insurance",
        type: "expense",
        amount: 1200,
        currency: "USD",
        frequency: "yearly", // 1200 / 12 = 100
        isActive: true,
      }),
      makeRule({
        _id: "exp_paused",
        name: "Paused Gym",
        type: "expense",
        amount: 500,
        currency: "USD",
        frequency: "monthly",
        isActive: false,
      }),
      makeRule({
        _id: "tr_active",
        name: "Savings Sweep",
        type: "transfer",
        amount: 800,
        currency: "USD",
        frequency: "monthly",
        isActive: true,
      }),
    ]

    const totals = computeRecurringTotals(rules, "USD", sampleRates, testConvert)
    const expectedInflow = 3000 + 100 * (52 / 12)
    const expectedCommitment = 150 + 100

    assert.equal(totals.activeCount, 5)
    assert.equal(totals.totalCount, 6)
    assert.ok(Math.abs(totals.monthlyInflow - expectedInflow) < 1e-9)
    assert.ok(Math.abs(totals.monthlyCommitment - expectedCommitment) < 1e-9)
    assert.ok(
      Math.abs(totals.netMonthly - (expectedInflow - expectedCommitment)) < 1e-9
    )
  })
})

describe("filterAndSortRecurring", () => {
  const categoryLabels = {
    housing: "Housing & Rent",
    salary: "Salary",
    food: "Food & Dining",
    transfer: "Transfer",
  }
  const labelFn = (cat) => categoryLabels[cat] ?? cat

  const rules = [
    makeRule({
      _id: "r1",
      name: "Rent",
      type: "expense",
      category: "housing",
      frequency: "monthly",
      nextDueDate: "2026-03-01",
      note: "Downtown loft",
    }),
    makeRule({
      _id: "r2",
      name: "Paycheck",
      type: "income",
      category: "salary",
      frequency: "bi-weekly",
      nextDueDate: "2026-02-15",
      note: "Acme Corp",
    }),
    makeRule({
      _id: "r3",
      name: "Savings Auto",
      type: "transfer",
      category: "transfer",
      frequency: "weekly",
      nextDueDate: "2026-02-10",
    }),
    makeRule({
      _id: "r4",
      name: "Lunch Plan",
      type: "expense",
      category: "food",
      frequency: "daily",
      nextDueDate: "2026-02-05",
      note: "Office canteen",
    }),
  ]

  it("sorts ascending by nextDueDate without mutating input", () => {
    const originalIds = rules.map((r) => r._id)
    const sorted = filterAndSortRecurring(rules, "all", "", labelFn)
    assert.deepEqual(
      sorted.map((r) => r._id),
      ["r4", "r3", "r2", "r1"]
    )
    assert.deepEqual(
      rules.map((r) => r._id),
      originalIds
    )
  })

  it("filters by transaction type", () => {
    assert.deepEqual(
      filterAndSortRecurring(rules, "expense", "", labelFn).map((r) => r._id),
      ["r4", "r1"]
    )
    assert.deepEqual(
      filterAndSortRecurring(rules, "income", "", labelFn).map((r) => r._id),
      ["r2"]
    )
    assert.deepEqual(
      filterAndSortRecurring(rules, "transfer", "", labelFn).map((r) => r._id),
      ["r3"]
    )
  })

  it("matches search query across name, note, category label, category key, frequency, and nextDueDate", () => {
    assert.deepEqual(
      filterAndSortRecurring(rules, "all", "  acme ", labelFn).map((r) => r._id),
      ["r2"]
    )
    assert.deepEqual(
      filterAndSortRecurring(rules, "all", "Dining", labelFn).map((r) => r._id),
      ["r4"]
    )
    assert.deepEqual(
      filterAndSortRecurring(rules, "all", "housing", labelFn).map((r) => r._id),
      ["r1"]
    )
    assert.deepEqual(
      filterAndSortRecurring(rules, "all", "bi-weekly", labelFn).map((r) => r._id),
      ["r2"]
    )
    assert.deepEqual(
      filterAndSortRecurring(rules, "all", "2026-02-10", labelFn).map((r) => r._id),
      ["r3"]
    )
    assert.deepEqual(
      filterAndSortRecurring(rules, "expense", "savings", labelFn),
      []
    )
  })
})

describe("validateRecurringInput", () => {
  it("accepts valid expense, income, and transfer inputs", () => {
    assert.deepEqual(
      validateRecurringInput(makeValidationInput({ amount: " 42.50 " })),
      { valid: true, parsedAmount: 42.5 }
    )
    assert.deepEqual(
      validateRecurringInput(makeValidationInput({ amount: 120 })),
      { valid: true, parsedAmount: 120 }
    )
    assert.deepEqual(
      validateRecurringInput(
        makeValidationInput({
          type: "transfer",
          accountId: "acc_1",
          toAccountId: "acc_2",
        })
      ),
      { valid: true, parsedAmount: 5000 }
    )
  })

  it("rejects empty or whitespace-only name", () => {
    const emptyRes = validateRecurringInput(makeValidationInput({ name: "" }))
    assert.equal(emptyRes.valid, false)
    const spaceRes = validateRecurringInput(makeValidationInput({ name: "   " }))
    assert.equal(spaceRes.valid, false)
  })

  it("rejects invalid transaction types", () => {
    const res = validateRecurringInput(makeValidationInput({ type: "refund" }))
    assert.equal(res.valid, false)
  })

  it("rejects non-positive, non-numeric, or non-finite amounts", () => {
    for (const badAmount of ["", "   ", "0", "-10", "12abc", "NaN", "Infinity", 0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const res = validateRecurringInput(makeValidationInput({ amount: badAmount }))
      assert.equal(res.valid, false, `Expected failure for amount: ${String(badAmount)}`)
    }
  })

  it("rejects invalid frequency", () => {
    const res = validateRecurringInput(
      makeValidationInput({ frequency: "quarterly" })
    )
    assert.equal(res.valid, false)
  })

  it("rejects malformed or impossible YYYY-MM-DD dates", () => {
    for (const badDate of ["", "2026-1-1", "2026/01/01", "2026-02-30", "2026-13-01"]) {
      const badStart = validateRecurringInput(
        makeValidationInput({ startDate: badDate })
      )
      assert.equal(badStart.valid, false, `Expected startDate failure for: ${badDate}`)

      const badDue = validateRecurringInput(
        makeValidationInput({ nextDueDate: badDate })
      )
      assert.equal(badDue.valid, false, `Expected nextDueDate failure for: ${badDate}`)
    }
  })

  it("requires distinct accountId and toAccountId for transfer rules", () => {
    const missingSource = validateRecurringInput(
      makeValidationInput({ type: "transfer", accountId: "", toAccountId: "acc_2" })
    )
    assert.equal(missingSource.valid, false)

    const missingDest = validateRecurringInput(
      makeValidationInput({ type: "transfer", accountId: "acc_1", toAccountId: "" })
    )
    assert.equal(missingDest.valid, false)

    const sameAccount = validateRecurringInput(
      makeValidationInput({
        type: "transfer",
        accountId: "acc_1",
        toAccountId: "acc_1",
      })
    )
    assert.equal(sameAccount.valid, false)
  })
})
