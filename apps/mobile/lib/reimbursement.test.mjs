import { describe, it } from "node:test"
import assert from "node:assert/strict"
import {
  buildReimbursementTransaction,
  setSplitMemberPaid,
} from "./reimbursement.ts"

describe("buildReimbursementTransaction", () => {
  it("builds a same-currency deposit payload with expected metadata", () => {
    const payload = buildReimbursementTransaction({
      amount: 15.5,
      subscriptionCurrency: "USD",
      subscriptionId: "sub_123",
      date: "2026-12-06",
      note: "  Alex share for Netflix  ",
      selectedAccount: { _id: "acc_1", currency: "USD" },
    })

    assert.deepEqual(payload, {
      type: "income",
      amount: 15.5,
      currency: "USD",
      category: "other-income",
      date: "2026-12-06",
      note: "Alex share for Netflix",
      accountId: "acc_1",
      subscriptionId: "sub_123",
      icon: "Plus",
      color: "#A7B3A2",
    })
  })

  it("converts cross-currency deposits and rounds to 2 decimals", () => {
    const payload = buildReimbursementTransaction({
      amount: 100000,
      subscriptionCurrency: "IDR",
      subscriptionId: "sub_456",
      date: "2026-12-06",
      note: "Budi share",
      selectedAccount: { _id: "acc_usd", currency: "USD" },
      rates: { USD: 1, IDR: 16200 },
    })

    assert.equal(payload.amount, 6.17)
    assert.equal(payload.currency, "USD")
    assert.equal(payload.accountId, "acc_usd")
    assert.equal(payload.category, "other-income")
    assert.equal(payload.icon, "Plus")
    assert.equal(payload.color, "#A7B3A2")
    assert.equal(payload.type, "income")

    const customPayload = buildReimbursementTransaction({
      amount: 10,
      subscriptionCurrency: "USD",
      subscriptionId: "sub_789",
      date: "2026-12-06",
      selectedAccount: { _id: "acc_eur", currency: "EUR" },
      convertFn: () => 9.126,
    })

    assert.equal(customPayload.amount, 9.13)
    assert.equal(customPayload.currency, "EUR")
  })

  it("falls back to subscription currency and undefined accountId when account is missing or empty", () => {
    const missingAccount = buildReimbursementTransaction({
      amount: 50000,
      subscriptionCurrency: "IDR",
      subscriptionId: "sub_1",
      date: "2026-12-06",
      note: "   ",
      selectedAccount: null,
    })

    assert.equal(missingAccount.amount, 50000)
    assert.equal(missingAccount.currency, "IDR")
    assert.equal(missingAccount.accountId, undefined)
    assert.equal(missingAccount.note, undefined)

    const emptyIdAccount = buildReimbursementTransaction({
      amount: 25,
      subscriptionCurrency: "USD",
      subscriptionId: "sub_2",
      date: "2026-12-06",
      selectedAccount: { _id: "", currency: "IDR" },
    })

    assert.equal(emptyIdAccount.amount, 25)
    assert.equal(emptyIdAccount.currency, "USD")
    assert.equal(emptyIdAccount.accountId, undefined)
  })
})

describe("setSplitMemberPaid", () => {
  it("returns a new array with explicit booleans without mutating input", () => {
    const original = [
      { name: "Alex", shareAmount: 5 },
      { name: "Sam", shareAmount: 5, isPaid: true },
    ]
    const snapshot = structuredClone(original)

    const updatedPaid = setSplitMemberPaid(original, 0, true)

    assert.deepEqual(original, snapshot)
    assert.notEqual(updatedPaid, original)
    assert.notEqual(updatedPaid[0], original[0])
    assert.deepEqual(updatedPaid, [
      { name: "Alex", shareAmount: 5, isPaid: true },
      { name: "Sam", shareAmount: 5, isPaid: true },
    ])

    const updatedUnpaid = setSplitMemberPaid(updatedPaid, 1, false)
    assert.deepEqual(updatedUnpaid, [
      { name: "Alex", shareAmount: 5, isPaid: true },
      { name: "Sam", shareAmount: 5, isPaid: false },
    ])
  })

  it("returns empty array when splitMembers is null or undefined", () => {
    assert.deepEqual(setSplitMemberPaid(null, 0, true), [])
    assert.deepEqual(setSplitMemberPaid(undefined, 0, false), [])
  })
})
