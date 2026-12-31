import { describe, expect, it } from "vitest"

import * as CBOR from "../src/CBOR.js"
import * as Transaction from "../src/Transaction.js"

// "\uFEFFA": a byte order mark followed by "A"
const TEXT_HEX = "64efbbbf41"

describe("CBOR text that starts with a byte order mark", () => {
  it.each([
    ["definite", TEXT_HEX, "\uFEFFA"],
    ["indefinite", `7f${TEXT_HEX}${TEXT_HEX}ff`, "\uFEFFA\uFEFFA"],
    ["only a byte order mark", "63efbbbf", "\uFEFF"]
  ])("keeps it when decoding: %s", (_, hex, text) => {
    expect(CBOR.fromCBORHex(hex)).toBe(text)
  })

  it("round-trips byte for byte", () => {
    expect(CBOR.toCBORHex(CBOR.fromCBORHex(TEXT_HEX))).toBe(TEXT_HEX)
  })

  it("still rejects invalid UTF-8", () => {
    expect(() => CBOR.fromCBORHex("61ff")).toThrow()
  })

  it("round-trips transaction metadata byte for byte", () => {
    const body = `a300d9010281825820${"00".repeat(32)}0001800200`
    const hex = `84${body}a0f5a100${TEXT_HEX}`

    expect(Transaction.toCBORHex(Transaction.fromCBORHex(hex))).toBe(hex)
  })
})
