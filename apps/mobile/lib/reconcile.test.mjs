import { describe, it } from "node:test"
import assert from "node:assert/strict"
import {
  buildReconciliationPayload,
  computeReconciliation,
} from "./reconcile.ts"

describe("computeReconciliation", () => {
  it("computes positive delta as income", () => {
    const result = computeReconciliation(1000, " 1250.5 ")
    assert.deepEqual(result, {
      isValid: true,
      actual: 1250.5,
      delta: 250.5,
      hasDiscrepancy: true,
      direction: "income",
      absAmount: 250.5,
    })
  })

  it("computes negative delta as expense", () => {
    const result = computeReconciliation(500, "425.75")
    assert.deepEqual(result, {
      isValid: true,
      actual: 425.75,
      delta: -74.25,
      hasDiscrepancy: true,
      direction: "expense",
      absAmount: 74.25,
    })
  })

  it("returns zero discrepancy for matching balance and floating-point epsilon", () => {
    const exactMatch = computeReconciliation(123.45, "123.45")
    assert.deepEqual(exactMatch, {
      isValid: true,
      actual: 123.45,
      delta: 0,
      hasDiscrepancy: false,
      direction: "income",
      absAmount: 0,
    })

    // 0.1 + 0.2 = 0.30000000000000004 in IEEE 754
    const floatEpsilon = computeReconciliation(0.1 + 0.2, "0.3")
    assert.equal(Object.is(floatEpsilon.delta, 0), true)
    assert.deepEqual(floatEpsilon, {
      isValid: true,
      actual: 0.3,
      delta: 0,
      hasDiscrepancy: false,
      direction: "income",
      absAmount: 0,
    })

    // Sub-cent difference rounds to 0 and clamps -0 to +0
    const subCent = computeReconciliation(100, "99.996")
    assert.equal(Object.is(subCent.delta, 0), true)
    assert.equal(subCent.hasDiscrepancy, false)
  })

  it("handles negative recorded and actual balances", () => {
    const lessDebt = computeReconciliation(-500, "-350.25")
    assert.deepEqual(lessDebt, {
      isValid: true,
      actual: -350.25,
      delta: 149.75,
      hasDiscrepancy: true,
      direction: "income",
      absAmount: 149.75,
    })

    const moreDebt = computeReconciliation(-200, "-320.1")
    assert.deepEqual(moreDebt, {
      isValid: true,
      actual: -320.1,
      delta: -120.1,
      hasDiscrepancy: true,
      direction: "expense",
      absAmount: 120.1,
    })

    const matchingNegative = computeReconciliation(-150.5, "-150.5")
    assert.deepEqual(matchingNegative, {
      isValid: true,
      actual: -150.5,
      delta: 0,
      hasDiscrepancy: false,
      direction: "income",
      absAmount: 0,
    })
  })

  it("rejects empty, NaN, Infinity, and partial-numeric inputs", () => {
    const invalidInputs = [
      "",
      "   ",
      "NaN",
      "Infinity",
      "-Infinity",
      "12abc",
      "abc12",
      "$100",
      "12.34.56",
    ]

    for (const input of invalidInputs) {
      const result = computeReconciliation(250, input)
      assert.deepEqual(
        result,
        {
          isValid: false,
          actual: 0,
          delta: 0,
          hasDiscrepancy: false,
          direction: "income",
          absAmount: 0,
        },
        `Expected invalid result for input: ${JSON.stringify(input)}`
      )
    }
  })

  it("rounds deltas to 2 decimal places", () => {
    const result = computeReconciliation(10.001, "20.006")
    assert.equal(result.delta, 10.01)
    assert.equal(result.absAmount, 10.01)
  })
})

describe("buildReconciliationPayload", () => {
  const account = {
    _id: "acct_123",
    name: "Main Checking",
    balance: 1000,
    currency: "USD",
    icon: "Landmark",
    color: "#22c55e",
  }

  it("builds income payload with trimmed custom note", () => {
    const payload = buildReconciliationPayload(
      account,
      45.67,
      "  Interest credit  ",
      "2026-12-06"
    )
    assert.deepEqual(payload, {
      type: "income",
      amount: 45.67,
      currency: "USD",
      category: "Adjustment",
      date: "2026-12-06",
      note: "Interest credit",
      accountId: "acct_123",
    })
  })

  it("builds expense payload with default fallback note when blank", () => {
    const payload = buildReconciliationPayload(
      account,
      -89.12,
      "   ",
      "2026-12-06"
    )
    assert.deepEqual(payload, {
      type: "expense",
      amount: 89.12,
      currency: "USD",
      category: "Adjustment",
      date: "2026-12-06",
      note: "Reconciliation adjustment",
      accountId: "acct_123",
    })
  })
})
