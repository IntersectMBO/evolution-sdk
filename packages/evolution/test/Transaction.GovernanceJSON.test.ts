import { describe, expect, it } from "vitest"

import * as Transaction from "../src/Transaction.js"

// Synthetic Conway CBOR. Use integers that would lose precision if converted through Number.
const aboveSafe = "1b0020000000000001" // 9007199254740993
const belowSafe = "3b0020000000000000" // -9007199254740993
const maxUint64 = "1bffffffffffffffff"
const rewardAccount = `581de0${"33".repeat(28)}`
const anchor = `8269${Buffer.from("https://x").toString("hex")}5820${"44".repeat(32)}`

// Empty inputs and outputs, zero fee and one governance field.
const txWith = (field: string) => `84a400d901028001800200${field}a0f5f6`

// Body key 20: a singleton proposal set, [deposit, reward_account, gov_action, anchor].
const proposal = (action: string) => txWith(`14d901028184${maxUint64}${rewardAccount}${action}${anchor}`)

const render = (cborHex: string): unknown => {
  const tx = Transaction.fromCBORHex(cborHex)
  const json = JSON.parse(JSON.stringify(tx))
  expect(JSON.parse(tx.toString())).toEqual(json)
  expect(`${tx}`).toBe(tx.toString())
  expect(Transaction.toCBORHex(tx)).toBe(cborHex)
  return json
}

describe("rendering decoded governance transactions", () => {
  it("prints a vote's action index as a decimal string", () => {
    // Body key 19: a DRep votes yes on action #7 without an anchor.
    const voter = `8202581c${"11".repeat(28)}`
    const actionId = `825820${"22".repeat(32)}07`
    const tx = txWith(`13a1${voter}a1${actionId}8201f6`)
    expect(render(tx)).toHaveProperty("body.votingProcedures.procedures.0.1.0.0.govActionIndex", "7")
  })

  it("prints a hard fork version including a zero minor version", () => {
    const json = render(proposal("8301f6820a00"))
    expect(json).toHaveProperty("body.proposalProcedures.procedures.0.deposit", "18446744073709551615")
    expect(json).toHaveProperty("body.proposalProcedures.procedures.0.governanceAction.protocolVersion.major", "10")
    expect(json).toHaveProperty("body.proposalProcedures.procedures.0.governanceAction.protocolVersion.minor", "0")
  })

  it("keeps a committee threshold exact above Number.MAX_SAFE_INTEGER", () => {
    // No members removed or added. The threshold is a tag 30 rational.
    const json = render(proposal(`8504f6d9010280a0d81e82${aboveSafe}${maxUint64}`))
    expect(json).toHaveProperty(
      "body.proposalProcedures.procedures.0.governanceAction.threshold",
      expect.objectContaining({
        numerator: "9007199254740993",
        denominator: "18446744073709551615"
      })
    )
  })

  it("prints optional parameters, execution units and signed cost model entries without rounding", () => {
    // Keys 0, 9, 18 and 20: fee coefficient, pledge influence, cost models and transaction execution limits.
    const costs = `a30081${aboveSafe}0181${belowSafe}028100`
    const update = `a4000009d81e82030212${costs}148200${aboveSafe}`
    const json = render(proposal(`8400f6${update}f6`))
    const path = "body.proposalProcedures.procedures.0.governanceAction.protocolParamUpdate"
    expect(json).toHaveProperty(`${path}.minfeeA`, "0")
    expect(json).not.toHaveProperty(`${path}.minfeeB`)
    expect(json).toHaveProperty(
      `${path}.poolPledgeInfluence`,
      expect.objectContaining({ numerator: "3", denominator: "2" })
    )
    expect(json).toHaveProperty(`${path}.maxTxExUnits`, { mem: "0", steps: "9007199254740993" })
    expect(json).toHaveProperty(`${path}.costModels.PlutusV1.costs`, ["9007199254740993"])
    expect(json).toHaveProperty(`${path}.costModels.PlutusV2.costs`, ["-9007199254740993"])
    expect(json).toHaveProperty(`${path}.costModels.PlutusV3.costs`, ["0"])
  })
})
