import { describe, it } from "node:test"
import assert from "node:assert/strict"
import {
  formatBackupFilename,
  parseAndNormalizeBackup,
  serializeBackupPayload,
} from "./backup.ts"

const EXPECTED_ERROR =
  "Unrecognized backup format. Expected MiniSub v1, v2, or v3 JSON."

describe("parseAndNormalizeBackup", () => {
  it("parses v1 subscription array and JSON string", () => {
    const v1Data = [
      { name: "Netflix", price: 15, currency: "USD", cycle: "monthly" },
      { name: "Spotify", price: 10, currency: "USD", cycle: "monthly" },
    ]
    const parsed = parseAndNormalizeBackup(v1Data)

    assert.strictEqual(parsed.version, 1)
    assert.strictEqual(parsed.exportedAt, undefined)
    assert.strictEqual(parsed.data.subscriptions.length, 2)
    assert.strictEqual(parsed.data.paymentMethods.length, 0)
    assert.strictEqual(parsed.data.payments.length, 0)
    assert.strictEqual(parsed.data.userSettings, null)
    assert.strictEqual(parsed.data.accounts.length, 0)
    assert.strictEqual(parsed.data.transactions.length, 0)
    assert.strictEqual(parsed.data.budgets.length, 0)
    assert.strictEqual(parsed.summary.totalRecords, 2)
    assert.strictEqual(parsed.summary.counts.subscriptions, 2)
    assert.strictEqual(parsed.summary.counts.userSettings, 0)

    const parsedString = parseAndNormalizeBackup(JSON.stringify(v1Data))
    assert.strictEqual(parsedString.version, 1)
    assert.strictEqual(parsedString.summary.totalRecords, 2)
  })

  it("parses v2 object with subscriptions and payments", () => {
    const v2Data = {
      exportedAt: "2026-01-01T00:00:00.000Z",
      subscriptions: [{ name: "GitHub", price: 4, currency: "USD" }],
      payments: [{ name: "GitHub", amount: 4, date: "2026-01-01" }],
    }
    const parsed = parseAndNormalizeBackup(v2Data)

    assert.strictEqual(parsed.version, 2)
    assert.strictEqual(parsed.exportedAt, "2026-01-01T00:00:00.000Z")
    assert.strictEqual(parsed.data.subscriptions.length, 1)
    assert.strictEqual(parsed.data.payments.length, 1)
    assert.strictEqual(parsed.data.paymentMethods.length, 0)
    assert.strictEqual(parsed.data.userSettings, null)
    assert.strictEqual(parsed.summary.totalRecords, 2)
    assert.strictEqual(parsed.summary.counts.subscriptions, 1)
    assert.strictEqual(parsed.summary.counts.payments, 1)
  })

  it("parses standard full v3 backup with array userSettings", () => {
    const v3Data = {
      version: 3,
      exportedAt: "2026-11-04T12:00:00.000Z",
      data: {
        subscriptions: [{ name: "AWS", price: 50 }],
        paymentMethods: [{ name: "Visa", last4: "4242" }],
        payments: [{ name: "AWS", amount: 50 }],
        userSettings: [{ primaryCurrency: "IDR", reminderDays: 5 }],
        accounts: [{ name: "Main Bank", balance: 1000 }],
        transactions: [{ amount: 50, type: "expense" }],
        budgets: [{ category: "Cloud", amount: 100 }],
      },
    }
    const parsed = parseAndNormalizeBackup(v3Data)

    assert.strictEqual(parsed.version, 3)
    assert.strictEqual(parsed.exportedAt, "2026-11-04T12:00:00.000Z")
    assert.strictEqual(parsed.data.subscriptions.length, 1)
    assert.strictEqual(parsed.data.paymentMethods.length, 1)
    assert.strictEqual(parsed.data.payments.length, 1)
    assert.deepStrictEqual(parsed.data.userSettings, {
      primaryCurrency: "IDR",
      reminderDays: 5,
    })
    assert.strictEqual(parsed.data.accounts.length, 1)
    assert.strictEqual(parsed.data.transactions.length, 1)
    assert.strictEqual(parsed.data.budgets.length, 1)
    assert.strictEqual(parsed.summary.counts.subscriptions, 1)
    assert.strictEqual(parsed.summary.counts.userSettings, 1)
    assert.strictEqual(parsed.summary.totalRecords, 7)
  })

  it("parses v3 backup with single userSettings object", () => {
    const v3SingleSettings = {
      version: 3,
      data: {
        subscriptions: [],
        paymentMethods: [],
        payments: [],
        userSettings: { primaryCurrency: "EUR" },
        accounts: [],
        transactions: [],
        budgets: [],
      },
    }
    const parsed = parseAndNormalizeBackup(v3SingleSettings)

    assert.strictEqual(parsed.version, 3)
    assert.deepStrictEqual(parsed.data.userSettings, { primaryCurrency: "EUR" })
    assert.strictEqual(parsed.summary.counts.userSettings, 1)
    assert.strictEqual(parsed.summary.totalRecords, 1)
  })

  it("parses v3 backup with empty userSettings array as null", () => {
    const parsed = parseAndNormalizeBackup({
      version: 3,
      data: {
        subscriptions: [{ name: "Linear", price: 8 }],
        userSettings: [],
      },
    })

    assert.strictEqual(parsed.version, 3)
    assert.strictEqual(parsed.data.userSettings, null)
    assert.strictEqual(parsed.summary.counts.userSettings, 0)
    assert.strictEqual(parsed.summary.totalRecords, 1)
  })

  it("accepts empty valid v1, v2, and v3 backups", () => {
    const emptyV1 = parseAndNormalizeBackup([])
    assert.strictEqual(emptyV1.version, 1)
    assert.strictEqual(emptyV1.summary.totalRecords, 0)

    const emptyV2 = parseAndNormalizeBackup({ subscriptions: [] })
    assert.strictEqual(emptyV2.version, 2)
    assert.strictEqual(emptyV2.summary.totalRecords, 0)

    const emptyV3 = parseAndNormalizeBackup({ version: 3, data: {} })
    assert.strictEqual(emptyV3.version, 3)
    assert.strictEqual(emptyV3.summary.totalRecords, 0)
  })

  it("throws expected error on invalid payloads", () => {
    const invalidPayloads = [
      null,
      undefined,
      123,
      {},
      { random: "data" },
      "{ invalid json",
      [1, 2, 3],
      { subscriptions: "not an array" },
      { subscriptions: [], payments: [42] },
      { version: 3, data: "string" },
      { version: 3, data: { unrelated: "data" } },
      { version: 3, data: { accounts: ["bad"] } },
    ]

    for (const payload of invalidPayloads) {
      assert.throws(() => parseAndNormalizeBackup(payload), {
        message: EXPECTED_ERROR,
      })
    }
  })
})

describe("formatBackupFilename", () => {
  it("formats provided Date into minisub-backup-YYYY-MM-DD.json", () => {
    const filename = formatBackupFilename(new Date("2026-11-04T23:59:59.000Z"))
    assert.strictEqual(filename, "minisub-backup-2026-11-04.json")
  })

  it("uses current date when no argument is provided", () => {
    const filename = formatBackupFilename()
    assert.match(filename, /^minisub-backup-\d{4}-\d{2}-\d{2}\.json$/)
  })
})

describe("serializeBackupPayload", () => {
  it("formats non-string payloads as indented JSON", () => {
    const payload = { version: 3, data: { subscriptions: [{ name: "AWS" }] } }
    assert.strictEqual(
      serializeBackupPayload(payload),
      JSON.stringify(payload, null, 2)
    )
  })

  it("returns string payloads untouched", () => {
    const raw = '{"version":3,"data":{}}'
    assert.strictEqual(serializeBackupPayload(raw), raw)
  })
})
