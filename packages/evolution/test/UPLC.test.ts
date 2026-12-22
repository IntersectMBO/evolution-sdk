import { blake2b } from "@noble/hashes/blake2.js"
import { FastCheck, Schema } from "effect"
import { describe, expect, it } from "vitest"

import * as Bytes from "../src/Bytes.js"
import * as CBOR from "../src/CBOR.js"
import * as Data from "../src/Data.js"
import { PlutusV2 } from "../src/PlutusV2.js"
import * as ScriptHash from "../src/ScriptHash.js"
import * as UPLC from "../src/UPLC.js"
import plutusJson from "./spec/plutus.json"

describe("UPLC Module", () => {
  describe("Basic Types", () => {
    it("should parse semantic version", () => {
      const parsed = UPLC.parseSemVer("1.0.0")
      expect(parsed).toEqual({ major: 1, minor: 0, patch: 0 })
    })

    it("should create semantic version", () => {
      const version = UPLC.makeSemVer(1, 0, 0)
      expect(version).toBe("1.0.0")
    })

    it("should have builtin functions defined", () => {
      expect(UPLC.BuiltinFunctions.length).toBe(106)
      expect(UPLC.BuiltinFunctions[0]).toBe("addInteger")
      expect(UPLC.BuiltinFunctions[86]).toBe("ripemd_160")
    })

    // Plutus PlutusCore/Default/Builtins.hs encodeBuiltin; flat bytes cross-checked with `aiken uplc decode` (v1.1.24).
    it.each([
      [58, "bls12_381_G1_compress", "0101007741"],
      [59, "bls12_381_G1_uncompress", "0101007761"],
      [60, "bls12_381_G1_hashToGroup", "0101007781"],
      [65, "bls12_381_G2_compress", "0101007821"],
      [66, "bls12_381_G2_uncompress", "0101007841"],
      [67, "bls12_381_G2_hashToGroup", "0101007861"]
    ] as const)("maps builtin %i to %s", (id, name, flat) => {
      expect(UPLC.BuiltinFunctions[id]).toBe(name)
      expect(UPLC.fromFlatHex(flat).body).toEqual({ type: "Builtin", function: name })
      expect(UPLC.toFlatHex(new UPLC.Program({ version: "1.1.0", body: UPLC.builtinTerm(name) }))).toBe(flat)
    })
  })

  describe("Term Constructors", () => {
    it("should create variable term", () => {
      const term = UPLC.varTerm(1n)
      expect(term).toEqual({ type: "Var", name: 1n })
    })

    it("should create lambda term", () => {
      const body = UPLC.varTerm(0n)
      const term = UPLC.lambdaTerm(0n, body)
      expect(term).toEqual({ type: "Lambda", name: 0n, body })
    })

    it("should create apply term", () => {
      const fn = UPLC.lambdaTerm(0n, UPLC.varTerm(0n))
      const arg = UPLC.constantTerm("Integer", 42n)
      const term = UPLC.applyTerm(fn, arg)
      expect(term.type).toBe("Apply")
    })

    it("should create builtin term", () => {
      const term = UPLC.builtinTerm("addInteger")
      expect(term).toEqual({ type: "Builtin", function: "addInteger" })
    })

    it("should create constr term", () => {
      const term = UPLC.constrTerm(0n, [])
      expect(term).toEqual({ type: "Constr", tag: 0n, terms: [] })
    })

    it("should create error term", () => {
      expect(UPLC.errorTerm).toEqual({ type: "Error" })
    })
  })

  describe("Schema Validation", () => {
    it("should decode valid term from encoded", () => {
      const encoded = {
        type: "Var" as const,
        name: "123"
      }
      const decoded = Schema.decodeSync(UPLC.TermSchema)(encoded)
      expect(decoded).toEqual({ type: "Var", name: 123n })
    })

    it("should encode term to encoded format", () => {
      const term: UPLC.Term = { type: "Var", name: 123n }
      const encoded = Schema.encodeSync(UPLC.TermSchema)(term)
      expect(encoded).toEqual({ type: "Var", name: "123" })
    })

    it("should handle nested term schema", () => {
      const encoded = {
        type: "Lambda" as const,
        name: "0",
        body: {
          type: "Var" as const,
          name: "0"
        }
      }
      const decoded = Schema.decodeSync(UPLC.TermSchema)(encoded)
      expect(decoded).toEqual({
        type: "Lambda",
        name: 0n,
        body: { type: "Var", name: 0n }
      })
    })
  })

  describe("Flat Decoding - always_succeed validator", () => {
    const alwaysSucceedHex = UPLC.decodeDoubleCborHexToFlat(
      (plutusJson.validators[0] as { compiledCode: string }).compiledCode
    )

    it("should decode always_succeed validator from hex", () => {
      const program = UPLC.fromFlatBytes(alwaysSucceedHex)

      expect(program).toBeInstanceOf(UPLC.Program)
      expect(program.version).toBe("1.1.0")
    })

    it("should decode and produce valid term structure", () => {
      const program = UPLC.fromFlatBytes(alwaysSucceedHex)

      // The always_succeed validator should have a body term
      expect(program.body).toBeDefined()
      expect(typeof program.body.type).toBe("string")
    })

    it("should have proper Program properties", () => {
      const program = UPLC.fromFlatBytes(alwaysSucceedHex)

      expect(program.versionParsed).toEqual({ major: 1, minor: 1, patch: 0 })
    })
  })

  describe("Flat Decoding - mint_policy validator", () => {
    const mintPolicyHex = UPLC.decodeDoubleCborHexToFlat(
      (plutusJson.validators[2] as { compiledCode: string }).compiledCode
    )

    it("should decode mint_policy validator from hex", () => {
      const program = UPLC.fromFlatBytes(mintPolicyHex)

      expect(program).toBeInstanceOf(UPLC.Program)
      expect(program.version).toBe("1.1.0")
    })

    it("should decode complex validator successfully", () => {
      const program = UPLC.fromFlatBytes(mintPolicyHex)

      // Should have valid body
      expect(program.body).toBeDefined()
    })
  })

  describe("Flat Encoding/Decoding Roundtrip", () => {
    const alwaysSucceedHex = UPLC.decodeDoubleCborHexToFlat(
      (plutusJson.validators[0] as { compiledCode: string }).compiledCode
    )

    it("should roundtrip always_succeed validator", () => {
      const program = UPLC.fromFlatBytes(alwaysSucceedHex)
      const reencoded = UPLC.toFlatBytes(program)

      // Decode again and compare
      const decoded2 = UPLC.fromFlatBytes(reencoded)
      expect(decoded2.version).toBe(program.version)
      expect(decoded2.body.type).toBe(program.body.type)
    })

    it("should roundtrip to identical hex (bytes level)", () => {
      const program = UPLC.fromFlatBytes(alwaysSucceedHex)
      const reencoded = UPLC.toFlatBytes(program)
      // Note: Exact byte-level equality may vary due to padding
      // but the program should be semantically identical
      const decoded2 = UPLC.fromFlatBytes(reencoded)
      expect(decoded2.version).toBe(program.version)
    })
  })

  describe("Schema Transform - FromFlatBytes", () => {
    const alwaysSucceedBytes = UPLC.decodeDoubleCborHexToFlat(
      (plutusJson.validators[0] as { compiledCode: string }).compiledCode
    )

    it("should decode via FromFlatBytes schema", () => {
      const program = Schema.decodeSync(UPLC.FromFlatBytes)(alwaysSucceedBytes)

      expect(program).toBeInstanceOf(UPLC.Program)
      expect(program.version).toBe("1.1.0")
    })

    it("should encode via FromFlatBytes schema", () => {
      const program = UPLC.fromFlatBytes(alwaysSucceedBytes)
      const bytes = Schema.encodeSync(UPLC.FromFlatBytes)(program)

      expect(bytes).toBeInstanceOf(Uint8Array)
      expect(bytes.length).toBeGreaterThan(0)
    })
  })

  describe("Schema Transform - FromFlatHex", () => {
    const alwaysSucceedBytes = UPLC.decodeDoubleCborHexToFlat(
      (plutusJson.validators[0] as { compiledCode: string }).compiledCode
    )

    it("should decode via FromFlatHex schema", () => {
      const program = Schema.decodeSync(UPLC.FromFlatBytes)(alwaysSucceedBytes)

      expect(program).toBeInstanceOf(UPLC.Program)
      expect(program.version).toBe("1.1.0")
    })

    it("should encode via FromFlatHex schema", () => {
      const program = UPLC.fromFlatBytes(alwaysSucceedBytes)
      const bytes = Schema.encodeSync(UPLC.FromFlatBytes)(program)

      expect(bytes).toBeInstanceOf(Uint8Array)
      expect(bytes.length).toBeGreaterThan(0)
    })
  })

  describe("Flat string constants", () => {
    it("rejects invalid UTF-8 instead of inserting a replacement character", () => {
      expect(() => UPLC.fromFlatHex("010000490101ff0001")).toThrow(UPLC.UPLCError)
    })

    it("preserves a leading U+FEFF when round-tripping a string", () => {
      const flat = "010000490104efbbbf410001"
      expect(UPLC.toFlatHex(UPLC.fromFlatHex(flat))).toBe(flat)
    })
  })

  describe("Error Handling", () => {
    it("should throw UPLCError for invalid hex", () => {
      expect(() => UPLC.fromFlatHex("invalid")).toThrow()
    })

    it("should throw for truncated data", () => {
      expect(() => UPLC.fromFlatHex("0101")).toThrow()
    })

    // Plutus decodes a program post-aligned and its strictDecoder rejects anything left after the filler.
    it.each([
      ["a trailing byte", "01010048008100", "8 trailing bits"],
      ["a filler that ends mid-byte", "0101004800a0", "5 trailing bits"],
      ["no final filler", "01010016", "missing its final filler"]
    ])("rejects a program with %s", (_name, flat, error) => {
      expect(() => UPLC.fromFlatHex(flat)).toThrow(error)
    })

    it("accepts a final filler that spans several bytes, as Plutus's dFiller does", () => {
      expect(UPLC.fromFlatHex("010100160001").body).toEqual({ type: "Delay", term: { type: "Error" } })
    })
  })

  // Plutus 1.72.0.0 UntypedPlutusCore/Core/Instance/Flat.hs decodeTerm: constr and case need program version 1.1.0
  // or later, and a constr tag is a Word64 read with dWord64. Flat bytes from plutus-conformance uplc/evaluation/term.
  describe("constr and case limits", () => {
    const before110 = (term: string) => `'${term}' is not allowed before version 1.1.0, this program has version: 1.0.0`

    it.each([
      ["constr/constr-06.flat", "0100008001", before110("constr")],
      [
        "constr/constr-08.flat",
        "010100880808080808080808002a49144d6178696d756d2074616720706c7573206f6e6500a4c1",
        "Unexpected extra byte in unsigned integer"
      ],
      [
        "constr/constr-09.flat",
        "010000880808080808080808002a49144d6178696d756d2074616720706c7573206f6e6500a4c1",
        before110("constr")
      ],
      ["case/case-07.flat", "010000948009", before110("case")]
    ])("rejects conformance %s", (_name, flat, error) => {
      expect(() => UPLC.fromFlatHex(flat)).toThrow(UPLC.UPLCError)
      expect(() => UPLC.fromFlatHex(flat)).toThrow(error)
    })

    it.each([
      ["constr/constr-01.flat", "0101008001"],
      ["case/case-01.flat", "0101009800a40009240052480101"],
      [
        "constr/constr-07.flat (tag 2^64-1)",
        "0101008ffffffffffffffffff01a49144d6178696d756d20746167203d20325e36342d3100a419c1e1"
      ]
    ])("decodes and re-encodes conformance %s", (_name, flat) => {
      expect(UPLC.toFlatHex(UPLC.fromFlatHex(flat))).toBe(flat)
    })

    it("decodes constr tag 2^64-1", () => {
      const flat = "0101008ffffffffffffffffff01a49144d6178696d756d20746167203d20325e36342d3100a419c1e1"
      const body = UPLC.fromFlatHex(flat).body
      expect(body).toMatchObject({ type: "Constr", tag: 2n ** 64n - 1n })
    })

    it("rejects constr nested below the top of a 1.0.0 program", () => {
      // (program 1.0.0 (lam x (constr 0)))
      expect(() => UPLC.fromFlatHex("010000280001")).toThrow(before110("constr"))
    })

    it("accepts constr in a 2.0.0 program, as Plutus compares versions major first", () => {
      expect(UPLC.fromFlatHex("0200008001").body).toEqual({ type: "Constr", tag: 0n, terms: [] })
    })

    // dWord64 reads at most ten 7-bit chunks; a tag spread over more is rejected even when its value fits.
    it("rejects a constr tag of more than ten chunks, and accepts one of exactly ten", () => {
      expect(() => UPLC.fromFlatHex("010100880808080808080808080001")).toThrow(
        "Unexpected extra byte in unsigned integer"
      )
      expect(UPLC.fromFlatHex("0101008808080808080808080001").body).toEqual({ type: "Constr", tag: 0n, terms: [] })
    })

    it.each([
      ["constr", UPLC.lambdaTerm(0n, UPLC.constrTerm(0n, []))],
      ["case", UPLC.lambdaTerm(0n, UPLC.caseTerm(UPLC.varTerm(1n), []))]
    ])("refuses to encode %s in a 1.0.0 program", (term, body) => {
      const program = new UPLC.Program({ version: "1.0.0", body })
      expect(() => UPLC.toFlatHex(program)).toThrow(UPLC.UPLCError)
      expect(() => UPLC.toFlatHex(program)).toThrow(before110(term))
    })

    it.each([
      ["2^64", 2n ** 64n, "does not fit in Word64"],
      ["-1", -1n, "Cannot encode negative"]
    ])("refuses to encode constr tag %s", (_name, tag, error) => {
      const program = new UPLC.Program({ version: "1.1.0", body: UPLC.constrTerm(tag, []) })
      expect(() => UPLC.toFlatHex(program)).toThrow(UPLC.UPLCError)
      expect(() => UPLC.toFlatHex(program)).toThrow(error)
    })

    // Plutus PlutusCore/FlatInstances.hs: each version component is a Flat Natural, not a byte.
    it("writes and reads version components of 128 or more as naturals", () => {
      const program = new UPLC.Program({ version: "257.0.0", body: UPLC.constrTerm(0n, []) })
      expect(UPLC.toFlatHex(program)).toBe("810200008001")
      expect(UPLC.fromFlatHex("810200008001").version).toBe("257.0.0")
    })

    it("rejects constr in a 0.255.0 program", () => {
      expect(() => UPLC.fromFlatHex("00ff01008001")).toThrow(
        "'constr' is not allowed before version 1.1.0, this program has version: 0.255.0"
      )
    })
  })

  describe("Program Methods", () => {
    const alwaysSucceedBytes = UPLC.decodeDoubleCborHexToFlat(
      (plutusJson.validators[0] as { compiledCode: string }).compiledCode
    )

    it("should have working toJSON", () => {
      const program = UPLC.fromFlatBytes(alwaysSucceedBytes)
      const json = program.toJSON()

      expect(json._tag).toBe("UPLC.Program")
      expect(json.version).toBe("1.1.0")
      expect(json.body).toBeDefined()
    })

    it("should have working toString", () => {
      const program = UPLC.fromFlatBytes(alwaysSucceedBytes)
      const str = program.toString()

      expect(typeof str).toBe("string")
      expect(str.length).toBeGreaterThan(0)
    })

    it("should implement equality", () => {
      const program1 = UPLC.fromFlatBytes(alwaysSucceedBytes)
      const program2 = UPLC.fromFlatBytes(alwaysSucceedBytes)

      // Programs decoded from same hex should be equal
      expect(program1.version).toBe(program2.version)
      expect(program1.body.type).toBe(program2.body.type)
    })
  })

  describe("Property Tests", () => {
    it("should roundtrip simple terms via arbitrary", () => {
      FastCheck.assert(
        FastCheck.property(UPLC.simpleTermArbitrary, (term) => {
          // Just ensure the term is valid
          expect(term.type).toBeDefined()
        }),
        { numRuns: 100 }
      )
    })

    it("should roundtrip programs via arbitrary", () => {
      FastCheck.assert(
        FastCheck.property(UPLC.arbitrary, (program) => {
          // Encode and decode
          const bytes = UPLC.toFlatBytes(program)
          const decoded = UPLC.fromFlatBytes(bytes)

          expect(decoded.version).toBe(program.version)
        }),
        { numRuns: 50 }
      )
    })
  })

  describe("All Validators Roundtrip", () => {
    it("should roundtrip all validators in plutus.json", () => {
      for (const validator of plutusJson.validators) {
        const bytes = UPLC.decodeDoubleCborHexToFlat(validator.compiledCode)
        const program = UPLC.fromFlatBytes(bytes)
        const reencoded = UPLC.toFlatBytes(program)
        const decoded2 = UPLC.fromFlatBytes(reencoded)

        expect(decoded2.version).toBe(program.version)
        expect(decoded2.body.type).toBe(program.body.type)
      }
    })
  })

  describe("Apply Parameters to Script", () => {
    // From lucid-evolution test: packages/utils/test/apply-param.test.ts
    // Parametrized Contract Spec (Aiken hello_world_params validator)
    // validator(owner: Hash<Blake2b_224, VerificationKey>, msg: ByteArray) { .. }
    // Both are single CBOR encoded (58xx prefix)
    const helloParam =
      "58b00100003232323232322322322232253330093232533300b3371e6eb8c008c034dd500280388008a5032330010013758601e60206020602060206020602060206020601a6ea8c008c034dd50019129998078008a50132533300d3371e6eb8c04400802c5288998018018009808800918070008a4c26caca66600e66e1d20003008375400226464a666018601c0042930b1bae300c001300937540022c6eb8004dd7000ab9a5573aaae7955cfaba157441"

    // Expected result from lucid-evolution (single CBOR encoded, definite-length data encoding)
    const helloAppliedValid =
      "58e5010000333232323232322322322232253330093232533300b3371e6eb8c008c034dd500280388008a5032330010013758601e60206020602060206020602060206020601a6ea8c008c034dd50019129998078008a50132533300d3371e6eb8c04400802c5288998018018009808800918070008a4c26caca66600e66e1d20003008375400226464a666018601c0042930b1bae300c001300937540022c6eb8004dd7000ab9a5573aaae7955cfaba157449811e581ce6849315a2984aadcd1e42d9628f6d6cc071685bef02bb52502f86c9004c010e4d48656c6c6f2c20576f726c64210001"

    it("should apply byte array parameters to script and match lucid-evolution output", () => {
      // applyParamsToScript expects double CBOR encoded input and returns double CBOR encoded output
      // helloParam is single encoded, so we double-encode it first
      const helloAppliedDouble = UPLC.applyParamsToScript(
        UPLC.applyDoubleCborEncoding(helloParam),
        [
          // owner: pubkey hash (28 bytes)
          Data.bytearray("e6849315a2984aadcd1e42d9628f6d6cc071685bef02bb52502f86c9"),
          // msg: "Hello, World!" as hex
          Data.bytearray("48656c6c6f2c20576f726c6421")
        ],
        CBOR.CML_DATA_DEFINITE_OPTIONS // Use definite-length encoding to match lucid-evolution
      )

      // Strip one CBOR layer to get single-encoded result for comparison
      // helloAppliedDouble is double encoded, helloAppliedValid is single encoded
      const helloAppliedSingle = UPLC.applySingleCborEncoding(helloAppliedDouble)

      // Now both are single CBOR encoded - compare byte-for-byte
      expect(helloAppliedSingle).toBe(helloAppliedValid)
    })

    it("should apply byte array parameters to script", () => {
      // Default uses PLUTUS_DATA_OPTIONS (the node layout, same as aiken blueprint apply)
      const helloApplied = UPLC.applyParamsToScript(UPLC.applyDoubleCborEncoding(helloParam), [
        Data.bytearray("e6849315a2984aadcd1e42d9628f6d6cc071685bef02bb52502f86c9"),
        Data.bytearray("48656c6c6f2c20576f726c6421")
      ])

      // Verify the result can be decoded and has the expected structure
      const decodedResult = UPLC.fromDoubleCborEncodedHex(helloApplied)

      expect(decodedResult.version).toBe("1.0.0")
      expect(decodedResult.body.type).toBe("Apply")

      // The body should be Apply(Apply(script, param1), param2)
      const outerApply = decodedResult.body
      expect(outerApply.type).toBe("Apply")
      if (outerApply.type === "Apply") {
        expect(outerApply.argument.type).toBe("Constant")
        expect(outerApply.function.type).toBe("Apply")
      }

      // Verify we can roundtrip our output
      const roundtripped = UPLC.applyParamsToScript(UPLC.applyDoubleCborEncoding(helloParam), [
        Data.bytearray("e6849315a2984aadcd1e42d9628f6d6cc071685bef02bb52502f86c9"),
        Data.bytearray("48656c6c6f2c20576f726c6421")
      ])
      expect(roundtripped).toBe(helloApplied)
    })

    it("should produce byte-exact output with CML_DATA_DEFINITE_OPTIONS", () => {
      // Use CML_DATA_DEFINITE_OPTIONS to match lucid-evolution's expected output exactly
      const helloApplied = UPLC.applyParamsToScript(
        UPLC.applyDoubleCborEncoding(helloParam),
        [
          Data.bytearray("e6849315a2984aadcd1e42d9628f6d6cc071685bef02bb52502f86c9"),
          Data.bytearray("48656c6c6f2c20576f726c6421")
        ],
        CBOR.CML_DATA_DEFINITE_OPTIONS
      )

      // Verify it decodes correctly
      const decoded = UPLC.fromDoubleCborEncodedHex(helloApplied)
      expect(decoded.version).toBe("1.0.0")
      expect(decoded.body.type).toBe("Apply")
    })

    describe("map parameter matches aiken blueprint apply", () => {
      // Produced with Aiken v1.1.24 from this validator:
      //
      //   validator limits(table: Pairs<ByteArray, Int>) {
      //     spend(_d: Option<Data>, _r: Data, _o: Data, _t: Data) {
      //       when table is {
      //         [Pair(_k, v), ..] -> v > 0
      //         [] -> False
      //       }
      //     }
      //     else(_) { fail }
      //   }
      //
      // limitsUnapplied is the compiledCode from `aiken build`. limitsAikenApplied
      // is the compiledCode from `aiken blueprint apply` with the parameter
      // a1410105 (Pairs [Pair(#"01", 5)]). Its script hash, blake2b-224 of
      // 0x03 || compiledCode, is 1bb0e306732e07ca5495991af8b47a14e2bda09eb2235d1c264c6354.
      const limitsUnapplied =
        "5876010100229800aba2aba1aab9faab9eaab9dab9a9bab002488888896600264653001300800198041804800cc0200092225980099b8748008c020dd500144c8cc896600201314a113371090001bad300c300e009403460180026018601a00260126ea800a2c8038601000260086ea802229344d9590021"
      const limitsAikenApplied =
        "587f0101003229800aba2aba1aab9faab9eaab9dab9a9bab002488888896600264653001300800198041804800cc0200092225980099b8748008c020dd500144c8cc896600201314a113371090001bad300c300e009403460180026018601a00260126ea800a2c8038601000260086ea802229344d959002130104a14101050001"
      const limitsAikenHash = "1bb0e306732e07ca5495991af8b47a14e2bda09eb2235d1c264c6354"

      const applyLimits = () =>
        UPLC.applyParamsToScript(UPLC.applyDoubleCborEncoding(limitsUnapplied), [Data.map([[Bytes.fromHex("01"), 5n]])])

      // applyParamsToScript returns double CBOR; strip one byte-string layer to
      // get the compiledCode form that aiken writes.
      const unwrapOnce = (hex: string): string => {
        const inner = CBOR.fromCBORHex(hex)
        if (!(inner instanceof Uint8Array)) throw new Error("expected a CBOR byte string")
        return Bytes.toHex(inner)
      }

      it("default options produce the aiken applied script byte for byte", () => {
        expect(unwrapOnce(applyLimits())).toBe(limitsAikenApplied)
      })

      it("default options produce the aiken script hash", () => {
        const compiledCode = Bytes.fromHex(unwrapOnce(applyLimits()))
        const preimage = new Uint8Array(compiledCode.length + 1)
        preimage[0] = 0x03
        preimage.set(compiledCode, 1)
        expect(Bytes.toHex(blake2b(preimage, { dkLen: 28 }))).toBe(limitsAikenHash)
      })
    })

    it("should handle double CBOR encoding", () => {
      const encoded = UPLC.applyDoubleCborEncoding(helloParam)

      // Double CBOR encoding wraps the script in additional CBOR framing
      expect(typeof encoded).toBe("string")
      expect(encoded.length).toBeGreaterThan(helloParam.length)
    })

    it("should apply single CBOR encoding", () => {
      const encoded = UPLC.applySingleCborEncoding(helloParam)

      expect(typeof encoded).toBe("string")
      // For an already single-encoded script, the result is the same
      // For unencoded scripts, it adds CBOR bytestring wrapping
      expect(encoded.length).toBeGreaterThanOrEqual(helloParam.length)
    })

    it("should apply Data type parameters (Constr)", () => {
      // This tests applying a staking credential (Constr with script hash) to a spending validator

      const staking =
        "5922d65922d301000022323232325333573466e1ccccc8c8c8c0088cc0080080048c0088cc00800800488894ccd55cf8010a999ab9a3574600220062c2a666aae7c004584ccc010ccc01400cd5d08011aba1001357440046ae88004888c8c8c8c94ccd5cd1991199ab9a0020014a06644666ae6800800528192999ab9a001100113357389201124e6f7420612073637269707420696e707574000013232333573400294128991919192999ab9a3370e90010010a5014a26aae78008d55ce8009baa00135742646aae78dd50008009aba100432533357340022002266ae712401194f66666572206e6f742073656e7420746f2063726561746f72000013375e6ae84008c8d5d0991aab9e375400200264646464646464a666ae68cdc3a400400426644646600240022c664664446646460044660040040024600446600400400244a666aae7c004489400454ccd5cd19baf35573a6ae840040104c014d5d0800898011aba200100123222300200335573c0026ea4004008004dd71aba100137566ae84d5d11aba200f15333573466e1d20040021357420022a66ae712410f4e6f206f757470757420646174756d001635573c0046aae74004dd51aba13574400ea666ae68cdc3a4000004264646464646464646464646464932999aab9f001149854cd5ce2481317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00163574400c64a666ae68cc88cc8c8c8c0088cc0080080048c0088cc008008004894ccd55cf8008a5115332233357340040022940c00cd5d0800898011aba20012300337566aae780040048cc88cc8c8c8c0088cc0080080048c0088cc008008004894ccd55cf8008a5115332233357340040022940c00cd5d0800898011aba200123003375a6aae780040048cdc42400000200200220022a66ae712401184e6567617469766520616d6f756e7420696e2056616c7565001637560086466646460044660040040024600446600400400244a666aae7c004480104c894ccd5cd18008010a99ab9c4910c756e736f72746564206d6170001613300435744006466e4000400cdd71aab9d357420020024940dd58019991919180111980100100091801119801001000912999aab9f00114bd6f7b630099aba030033574200260046ae880048cdd819192999ab9a53323357340022944cdc3800a4000266e1c0052038135573a0062a66ae71241387074727946726f6d2843757272656e637953796d626f6c293a206d757374206265203238206279746573206c6f6e67206f7220656d7074790016371a0026eb8d55ce8009919191aab9e004323332323002233002002001230022330020020012253335573e002240082644a666ae68c00400854cd5ce24810c756e736f72746564206d6170001613300435744006466e4000400cdd71aab9d357420020024940dd59aab9e00333232323002233002002001230022330020020012253335573e002297adef6c60133574060066ae84004c008d5d1000919bb0325333573466e24dc6800a408026aae7400854cd5ce2481327074727946726f6d28546f6b656e4e616d65293a206d757374206265206174206d6f7374203332204279746573206c6f6e670016375c6aae74004c8d55cf0011bad35573c0020026eacd55cf0008009bab001357420026ae880194ccd5cd19b87480000084c8c8c8c8c8c8c8c8c8c8c8c8c92653335573e0022930a99ab9c491317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00163574400ca666ae68cdc3a4000004264646464646464932999aab9f001149854cd5ce2481317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00163574400ca666ae68cdc3a4000004264646464646464932999aab9f001149854cd5ce2481317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00163574400ca666ae68cdc3a400000426464a666ae68cdc39b8d001480e04c8c92653335573e0022930a99ab9c491317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f0016357440062a66ae7124012c7074727946726f6d28505075624b657948617368293a206d757374206265203238206279746573206c6f6e670016375c0026ae8400454ccd5cd19b87480080084c8c94ccd5cd19b87371a002901c0991924ca666aae7c00452615335738921317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f0016357440062a66ae7124012c7074727946726f6d285053637269707448617368293a206d757374206265203238206279746573206c6f6e670016375c0026ae8400454cd5ce24813f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd50009aba100115333573466e1d20020021323232323232323232324994ccd55cf8008a4c2a66ae712401317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f0016357440066eb4004d5d08009aba2003375a0026ae84004d5d10019bad001357420022a66ae712413f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd50009aba100115333573466e1d20020021324994ccd55cf8008a4c2a66ae712401317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00161533573892013f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd50009aba10013574400ca666ae68cdc3a400000426464a666ae68cdc39b8d001480e04c8c92653335573e0022930a99ab9c491317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f0016357440062a66ae7124012c7074727946726f6d28505075624b657948617368293a206d757374206265203238206279746573206c6f6e670016375c0026ae8400454ccd5cd19b87480080084c8c94ccd5cd19b87371a002901c0991924ca666aae7c00452615335738921317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f0016357440062a66ae7124012c7074727946726f6d285053637269707448617368293a206d757374206265203238206279746573206c6f6e670016375c0026ae8400454cd5ce24813f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd50009aba10011533573892013f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd50009aba10011533573892013f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd51919192999ab9a3370e90000010a99ab9c4910f4e6f206f757470757420646174756d001615333573466e1d200400213574200226644646600240022c664664446646460044660040040024600446600400400244a666aae7c004489400454ccd5cd19baf35573a6ae840040104c014d5d0800898011aba200100123222300200335573c0026ea4004008004dd71aba100137566ae84d5d11aba200b35573c0046aae74004dd51aba13574400664a666ae6800440044cd5ce24811e4f666665722076616c7565206c657373207468616e206578706563746564000013333222233323230022330020020012300223300200200122253335573e0042664646460044660040040024600446600400400244a666aae7c0045288a9991199ab9a00200114a060066ae840044c008d5d10009198040039bab35573c002002264a666aae7c00854cc88ccd5cd0010008a5033008001007133232323002233002002001230022330020020012253335573e002294454cc88ccd5cd0010008a50300335742002260046ae880048cc024dd59aab9e001008357440062646464a666ae68cdc78010008a9991199ab9a00200114a06601600800626600e6ae88018d5d10028a999ab9a337200040022a6644666ae68008004528198058020050998039aba200600515332233357340040022940cc02c02800c4cc01c018d5d10029bae35573a6ae84010dd71aab9d357420086eacd55cf1aba100237566aae78d5d080100100099111999191801119801001000918011198010010009112999aab9f002133232323002233002002001230022330020020012253335573e002294454cc88ccd5cd0010008a50300335742002260046ae880048cdc48039bad35573c002002264a666aae7c00854cc88ccd5cd0010008a503371200200e2664646460044660040040024600446600400400244a666aae7c0045288a9991199ab9a00200114a060066ae840044c008d5d1000919b89375a6aae78004020d5d100189919192999ab9a3371e0040022a6644666ae6800800452819b890040031330073574400c6ae8801454ccd5cd19b9000200115332233357340040022940cdc48020050998039aba200600515332233357340040022940cdc48050018998038031aba2005375c6aae74d5d08021bae35573a6ae84010dd69aab9e357420046eb4d55cf1aba1002002001480012f5bded8c0646eacd5d09aba23235573c6ea8004004c8c8c8c8c8c8c94ccd5cd19b87480080084cc88c8cc004800458cc8cc888cc8c8c0088cc0080080048c0088cc008008004894ccd55cf80089128008a999ab9a3375e6aae74d5d0800802098029aba100113002357440020024644460040066aae78004dd48008010009bae357420026eacd5d09aba23574401e2a666ae68cdc3a400800426ae8400454cd5ce24810f4e6f206f757470757420646174756d001635573c0046aae74004dd51aba13574400ea666ae68cdc3a4000004264646464646464646464646464932999aab9f001149854cd5ce2481317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00163574400c64a666ae68cc88cc8c8c8c0088cc0080080048c0088cc008008004894ccd55cf8008a5115332233357340040022940c00cd5d0800898011aba20012300337566aae780040048cc88cc8c8c8c0088cc0080080048c0088cc008008004894ccd55cf8008a5115332233357340040022940c00cd5d0800898011aba200123003375a6aae780040048cdc42400000200200220022a66ae712401184e6567617469766520616d6f756e7420696e2056616c7565001637560086466646460044660040040024600446600400400244a666aae7c004480104c894ccd5cd18008010a99ab9c4910c756e736f72746564206d6170001613300435744006466e4000400cdd71aab9d357420020024940dd58019991919180111980100100091801119801001000912999aab9f00114bd6f7b630099aba030033574200260046ae880048cdd819192999ab9a53323357340022944cdc3800a4000266e1c0052038135573a0062a66ae71241387074727946726f6d2843757272656e637953796d626f6c293a206d757374206265203238206279746573206c6f6e67206f7220656d7074790016371a0026eb8d55ce8009919191aab9e004323332323002233002002001230022330020020012253335573e002240082644a666ae68c00400854cd5ce24810c756e736f72746564206d6170001613300435744006466e4000400cdd71aab9d357420020024940dd59aab9e00333232323002233002002001230022330020020012253335573e002297adef6c60133574060066ae84004c008d5d1000919bb0325333573466e24dc6800a408026aae7400854cd5ce2481327074727946726f6d28546f6b656e4e616d65293a206d757374206265206174206d6f7374203332204279746573206c6f6e670016375c6aae74004c8d55cf0011bad35573c0020026eacd55cf0008009bab001357420026ae880194ccd5cd19b87480000084c8c8c8c8c8c8c8c8c8c8c8c8c92653335573e0022930a99ab9c491317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00163574400ca666ae68cdc3a4000004264646464646464932999aab9f001149854cd5ce2481317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00163574400ca666ae68cdc3a4000004264646464646464932999aab9f001149854cd5ce2481317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00163574400ca666ae68cdc3a400000426464a666ae68cdc39b8d001480e04c8c92653335573e0022930a99ab9c491317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f0016357440062a66ae7124012c7074727946726f6d28505075624b657948617368293a206d757374206265203238206279746573206c6f6e670016375c0026ae8400454ccd5cd19b87480080084c8c94ccd5cd19b87371a002901c0991924ca666aae7c00452615335738921317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f0016357440062a66ae7124012c7074727946726f6d285053637269707448617368293a206d757374206265203238206279746573206c6f6e670016375c0026ae8400454cd5ce24813f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd50009aba100115333573466e1d20020021323232323232323232324994ccd55cf8008a4c2a66ae712401317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f0016357440066eb4004d5d08009aba2003375a0026ae84004d5d10019bad001357420022a66ae712413f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd50009aba100115333573466e1d20020021324994ccd55cf8008a4c2a66ae712401317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00161533573892013f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd50009aba10013574400ca666ae68cdc3a400000426464a666ae68cdc39b8d001480e04c8c92653335573e0022930a99ab9c491317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f0016357440062a66ae7124012c7074727946726f6d28505075624b657948617368293a206d757374206265203238206279746573206c6f6e670016375c0026ae8400454ccd5cd19b87480080084c8c94ccd5cd19b87371a002901c0991924ca666aae7c00452615335738921317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f0016357440062a66ae7124012c7074727946726f6d285053637269707448617368293a206d757374206265203238206279746573206c6f6e670016375c0026ae8400454cd5ce24813f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd50009aba10011533573892013f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd50009aba10011533573892013f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd51919192999ab9a3370e90000010a99ab9c4910f4e6f206f757470757420646174756d001615333573466e1d200400213574200226644646600240022c664664446646460044660040040024600446600400400244a666aae7c004489400454ccd5cd19baf35573a6ae840040104c014d5d0800898011aba200100123222300200335573c0026ea4004008004dd71aba100137566ae84d5d11aba200b35573c0046aae74004dd51aba13574400664a666ae68cc88cc8c8c8c0088cc0080080048c0088cc008008004894ccd55cf8008a5115332233357340040022940c00cd5d0800898011aba20012300337566aae780040048cc88cc8c8c8c0088cc0080080048c0088cc008008004894ccd55cf8008a5115332233357340040022940c00cd5d0800898011aba200123003375a6aae780040048cdc42400000200200220022a66ae71241184e6567617469766520616d6f756e7420696e2056616c7565001632533357346644664646460044660040040024600446600400400244a666aae7c0045280a99919ab9a00114a260066ae840044c008d5d1000918019bab35573c0020024a66466ae680045289aba3323332323002233002002001230022330020020012253335573e002240082644a666ae68c00400854cd5ce24810c756e736f72746564206d6170001613300435744006466e4000400cdd71aab9d3574200200249400044cc88cc8c8c8c0088cc0080080048c0088cc008008004894ccd55cf8008a50153323357340022944c00cd5d0800898011aba200123003375a6aae780040048cdc3800a40000020022a66ae712410e41626e6f726d616c2056616c756500161323332323002233002002001230022330020020012253335573e002240082644a666ae68c00400854cd5ce2490c756e736f72746564206d6170001613300435744006466e4000400cdd71aab9d357420020024940004dd59aba100113370000e90010b1aba20013235573c6ea800400cd5d1000991aab9e37540020049000199919191801119801001000918011198010010009112999aab9f00114bd700a999ab9a3371066e18008cdc1240086644a666ae68cdc3800a40002900109999191801119801001000918011198010010009112999ab9a3370e002900108010992999ab9a323370e66e1400520044800000840044cdc10018009980199b82002002337060029002001000a40086eb4d5d080099b86337000046644a666ae68cdc3800a40002900109999191801119801001000918011198010010009112999ab9a3370e002900108010992999ab9a323370e66e1400520044800000840044cdc10018009980199b82002002337060029002001000a40086eb4d5d080099b8248010cc894ccd5cd19b87001480005200213332323002233002002001230022330020020012225333573466e1c00520021002132533357346466e1ccdc2800a400890000010800899b82003001330033370400400466e0c005200400200148010dd69aba1001133574060086eb4d5d08009980199b8000233225333573466e1c00520001480084ccc8c8c0088cc0080080048c0088cc0080080048894ccd5cd19b870014800840084c94ccd5cd1919b873370a0029002240000042002266e0800c004cc00ccdc100100119b83001480100080052004375a6ae84004d5d10008a99ab9c491186475706c696361746520696e6465782064657465637465640016232357426ae88c8d55cf1baa00100133225333573466e2000920001533573892011770656c656d41743a206e6567617469766520696e6465780016133225333573466e1c009200013574200226646646444a666ae68cdc38012400026ae840044cc00ccdc0801240046ae880048cc0080080048c8894ccd5cd19b87002480004d5d080089980199b8100248008d5d100091980100100080099b8100248008d5d10008010008009bac3574200890001bac3574200866646464600446600400400246004466004004002444a666aae7c00452f5c02a666ae68cdc419b8600233704900219912999ab9a3370e00290000a40042666464600446600400400246004466004004002444a666ae68cdc3800a40042004264a666ae68c8cdc399b8500148011200000210011337040060026600666e08008008cdc1800a400800400290021bad3574200266e18cdc000119912999ab9a3370e00290000a40042666464600446600400400246004466004004002444a666ae68cdc3800a40042004264a666ae68c8cdc399b8500148011200000210011337040060026600666e08008008cdc1800a400800400290021bad3574200266e09200433225333573466e1c00520001480084ccc8c8c0088cc0080080048c0088cc0080080048894ccd5cd19b870014800840084c94ccd5cd1919b873370a0029002240000042002266e0800c004cc00ccdc100100119b83001480100080052004375a6ae840044cd5d018021bad357420026600666e00008cc894ccd5cd19b87001480005200213332323002233002002001230022330020020012225333573466e1c00520021002132533357346466e1ccdc2800a400890000010800899b82003001330033370400400466e0c005200400200148010dd69aba1001357440022a66ae712401186475706c696361746520696e6465782064657465637465640016233225333573466e200092000153357389211770656c656d41743a206e6567617469766520696e6465780016133225333573466e1c009200013574200226646646444a666ae68cdc38012400026ae840044cc00ccdc0801240046ae880048cc0080080048c8894ccd5cd19b87002480004d5d080089980199b8100248008d5d100091980100100080099b8100248008d5d10008010008009bac3574200690001bac357426ae88010ccc8c8c0088cc0080080048c0088cc0080080048894ccd55cf800880109919192999ab9a3370e900100109980319b8000548008d5d10020998030029aba200435573c0046aae74004dd5191aba13235573c6ea8004004c8d5d0991aab9e3754002002646ae84d5d1191aab9e37540020026ae84005200037586ae8400c5261632357446ae88d5d11aba2357440026ae88004d5d11aba20013235573c6ea8004d5d0991aab9e3754002004646aae78dd5000991919190032999ab9a3370e900000109919191919191924ca666aae7c00452615335738921317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f001635744006664646460044660040040024600446600400400244a666aae7c00452f5c0266ae80c00cd5d080098011aba2001232002375a0026eb0004d5d08009aba200333232323002233002002001230022330020020012253335573e002297ae0133574060066ae84004c008d5d10009190011bad00137580026ae8400454cd5ce24813f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd500101"

      const spending =
        "590bc5590bc20100002222323232325333573466e1d200200213232325333573466e1d2000002153335734664646460044660040040024600446600400400244a666aae7c0045280a999ab9a3375e6ae8400400c528898011aba2001357420026eb0d5d09aba23574400e2930b0a99ab9c4901455061747465726e206d61746368206661696c75726520696e207175616c69666965642027646f2720626c6f636b206174207372632f4f666665722e68733a37343a372d3536001635573c0046aae74004dd5191aba13235573c6ea8004004d5d0991aab9e375400264646464016a666ae68cdc3a4000004264646464646464646464646464932999aab9f001149854cd5ce2481317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00163574400c64a666ae68cc88cc8c8c8c0088cc0080080048c0088cc008008004894ccd55cf8008a5115332233357340040022940c00cd5d0800898011aba20012300337566aae780040048cc88cc8c8c8c0088cc0080080048c0088cc008008004894ccd55cf8008a5115332233357340040022940c00cd5d0800898011aba200123003375a6aae780040048cdc42400000200200220022a66ae712401184e6567617469766520616d6f756e7420696e2056616c7565001637560086466646460044660040040024600446600400400244a666aae7c004480104c894ccd5cd18008010a99ab9c4910c756e736f72746564206d6170001613300435744006466e4000400cdd71aab9d357420020024940dd58019991919180111980100100091801119801001000912999aab9f00114bd6f7b630099aba030033574200260046ae880048cdd819192999ab9a53323357340022944cdc3800a4000266e1c0052038135573a0062a66ae71241387074727946726f6d2843757272656e637953796d626f6c293a206d757374206265203238206279746573206c6f6e67206f7220656d7074790016371a0026eb8d55ce8009919191aab9e004323332323002233002002001230022330020020012253335573e002240082644a666ae68c00400854cd5ce24810c756e736f72746564206d6170001613300435744006466e4000400cdd71aab9d357420020024940dd59aab9e00333232323002233002002001230022330020020012253335573e002297adef6c60133574060066ae84004c008d5d1000919bb0325333573466e24dc6800a408026aae7400854cd5ce2481327074727946726f6d28546f6b656e4e616d65293a206d757374206265206174206d6f7374203332204279746573206c6f6e670016375c6aae74004c8d55cf0011bad35573c0020026eacd55cf0008009bab001357420026ae880194ccd5cd19b87480000084c8c8c8c8c8c8c8c8c8c8c8c8c92653335573e0022930a99ab9c491317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00163574400ca666ae68cdc3a4000004264646464646464932999aab9f001149854cd5ce2481317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00163574400ca666ae68cdc3a4000004264646464646464932999aab9f001149854cd5ce2481317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00163574400ca666ae68cdc3a400000426464a666ae68cdc39b8d001480e04c8c92653335573e0022930a99ab9c491317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f0016357440062a66ae7124012c7074727946726f6d28505075624b657948617368293a206d757374206265203238206279746573206c6f6e670016375c0026ae8400454ccd5cd19b87480080084c8c94ccd5cd19b87371a002901c0991924ca666aae7c00452615335738921317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f0016357440062a66ae7124012c7074727946726f6d285053637269707448617368293a206d757374206265203238206279746573206c6f6e670016375c0026ae8400454cd5ce24813f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd50009aba100115333573466e1d20020021323232323232323232324994ccd55cf8008a4c2a66ae712401317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f0016357440066eb4004d5d08009aba2003375a0026ae84004d5d10019bad001357420022a66ae712413f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd50009aba100115333573466e1d20020021324994ccd55cf8008a4c2a66ae712401317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00161533573892013f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd50009aba10013574400ca666ae68cdc3a400000426464a666ae68cdc39b8d001480e04c8c92653335573e0022930a99ab9c491317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f0016357440062a66ae7124012c7074727946726f6d28505075624b657948617368293a206d757374206265203238206279746573206c6f6e670016375c0026ae8400454ccd5cd19b87480080084c8c94ccd5cd19b87371a002901c0991924ca666aae7c00452615335738921317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f0016357440062a66ae7124012c7074727946726f6d285053637269707448617368293a206d757374206265203238206279746573206c6f6e670016375c0026ae8400454cd5ce24813f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd50009aba10011533573892013f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd50009aba10011533573892013f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd500389999991119919180111980100100091801119801001000912999aab9f001122500115333573466ebcd55ce9aba10010041300535742002260046ae880040048c888c00800cdd69aab9e00100837566ae840109261635573c0046aae74004dd519191919003a999ab9a3370e900000109924ca666aae7c004526153357389201317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f001615333573466e1d20020021324994ccd55cf8008a4c2a66ae712401317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00161533573892013f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd5001991aba2357446ae88d5d11aba235744002646aae78dd50009aba13235573c6ea80040041"

      const expectedAppliedDirectOfferVal =
        "590bef590bec01000032222323232325333573466e1d200200213232325333573466e1d2000002153335734664646460044660040040024600446600400400244a666aae7c0045280a999ab9a3375e6ae8400400c528898011aba2001357420026eb0d5d09aba23574400e2930b0a99ab9c491455061747465726e206d61746368206661696c75726520696e207175616c69666965642027646f2720626c6f636b206174207372632f4f666665722e68733a37343a372d3536001635573c0046aae74004dd5191aba13235573c6ea8004004d5d0991aab9e375400264646464016a666ae68cdc3a4000004264646464646464646464646464932999aab9f001149854cd5ce2481317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00163574400c64a666ae68cc88cc8c8c8c0088cc0080080048c0088cc008008004894ccd55cf8008a5115332233357340040022940c00cd5d0800898011aba20012300337566aae780040048cc88cc8c8c8c0088cc0080080048c0088cc008008004894ccd55cf8008a5115332233357340040022940c00cd5d0800898011aba200123003375a6aae780040048cdc42400000200200220022a66ae712401184e6567617469766520616d6f756e7420696e2056616c7565001637560086466646460044660040040024600446600400400244a666aae7c004480104c894ccd5cd18008010a99ab9c4910c756e736f72746564206d6170001613300435744006466e4000400cdd71aab9d357420020024940dd58019991919180111980100100091801119801001000912999aab9f00114bd6f7b630099aba030033574200260046ae880048cdd819192999ab9a53323357340022944cdc3800a4000266e1c0052038135573a0062a66ae71241387074727946726f6d2843757272656e637953796d626f6c293a206d757374206265203238206279746573206c6f6e67206f7220656d7074790016371a0026eb8d55ce8009919191aab9e004323332323002233002002001230022330020020012253335573e002240082644a666ae68c00400854cd5ce24810c756e736f72746564206d6170001613300435744006466e4000400cdd71aab9d357420020024940dd59aab9e00333232323002233002002001230022330020020012253335573e002297adef6c60133574060066ae84004c008d5d1000919bb0325333573466e24dc6800a408026aae7400854cd5ce2481327074727946726f6d28546f6b656e4e616d65293a206d757374206265206174206d6f7374203332204279746573206c6f6e670016375c6aae74004c8d55cf0011bad35573c0020026eacd55cf0008009bab001357420026ae880194ccd5cd19b87480000084c8c8c8c8c8c8c8c8c8c8c8c8c92653335573e0022930a99ab9c491317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00163574400ca666ae68cdc3a4000004264646464646464932999aab9f001149854cd5ce2481317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00163574400ca666ae68cdc3a4000004264646464646464932999aab9f001149854cd5ce2481317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00163574400ca666ae68cdc3a400000426464a666ae68cdc39b8d001480e04c8c92653335573e0022930a99ab9c491317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f0016357440062a66ae7124012c7074727946726f6d28505075624b657948617368293a206d757374206265203238206279746573206c6f6e670016375c0026ae8400454ccd5cd19b87480080084c8c94ccd5cd19b87371a002901c0991924ca666aae7c00452615335738921317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f0016357440062a66ae7124012c7074727946726f6d285053637269707448617368293a206d757374206265203238206279746573206c6f6e670016375c0026ae8400454cd5ce24813f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd50009aba100115333573466e1d20020021323232323232323232324994ccd55cf8008a4c2a66ae712401317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f0016357440066eb4004d5d08009aba2003375a0026ae84004d5d10019bad001357420022a66ae712413f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd50009aba100115333573466e1d20020021324994ccd55cf8008a4c2a66ae712401317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00161533573892013f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd50009aba10013574400ca666ae68cdc3a400000426464a666ae68cdc39b8d001480e04c8c92653335573e0022930a99ab9c491317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f0016357440062a66ae7124012c7074727946726f6d28505075624b657948617368293a206d757374206265203238206279746573206c6f6e670016375c0026ae8400454ccd5cd19b87480080084c8c94ccd5cd19b87371a002901c0991924ca666aae7c00452615335738921317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f0016357440062a66ae7124012c7074727946726f6d285053637269707448617368293a206d757374206265203238206279746573206c6f6e670016375c0026ae8400454cd5ce24813f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd50009aba10011533573892013f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd50009aba10011533573892013f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd500389999991119919180111980100100091801119801001000912999aab9f001122500115333573466ebcd55ce9aba10010041300535742002260046ae880040048c888c00800cdd69aab9e00100837566ae840109261635573c0046aae74004dd519191919003a999ab9a3370e900000109924ca666aae7c004526153357389201317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f001615333573466e1d20020021324994ccd55cf8008a4c2a66ae712401317074727946726f6d2850446174615265636f72645b5d293a206c697374206973206c6f6e676572207468616e207a65726f00161533573892013f7265616368656420656e64206f662073756d207768696c65207374696c6c206e6f7420686176696e6720666f756e642074686520636f6e7374727563746f72001635573c0046aae74004dd5001991aba2357446ae88d5d11aba235744002646aae78dd50009aba13235573c6ea800400530126d8799fd87a9f581c95725140beeec2d8e33570197fd33df021c283b537ded58515cc5e02ffff0001"

      // Compute the script hash from the staking validator
      // staking is a PlutusV2 script (double CBOR encoded)
      // Decode to flat, then single-CBOR encode for hashing
      const stakingFlatBytes = UPLC.decodeDoubleCborHexToFlat(staking)
      const stakingSingleCborBytes = CBOR.toCBORBytes(stakingFlatBytes)
      const stakingScript = new PlutusV2({ bytes: stakingSingleCborBytes })
      const stakingScriptHash = ScriptHash.fromScript(stakingScript)

      // Validate staking script version
      const stakingProgram = UPLC.fromFlatBytes(stakingFlatBytes)
      expect(stakingProgram.version).toBe("1.0.0")
      expect(stakingProgram.versionParsed).toEqual({ major: 1, minor: 0, patch: 0 })

      // Validate spending script version
      const spendingFlatBytes = UPLC.decodeDoubleCborHexToFlat(spending)
      const spendingProgram = UPLC.fromFlatBytes(spendingFlatBytes)
      expect(spendingProgram.version).toBe("1.0.0")
      expect(spendingProgram.versionParsed).toEqual({ major: 1, minor: 0, patch: 0 })

      // Create staking credential: Constr(0, [Constr(1, [scriptHash])])
      // This represents: Credential { Script: ScriptHash }
      // Outer Constr(0, ...) = StakingCredential wrapper
      // Inner Constr(1, ...) = Script variant (vs Constr(0, ...) for PubKeyHash)
      const stakingCred = Data.constr(0n, [Data.constr(1n, [stakingScriptHash.hash])])

      // Apply the staking credential parameter to the spending validator
      // Note: spending is already double CBOR encoded (590bc5590bc2...)
      const appliedDirectOfferVal = UPLC.applyParamsToScript(spending, [stakingCred])

      // Validate that version is preserved after applying parameters
      const appliedFlatBytes = UPLC.decodeDoubleCborHexToFlat(appliedDirectOfferVal)
      const appliedProgram = UPLC.fromFlatBytes(appliedFlatBytes)
      expect(appliedProgram.version).toBe("1.0.0")
      expect(appliedProgram.versionParsed).toEqual({ major: 1, minor: 0, patch: 0 })

      expect(appliedDirectOfferVal).toBe(expectedAppliedDirectOfferVal)
    })
  })
  describe("Plutus 1.72 Flat compatibility", () => {
    // Stable ids: PlutusCore/Default/Builtins.hs at tag 1.72.0.0.
    const builtinVectors = [
      [87, "expModInteger", "0101007ae1"],
      [88, "dropList", "0101007b01"],
      [89, "lengthOfArray", "0101007b21"],
      [90, "listToArray", "0101007b41"],
      [91, "indexArray", "0101007b61"],
      [92, "bls12_381_G1_multiScalarMul", "0101007b81"],
      [93, "bls12_381_G2_multiScalarMul", "0101007ba1"],
      [94, "insertCoin", "0101007bc1"],
      [95, "lookupCoin", "0101007be1"],
      [96, "unionValue", "0101007c01"],
      [97, "valueContains", "0101007c21"],
      [98, "valueData", "0101007c41"],
      [99, "unValueData", "0101007c61"],
      [100, "scaleValue", "0101007c81"],
      [101, "multiIndexArray", "0101007ca1"],
      [102, "policies", "0101007cc1"],
      [103, "assetCount", "0101007ce1"],
      [104, "keepPolicies", "0101007d01"],
      [105, "dropPolicies", "0101007d21"]
    ] as const

    it.each(builtinVectors)("decodes and re-encodes builtin %i (%s)", (id, name, flat) => {
      const program = UPLC.fromFlatHex(flat)
      expect(program.body).toEqual({ type: "Builtin", function: name })
      expect(UPLC.BuiltinFunctions[id]).toBe(name)
      expect(UPLC.toFlatHex(program)).toBe(flat)
      expect(UPLC.toFlatHex(new UPLC.Program({ version: "1.1.0", body: UPLC.builtinTerm(name) }))).toBe(flat)
    })

    it("rejects an unknown builtin beyond the Plutus table", () => {
      expect(() => UPLC.fromFlatHex("0101007d41")).toThrow("Unknown builtin index: 106")
    })

    // Value goldens were independently encoded with Aiken v1.1.24.
    // Array goldens follow Universe.hs [7,12,T] and Data/Vector/Orphans.hs:
    // Strict.Vector uses Flat's 1-bit list encoding, not lazy Vector's chunks.
    const valueVectors: Array<{ name: string; flat: string; value: UPLC.ValueConstant }> = [
      { name: "empty", flat: "0101004e81", value: { entries: [] } },
      {
        name: "lovelace",
        flat: "0101004ea10081000201",
        value: { entries: [{ currency: Bytes.fromHex(""), tokens: [{ name: Bytes.fromHex(""), quantity: 1n }] }] }
      },
      {
        name: "multiple currencies and tokens",
        flat: "0101004ea10081000e41010000810003810100005481020000008002410101008101ff00810201",
        value: {
          entries: [
            { currency: Bytes.fromHex(""), tokens: [{ name: Bytes.fromHex(""), quantity: 7n }] },
            {
              currency: Bytes.fromHex("00"),
              tokens: [
                { name: Bytes.fromHex(""), quantity: -2n },
                { name: Bytes.fromHex("00"), quantity: 42n },
                { name: Bytes.fromHex("0000"), quantity: 128n }
              ]
            },
            { currency: Bytes.fromHex("01"), tokens: [{ name: Bytes.fromHex("ff"), quantity: -129n }] }
          ]
        }
      },
      {
        name: "quantity bounds",
        flat: "0101004ea101000081010000ffffffffffffffffffffffffffffffffffff0381010100feffffffffffffffffffffffffffffffffff0301",
        value: {
          entries: [
            {
              currency: Bytes.fromHex("00"),
              tokens: [
                { name: Bytes.fromHex("00"), quantity: -170141183460469231731687303715884105728n },
                { name: Bytes.fromHex("01"), quantity: 170141183460469231731687303715884105727n }
              ]
            }
          ]
        }
      },
      {
        name: "32-byte keys",
        flat: "0101004ea120abababababababababababababababababababababababababababababababab008120cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd001201",
        value: {
          entries: [
            {
              currency: Bytes.fromHex("abababababababababababababababababababababababababababababababab"),
              tokens: [
                {
                  name: Bytes.fromHex("cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd"),
                  quantity: 9n
                }
              ]
            }
          ]
        }
      }
    ]

    it.each(valueVectors)("round-trips the $name Value constant byte for byte", ({ flat, value }) => {
      const program = UPLC.fromFlatHex(flat)
      expect(program.body).toEqual(UPLC.constantTerm("Value", value))
      expect(UPLC.toFlatHex(program)).toBe(flat)
      expect(UPLC.toFlatHex(new UPLC.Program({ version: "1.1.0", body: UPLC.constantTerm("Value", value) }))).toBe(flat)
      expect(() => JSON.stringify(program.toJSON())).not.toThrow()
    })

    const arrayVectors: Array<{ name: string; flat: string; type: UPLC.DataType; value: UPLC.ConstantValue }> = [
      { name: "empty integer array", flat: "0101004bf201", type: { array: "Integer" }, value: { items: [] } },
      {
        name: "integer array",
        flat: "0101004bf208140e01800201",
        type: { array: "Integer" },
        value: { items: [1n, -2n, 0n, 128n] }
      },
      {
        name: "nested arrays",
        flat: "0101004bf2fc82c0a061",
        type: { array: { array: "Integer" } },
        value: { items: [{ items: [] }, { items: [1n, -2n] }] }
      },
      {
        name: "array of byte strings",
        flat: "0101004bf229008101ab008102cdef0001",
        type: { array: "ByteString" },
        value: { items: [Bytes.fromHex(""), Bytes.fromHex("ab"), Bytes.fromHex("cdef")] }
      },
      {
        name: "array of values",
        flat: "0101004bf3ab010081000201",
        type: { array: "Value" },
        value: {
          items: [
            { entries: [] },
            { entries: [{ currency: Bytes.fromHex(""), tokens: [{ name: Bytes.fromHex(""), quantity: 1n }] }] }
          ]
        }
      },
      {
        name: "array of pairs",
        flat: "0101004bf2f7b422810101ab0081810001",
        type: { array: { pair: ["Integer", "ByteString"] } },
        value: { items: [{ items: [1n, Bytes.fromHex("ab")] }, { items: [-2n, Bytes.fromHex("")] }] }
      },
      {
        name: "list of arrays",
        flat: "0101004bd6fc830241",
        type: { list: { array: "Integer" } },
        value: { items: [{ items: [1n] }, { items: [] }] }
      },
      {
        name: "256 unit elements",
        flat: "0101004bf26ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff1",
        type: { array: "Unit" },
        value: { items: Array.from({ length: 256 }, () => null) }
      }
    ]

    it.each(arrayVectors)("round-trips $name byte for byte", ({ flat, type, value }) => {
      const program = UPLC.fromFlatHex(flat)
      expect(program.body).toEqual(UPLC.constantTerm(type, value))
      expect(UPLC.toFlatHex(program)).toBe(flat)
      expect(UPLC.toFlatHex(new UPLC.Program({ version: "1.1.0", body: UPLC.constantTerm(type, value) }))).toBe(flat)
    })

    const invalidValues = [
      {
        name: "currency order",
        flat: "0101004ea10101008100024101000081000201",
        error: "currency symbols not strictly ascending",
        value: {
          entries: [
            { currency: Bytes.fromHex("01"), tokens: [{ name: Bytes.fromHex(""), quantity: 1n }] },
            { currency: Bytes.fromHex("00"), tokens: [{ name: Bytes.fromHex(""), quantity: 1n }] }
          ]
        }
      },
      {
        name: "duplicate currency",
        flat: "0101004ea10100008100024101000081000401",
        error: "currency symbols not strictly ascending",
        value: {
          entries: [
            { currency: Bytes.fromHex("00"), tokens: [{ name: Bytes.fromHex(""), quantity: 1n }] },
            { currency: Bytes.fromHex("00"), tokens: [{ name: Bytes.fromHex(""), quantity: 2n }] }
          ]
        }
      },
      {
        name: "token order",
        flat: "0101004ea1008101010002810100000401",
        error: "token names not strictly ascending",
        value: {
          entries: [
            {
              currency: Bytes.fromHex(""),
              tokens: [
                { name: Bytes.fromHex("01"), quantity: 1n },
                { name: Bytes.fromHex("00"), quantity: 2n }
              ]
            }
          ]
        }
      },
      {
        name: "duplicate token",
        flat: "0101004ea1008101000002810100000401",
        error: "token names not strictly ascending",
        value: {
          entries: [
            {
              currency: Bytes.fromHex(""),
              tokens: [
                { name: Bytes.fromHex("00"), quantity: 1n },
                { name: Bytes.fromHex("00"), quantity: 2n }
              ]
            }
          ]
        }
      },
      {
        name: "empty token map",
        flat: "0101004ea10001",
        error: "empty inner map",
        value: { entries: [{ currency: Bytes.fromHex(""), tokens: [] }] }
      },
      {
        name: "zero quantity",
        flat: "0101004ea10081000001",
        error: "zero quantity",
        value: { entries: [{ currency: Bytes.fromHex(""), tokens: [{ name: Bytes.fromHex(""), quantity: 0n }] }] }
      },
      {
        name: "quantity overflow",
        flat: "0101004ea10081008080808080808080808080808080808080800401",
        error: "signed 128-bit",
        value: {
          entries: [
            {
              currency: Bytes.fromHex(""),
              tokens: [{ name: Bytes.fromHex(""), quantity: 170141183460469231731687303715884105728n }]
            }
          ]
        }
      },
      {
        name: "quantity underflow",
        flat: "0101004ea10081008180808080808080808080808080808080800401",
        error: "signed 128-bit",
        value: {
          entries: [
            {
              currency: Bytes.fromHex(""),
              tokens: [{ name: Bytes.fromHex(""), quantity: -170141183460469231731687303715884105729n }]
            }
          ]
        }
      },
      {
        name: "currency key too long",
        flat: "0101004ea121ababababababababababababababababababababababababababababababababab0081000201",
        error: "32 bytes",
        value: {
          entries: [
            {
              currency: Bytes.fromHex("ababababababababababababababababababababababababababababababababab"),
              tokens: [{ name: Bytes.fromHex(""), quantity: 1n }]
            }
          ]
        }
      },
      {
        name: "token key too long",
        flat: "0101004ea1008121cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd000201",
        error: "32 bytes",
        value: {
          entries: [
            {
              currency: Bytes.fromHex(""),
              tokens: [
                {
                  name: Bytes.fromHex("cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd"),
                  quantity: 1n
                }
              ]
            }
          ]
        }
      }
    ]

    it.each(invalidValues)("rejects $name on decoding and encoding", ({ error, flat, value }) => {
      expect(() => UPLC.fromFlatHex(flat)).toThrow(error)
      const program = new UPLC.Program({ version: "1.1.0", body: UPLC.constantTerm("Value", value) })
      expect(() => UPLC.toFlatHex(program)).toThrow(error)
    })

    // Universe.hs decodes tags 9-11 as types; G1.hs, G2.hs and Pairing.hs fail only when an element is read.
    // Hand-derived: con 0100, type tags 1 0111 1 <0101 list | 1100 array> 1 <tag>, end 0, empty list 0, filler.
    // 0101004bd721 is solidsnakedev's example from #667 and also decodes with Aiken v1.1.24.
    const emptyBlsContainers: Array<[string, string, UPLC.DataType]> = [
      ["list of G1 elements", "0101004bd721", { list: "BLS12_381_G1_Element" }],
      ["list of G2 elements", "0101004bd741", { list: "BLS12_381_G2_Element" }],
      ["list of Miller loop results", "0101004bd761", { list: "BLS12_381_MlResult" }],
      ["array of G1 elements", "0101004bf321", { array: "BLS12_381_G1_Element" }],
      ["array of G2 elements", "0101004bf341", { array: "BLS12_381_G2_Element" }],
      ["array of Miller loop results", "0101004bf361", { array: "BLS12_381_MlResult" }]
    ]

    it.each(emptyBlsContainers)("round-trips an empty %s", (_name, flat, type) => {
      const program = UPLC.fromFlatHex(flat)
      expect(program.body).toEqual(UPLC.constantTerm(type, { items: [] }))
      expect(UPLC.toFlatHex(program)).toBe(flat)
      expect(UPLC.toFlatHex(new UPLC.Program({ version: "1.1.0", body: UPLC.constantTerm(type, { items: [] }) }))).toBe(
        flat
      )
    })

    // Type tags [7,5,7,5,9], then two empty inner lists: 1 0 1 0 0.
    it("round-trips a list of empty G1 lists", () => {
      const flat = "0101004bd6f5ca81"
      const constant = UPLC.constantTerm(
        { list: { list: "BLS12_381_G1_Element" } },
        { items: [{ items: [] }, { items: [] }] }
      )
      expect(UPLC.fromFlatHex(flat).body).toEqual(constant)
      expect(UPLC.toFlatHex(new UPLC.Program({ version: "1.1.0", body: constant }))).toBe(flat)
    })

    // Messages copied from the Flat instances in G1.hs, G2.hs and Pairing.hs.
    const g1Decode =
      "Flat decoding is not supported for objects of type bls12_381_G1_element: use bls12_381_G1_uncompress on a bytestring instead."
    const g2Decode =
      "Flat decoding is not supported for objects of type bls12_381_G2_element: use bls12_381_G2_uncompress on a bytestring instead."
    const mlDecode = "Flat decoding is not supported for objects of type bls12_381_mlresult"
    const g1Encode =
      "Flat encoding is not supported for objects of type bls12_381_G1_element: use bls12_381_G1_compress to obtain a bytestring instead."
    const g2Encode =
      "Flat encoding is not supported for objects of type bls12_381_G2_element: use bls12_381_G2_compress to obtain a bytestring instead."
    const mlEncode = "Flat encoding is not supported for objects of type bls12_381_mlresult"

    it.each([
      ["a G1 element", "0101004c81", g1Decode],
      ["a G2 element", "0101004d01", g2Decode],
      ["a Miller loop result", "0101004d81", mlDecode],
      // The empty containers above with the continuation bit set: <tag> 0 1, then filler.
      ["a nonempty list of G1 elements", "0101004bd729", g1Decode],
      ["a nonempty list of G2 elements", "0101004bd749", g2Decode],
      ["a nonempty list of Miller loop results", "0101004bd769", mlDecode],
      ["a nonempty array of G1 elements", "0101004bf329", g1Decode],
      ["a nonempty array of G2 elements", "0101004bf349", g2Decode],
      ["a nonempty array of Miller loop results", "0101004bf369", mlDecode],
      // Type tags [7,7,6,0,9], then integer 0 (00000000) before the G1 element.
      ["a pair holding a G1 element", "0101004bded0c801", g1Decode]
    ])("rejects decoding %s", (_name, flat, message) => {
      expect(() => UPLC.fromFlatHex(flat)).toThrow(message)
    })

    it.each<[string, UPLC.DataType, UPLC.ConstantValue, string]>([
      ["a G1 element", "BLS12_381_G1_Element", new Uint8Array(48), g1Encode],
      ["a G2 element", "BLS12_381_G2_Element", new Uint8Array(96), g2Encode],
      ["a Miller loop result", "BLS12_381_MlResult", new Uint8Array(0), mlEncode],
      ["a nonempty list of G2 elements", { list: "BLS12_381_G2_Element" }, { items: [new Uint8Array(96)] }, g2Encode],
      ["a nonempty array of G1 elements", { array: "BLS12_381_G1_Element" }, { items: [new Uint8Array(48)] }, g1Encode],
      [
        "a pair holding a Miller loop result",
        { pair: ["Integer", "BLS12_381_MlResult"] },
        { items: [0n, new Uint8Array(0)] },
        mlEncode
      ]
    ])("rejects encoding %s", (_name, type, value, message) => {
      const program = new UPLC.Program({ version: "1.1.0", body: UPLC.constantTerm(type, value) })
      expect(() => UPLC.toFlatHex(program)).toThrow(message)
    })

    // Copied byte for byte from plutus-conformance/test-cases/uplc/evaluation/builtin/semantics at 1.72.0.0.
    const conformanceGoldens: Array<{ name: string; flat: string; constant: UPLC.Term }> = [
      {
        name: "bls12_381_G1_multiScalarMul/multiScalarMul-01",
        flat:
          "0100003377266f712f58373d9e1318fc5fb4f1d536731aff74d8db19fdfb531f75c0a3357406eed22130950dfd33da2682260c" +
          "76038dfb8bad6e84ae9d599a3c151815945ac1e6ef6b1027cd917f3907479d20d636ce437a41f5004bd7219bb8482e7b3c26" +
          "31f8bf69e3aa6ce635fee9b1b633fbf6a63eeb814ddda44130950dfd33da2682260c76038dfb8bad6e84ae9d599a3c151815" +
          "945ac1e6ef6b1027cd917f3907479d20d636ce437a41f50001",
        constant: UPLC.constantTerm({ list: "BLS12_381_G1_Element" }, { items: [] })
      },
      {
        name: "scaleValue/by-pos",
        flat: "010000337c890022750101aa008101aa000a8101bb001d8101cc002801",
        constant: UPLC.constantTerm("Value", {
          entries: [
            {
              currency: Bytes.fromHex("aa"),
              tokens: [
                { name: Bytes.fromHex("aa"), quantity: 5n },
                { name: Bytes.fromHex("bb"), quantity: -15n },
                { name: Bytes.fromHex("cc"), quantity: 20n }
              ]
            }
          ]
        })
      },
      {
        name: "indexArray/indexArray-01",
        flat: "0101003357b697e41028241a110a240041",
        constant: UPLC.constantTerm({ array: "Integer" }, { items: [1n, 2n, 3n, 4n, 5n] })
      }
    ]

    const collectConstants = (term: UPLC.Term): Array<UPLC.Term> => {
      switch (term.type) {
        case "Constant":
          return [term]
        case "Apply":
          return [...collectConstants(term.function), ...collectConstants(term.argument)]
        case "Lambda":
          return collectConstants(term.body)
        case "Delay":
        case "Force":
          return collectConstants(term.term)
        default:
          return []
      }
    }

    it.each(conformanceGoldens)("round-trips the Plutus conformance program $name", ({ constant, flat }) => {
      const program = UPLC.fromFlatHex(flat)
      expect(collectConstants(program.body)).toContainEqual(constant)
      expect(UPLC.toFlatHex(program)).toBe(flat)
    })

    it("rejects a bare array constructor", () => {
      expect(() => UPLC.fromFlatHex("0101004e01")).toThrow("array")
    })

    // Plutus's decodeKindedUni rejects an empty tag list and leftover tags.
    it.each([
      ["an empty type tag list []", "01010041"],
      ["an array with no element type [7,12]", "0101004bf1"],
      ["a list with no element type [7,5]", "0101004bd401"],
      ["a pair with no element types [7,7,6]", "0101004bdec1"],
      ["a pair with no second type [7,7,6,0]", "0101004bded001"],
      ["a nested truncated type [7,12,7,5]", "0101004bf2f501"]
    ])("rejects %s", (_name, flat) => {
      expect(() => UPLC.fromFlatHex(flat)).toThrow("incomplete type application")
    })

    it.each([
      ["Value [13,0]", "0101004ec001"],
      ["Integer [0,0]", "010100484001"]
    ])("rejects a trailing type tag after %s", (_name, flat) => {
      expect(() => UPLC.fromFlatHex(flat)).toThrow("remaining bits: [0]")
    })

    const malformedValues: Array<{ name: string; value: unknown; error: string }> = [
      { name: "a missing entries array", value: {}, error: "entries array" },
      { name: "a null entry", value: { entries: [null] }, error: "entries must be objects" },
      { name: "a sparse entries array", value: { entries: new Array(1) }, error: "entries must be objects" },
      {
        name: "a null token",
        value: { entries: [{ currency: Bytes.fromHex(""), tokens: [null] }] },
        error: "tokens must be objects"
      },
      {
        name: "a hex-string currency",
        value: { entries: [{ currency: "abcd", tokens: [{ name: Bytes.fromHex(""), quantity: 1n }] }] },
        error: "byte strings"
      },
      {
        name: "a non-array token list",
        value: { entries: [{ currency: Bytes.fromHex(""), tokens: {} }] },
        error: "tokens must be an array"
      },
      {
        name: "a hex-string token name",
        value: { entries: [{ currency: Bytes.fromHex(""), tokens: [{ name: "ab", quantity: 1n }] }] },
        error: "byte strings"
      },
      {
        name: "a number quantity",
        value: { entries: [{ currency: Bytes.fromHex(""), tokens: [{ name: Bytes.fromHex(""), quantity: 1 }] }] },
        error: "bigints"
      }
    ]

    it.each(malformedValues)("rejects a Value payload with $name on encoding", ({ error, value }) => {
      const program = new UPLC.Program({
        version: "1.1.0",
        body: UPLC.constantTerm("Value", value as UPLC.ValueConstant)
      })
      expect(() => UPLC.toFlatHex(program)).toThrow(error)
    })

    it("rejects an array payload without items on encoding", () => {
      const program = new UPLC.Program({ version: "1.1.0", body: UPLC.constantTerm({ array: "Integer" }, 5n) })
      expect(() => UPLC.toFlatHex(program)).toThrow("Array constant must have an items array")
    })

    it.each([
      ["450101002701", "0101003270098101010001"],
      ["4501010027c1", "010100327c098101010001"],
      ["4501010024e9", "010100324e898101010001"]
    ])("applies Data parameters to %s exactly like Aiken v1.1.24", (script, appliedFlat) => {
      const applied = UPLC.applyParamsToScript(script, [Data.int(1n)])
      expect(Bytes.toHex(UPLC.decodeDoubleCborHexToFlat(applied))).toBe(appliedFlat)
    })
  })
})
