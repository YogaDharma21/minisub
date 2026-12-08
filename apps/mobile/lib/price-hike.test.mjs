import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { calculatePriceHike } from "./price-hike.ts"

describe("calculatePriceHike", () => {
  it("returns false and 0 when subscription is null or undefined", () => {
    assert.deepEqual(calculatePriceHike(null), {
      hasPriceHike: false,
      priceHikeDiff: 0,
    })
    assert.deepEqual(calculatePriceHike(undefined), {
      hasPriceHike: false,
      priceHikeDiff: 0,
    })
  })

  it("returns false and 0 when priceHistory is missing, empty, or has a single entry", () => {
    assert.deepEqual(calculatePriceHike({ price: 100, currency: "USD" }), {
      hasPriceHike: false,
      priceHikeDiff: 0,
    })
    assert.deepEqual(
      calculatePriceHike({ price: 100, currency: "USD", priceHistory: [] }),
      {
        hasPriceHike: false,
        priceHikeDiff: 0,
      }
    )
    assert.deepEqual(
      calculatePriceHike({
        price: 150,
        currency: "USD",
        priceHistory: [{ price: 100, currency: "USD", changedAt: "2026-01-01" }],
      }),
      {
        hasPriceHike: false,
        priceHikeDiff: 0,
      }
    )
  })

  it("returns false and 0 when original price is zero or negative", () => {
    assert.deepEqual(
      calculatePriceHike({
        price: 15,
        currency: "USD",
        priceHistory: [
          { price: 0, currency: "USD", changedAt: "2026-01-01" },
          { price: 15, currency: "USD", changedAt: "2026-02-01" },
        ],
      }),
      {
        hasPriceHike: false,
        priceHikeDiff: 0,
      }
    )
  })

  it("returns false and 0 on currency mismatch", () => {
    assert.deepEqual(
      calculatePriceHike({
        price: 150000,
        currency: "IDR",
        priceHistory: [
          { price: 10, currency: "USD", changedAt: "2026-01-01" },
          { price: 150000, currency: "IDR", changedAt: "2026-02-01" },
        ],
      }),
      {
        hasPriceHike: false,
        priceHikeDiff: 0,
      }
    )
  })

  it("returns false and 0 when price dropped or stayed the same", () => {
    assert.deepEqual(
      calculatePriceHike({
        price: 80,
        currency: "USD",
        priceHistory: [
          { price: 100, currency: "USD", changedAt: "2026-01-01" },
          { price: 80, currency: "USD", changedAt: "2026-02-01" },
        ],
      }),
      {
        hasPriceHike: false,
        priceHikeDiff: 0,
      }
    )
    assert.deepEqual(
      calculatePriceHike({
        price: 100,
        currency: "USD",
        priceHistory: [
          { price: 100, currency: "USD", changedAt: "2026-01-01" },
          { price: 100, currency: "USD", changedAt: "2026-02-01" },
        ],
      }),
      {
        hasPriceHike: false,
        priceHikeDiff: 0,
      }
    )
  })

  it("calculates rounded integer percentage increase when price hiked", () => {
    assert.deepEqual(
      calculatePriceHike({
        price: 112,
        currency: "USD",
        priceHistory: [
          { price: 100, currency: "USD", changedAt: "2026-01-01" },
          { price: 112, currency: "USD", changedAt: "2026-03-01" },
        ],
      }),
      {
        hasPriceHike: true,
        priceHikeDiff: 12,
      }
    )

    assert.deepEqual(
      calculatePriceHike({
        price: 19.99,
        currency: "USD",
        priceHistory: [
          { price: 14.99, currency: "USD", changedAt: "2026-01-01" },
          { price: 17.99, currency: "USD", changedAt: "2026-02-01" },
          { price: 19.99, currency: "USD", changedAt: "2026-03-01" },
        ],
      }),
      {
        hasPriceHike: true,
        priceHikeDiff: 33,
      }
    )
  })
})
