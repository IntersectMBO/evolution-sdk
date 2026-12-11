# @evolution-sdk/evolution

## 0.9.0

### Minor Changes

- [#749](https://github.com/IntersectMBO/evolution-sdk/pull/749) [`fcc75bb`](https://github.com/IntersectMBO/evolution-sdk/commit/fcc75bb904ff96f32040188f496cc92b8c568458) Thanks [@paulobressan](https://github.com/paulobressan)! - Remove the Maestro provider, including `withMaestro`, `MaestroConfig`, and the `@evolution-sdk/evolution/sdk/provider/Maestro` subpath export. Since Maestro's sunset, the `mainnet`, `preprod`, and `preview.gomaestro-api.org` endpoints no longer resolve, so existing `withMaestro` calls already fail.

  Migrate to `withBlockfrost`, `withKoios`, or `withKupmios` instead.

### Patch Changes

- [#710](https://github.com/IntersectMBO/evolution-sdk/pull/710) [`7a25bcd`](https://github.com/IntersectMBO/evolution-sdk/commit/7a25bcd26917ccea1e80698ac70f39b7e3c67df7) Thanks [@jorbuedo](https://github.com/jorbuedo)! - `Assets.getByUnit` reads a dotted unit (`policyId.assetName`), which `Assets.fromUnit` has always accepted. The two disagreed: a value built from a dotted unit answered `0n` when read back with that same string, because the reader sliced the dotted text at 56 characters. `0n` reads as "this asset is not here", so the disagreement was silent. `fromUnit`, `fromRecord` and `getByUnit` now share one parse, and a dot cannot occur in hex, so both spellings stay unambiguous.

  The same shared parse reads a unit case-insensitively. `Bytes.fromHex` accepts either case, so `fromUnit` built an asset from an uppercase unit that `getByUnit` then answered `0n` for, because it compares against `PolicyId.toHex`, which emits lowercase. `getUnits` still emits the canonical lowercase spelling.

  ⚠️ `Assets.fromUnit` accepts one input it rejected before: the concatenated spelling `policyId` followed by `assetName` with no dot, which is what `getUnits` emits. Sharing the parse means a dotless unit longer than 56 characters now splits at 56, where before the whole string was taken as the policy id and failed with a `PolicyId` parse error.

- [#453](https://github.com/IntersectMBO/evolution-sdk/pull/453) [`1ab6e0a`](https://github.com/IntersectMBO/evolution-sdk/commit/1ab6e0a30cedcd7e95fa7c4ed9752ada5fe6aa4d) Thanks [@CodiePP](https://github.com/CodiePP)! - Add Blockchain Applied (BCA) as a built-in provider (`Client.make(...).withBlockchainApplied({ baseUrl, token })`, or `BlockchainAppliedProvider` / `mainnet` / `preprod` / `preview` / `custom` directly). Covers the full `ProviderEffect` interface: `getProtocolParameters`, `getUtxos`, `getUtxosWithUnit`, `getUtxoByUnit`, `getUtxosByOutRef`, `getDelegation`, `getDatum`, `awaitTx`, `submitTx`, and `evaluateTx`.

- [#709](https://github.com/IntersectMBO/evolution-sdk/pull/709) [`36dd2e4`](https://github.com/IntersectMBO/evolution-sdk/commit/36dd2e47e894a48da007c3113b88c5e5e569257c) Thanks [@jorbuedo](https://github.com/jorbuedo)! - Decoding a transaction body refuses a key the schema does not model, instead of dropping it. The decoder reads its fields by key, so a key it never reads is absent from the result and missing from the re-encode: measured on a mainnet transaction, a body given one extra key went in at 1271 bytes and came back out as the original 1268, byte for byte, with nothing raised, as a different transaction with a different id. Every valid Conway body key is modelled, so an unmodelled key is either a pre-Conway field this schema cannot represent or a field from a newer era, and carrying the bytes through would let a wallet sign a field it cannot display.

- [#730](https://github.com/IntersectMBO/evolution-sdk/pull/730) [`ecde19d`](https://github.com/IntersectMBO/evolution-sdk/commit/ecde19d3943d56f0156d20a96ead5abf2ebebbf3) Thanks [@emmanuel-musau](https://github.com/emmanuel-musau)! - The CIP-30 wallet decodes the UTxOs `getUtxos` returns with `TxOut` instead of the deprecated `TransactionOutput`, building each `UTxO` straight from the decoded fields. The `UTxO`s it returns are unchanged.

- [#714](https://github.com/IntersectMBO/evolution-sdk/pull/714) [`ab8cfd6`](https://github.com/IntersectMBO/evolution-sdk/commit/ab8cfd601a0381af914c86fae60c6148b5ceb61a) Thanks [@emmanuel-musau](https://github.com/emmanuel-musau)! - `authCommitteeHot` and `resignCommitteeCold` now build with a Plutus-script cold credential. The builder emits the certificate's redeemer at the certificate's index and evaluates it. Before, neither transaction assembly nor script evaluation matched the committee cold credential to its certificate, so the build failed in evaluation.

  A redeemer that the builder cannot place at an index now fails `build()` and names the redeemer key. Before, the builder logged a warning and left the redeemer out of the transaction, which the node then rejected. `mintAssets` no longer registers a redeemer for a policy whose amounts are all zero, since that policy is not minted.

- [#711](https://github.com/IntersectMBO/evolution-sdk/pull/711) [`cd2d9b3`](https://github.com/IntersectMBO/evolution-sdk/commit/cd2d9b377ab93f196d539f1bca41abc985687e5d) Thanks [@jorbuedo](https://github.com/jorbuedo)! - `NativeScripts.toJSON` refuses a `slot` or `required` outside ±`Number.MAX_SAFE_INTEGER` instead of truncating it. The cardano-cli JSON form carries both as JSON numbers, so a `uint64` slot above 2^53-1 has no exact representation in it, and `Number(slot)` returned a different slot with no error; `required` is an `int64` the ledger allows to be negative, so the lower bound is reachable the same way. A script decoded from the chain may carry either, so this was reachable on read, not only when authoring a script. The refusal is the module's `NativeScriptError`, so callers can catch it by tag.

  `NativeScript`'s `Hash.symbol` now hashes the variant structurally instead of routing through `toJSON`, so such a script still hashes and compares. The structural hash also hashes a key hash from its bytes rather than its container, which keeps `Equal.equals` true for a `Buffer` and a `Uint8Array` over the same bytes.

- [#712](https://github.com/IntersectMBO/evolution-sdk/pull/712) [`1d9c06a`](https://github.com/IntersectMBO/evolution-sdk/commit/1d9c06a257779fd54a7f791a50a90c447771301b) Thanks [@jorbuedo](https://github.com/jorbuedo)! - `TransactionOutput` is deprecated in favour of `TxOut`. It is a second, parallel model of a transaction output (`address: AddressEras`, `amount: Value`, a Shelley and a Babbage class) while `TxOut` carries the one `TransactionBody`, the builders and the sdk use (`address: Address`, `assets: Assets`, one class for both eras). Both are public under names that give no hint which is which, and they reject each other: an output built with `TransactionOutput` cannot go into a `TransactionBody`. Nothing is removed or re-pointed, so no caller breaks.

  Every export of the module carries the tag, each naming its `TxOut` counterpart, since TypeScript cannot deprecate a namespace re-export and a tag on the module alone reaches no caller.

## 0.8.0

### Minor Changes

- [#707](https://github.com/IntersectMBO/evolution-sdk/pull/707) [`cd6c9d4`](https://github.com/IntersectMBO/evolution-sdk/commit/cd6c9d4ae6d0db25d57cd8e2e891ce4e854270a3) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - The transaction builder now spends outputs that hold a datum hash. `collectFrom` takes the datum of each such input in a new `datums` field, and `build({ onMissingDatum: "provider" })` fetches the missing ones with `provider.getDatum`. Before, the builder left the datum out of the witness set, and the node rejected the spend.

  ```ts
  const datum = await client.getDatum(utxo.datumOption)
  await client
    .newTx()
    .collectFrom({ inputs: [utxo], redeemer, datums: [datum] })
    .attachScript({ script })
    .build()

  // or fetch each missing datum during the build
  await client
    .newTx()
    .collectFrom({ inputs: [utxo], redeemer })
    .attachScript({ script })
    .build({ onMissingDatum: "provider" })
  ```

  A spend of a datum-hash output at a Plutus script address now fails at `build()` when its datum is neither given nor fetched, and the error names each such input. Code that added the datum to the built transaction by hand should pass it to `collectFrom` instead.

  The `onMissingDatum: "provider"` lookup only finds datums an earlier transaction published, and outputs this SDK locks never publish theirs. For those, keep the datum and pass it to `collectFrom`.

  - The built-in providers' `getDatum` keeps the bytes it fetched, through `OriginalBytes`. The witness set and the script data hash write a datum with those bytes, whatever the codec options say, because the datum hash covers them. A datum without recorded bytes is written with the `plutusData` options, as before.
  - The builder matches each given datum to its input by hashing the bytes it will write. It fails when a given datum belongs to no spent input.
  - The fee now counts the witness datums.
  - `TransactionWitnessSet` keeps each datum as the same object when it is built from another witness set, so the recorded bytes survive signing.
  - `SignBuilder.assemble` keeps the transaction's own datums and drops the datums of the given witness sets, since the body's script data hash covers only its own.
  - `TxBuilderState` has a new `datums` field.

- [#667](https://github.com/IntersectMBO/evolution-sdk/pull/667) [`04c4541`](https://github.com/IntersectMBO/evolution-sdk/commit/04c4541a8631961587d3924df6c025e49f5e1c21) Thanks [@nemo83](https://github.com/nemo83)! - Support Plutus builtin IDs 87–105 (Plutus 1.72.0.0; 101–105 are not yet enabled on any protocol version) and Flat constants for native Value and arrays in UPLC decoding, encoding, and parameter application. Scripts produced by Aiken v1.1.24 can now round-trip and accept parameters without failing on the new builtins or Value constants. This adds serialization support only; it does not enable builtins on a network or evaluate scripts.

  Represent arrays with `{ array: elementType }` and an `{ items: [...] }` payload. Represent native Value constants with the exported `ValueConstant` type: `{ entries: [{ currency: Uint8Array, tokens: [{ name: Uint8Array, quantity: bigint }] }] }`. Encoding and decoding reject unordered or duplicate keys, keys longer than 32 bytes, empty token maps, zero quantities, and quantities outside the signed 128-bit range. Encoding also rejects wrongly shaped Value and array payloads with a `UPLCError`.

  BLS12-381 type tags 9–11 now decode as the types `BLS12_381_G1_Element`, `BLS12_381_G2_Element` and `BLS12_381_MlResult`, as in Plutus, so an empty list or array of BLS elements round-trips, as in the `multiScalarMul` conformance programs. Decoding or encoding a BLS element itself still throws, because Plutus gives these elements no Flat form.

  Constant type decoding now matches Plutus's `decodeKindedUni`. A missing type tag was previously read as `Unit`, so `[]` decoded as a unit and a truncated application such as `[7, 5]` as a list of units, and a single trailing `0` tag was ignored, so `[0, 0]` decoded as an integer. Both are now rejected, because re-encoding them changed the script bytes. Previously every type containing tag 12 or 13 was rejected, because arrays and Value were not supported.

### Patch Changes

- [#706](https://github.com/IntersectMBO/evolution-sdk/pull/706) [`79ee853`](https://github.com/IntersectMBO/evolution-sdk/commit/79ee85393a3dcb5564d77fefae6bdaa684ed8ed7) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - The Blockfrost provider now reports an output that holds a datum hash with a `DatumHash` datum option, as Koios, Maestro and Kupmios do. Before, `getUtxos`, `getUtxosWithUnit`, `getUtxoByUnit` and `getUtxosByOutRef` fetched the datum behind each hash and returned it as an `InlineDatum`, so the UTxO did not match the chain. Re-encoding such a UTxO wrote an inline datum where the chain holds a hash, and the builder could not see that spending it needs the datum in the witness set. Code that read a hash output's datum from `datumOption.data` should call `getDatum(datumHash)` instead. The UTxO queries also make one request fewer for each datum-hash output.

- [#702](https://github.com/IntersectMBO/evolution-sdk/pull/702) [`0092feb`](https://github.com/IntersectMBO/evolution-sdk/commit/0092feb3698e40178449bb818080976e8f8b0787) Thanks [@nemo83](https://github.com/nemo83)! - UPLC Flat decoding now rejects `constr` and `case` terms in a program whose version is below 1.1.0, as Plutus's `decodeTerm` does. It also reads the `constr` tag as Plutus's Word64 decoder does, rejecting a value of 2^64 or more and an encoding longer than ten 7-bit chunks. Before, such programs decoded without error. The encoder now refuses `constr` and `case` before 1.1.0 and `constr` tags above 2^64 - 1; before, it wrote e.g. `(program 1.0.0 (constr 0))` as `0100008001`, which Plutus cannot decode.

  Program version components are now read and written as Flat naturals, as in Plutus. Before, each was a single byte, so a component of 128 or more was misread, and one of 256 or more was truncated: `257.0.0` was written as `1.0.0`. Versions with every component below 128 encode to the same bytes as before.

## 0.7.1

### Patch Changes

- [#689](https://github.com/IntersectMBO/evolution-sdk/pull/689) [`68ee868`](https://github.com/IntersectMBO/evolution-sdk/commit/68ee868e649ef30146fcf1c6728c14f8c7c4c84f) Thanks [@nemo83](https://github.com/nemo83)! - Fix the Flat IDs of six BLS12-381 builtins in UPLC. Plutus assigns `bls12_381_G1_compress`, `bls12_381_G1_uncompress` and `bls12_381_G1_hashToGroup` to IDs 58, 59 and 60, and the G2 variants to 65, 66 and 67. `BuiltinFunctions` had `hashToGroup` first, so decoding a script reported the wrong builtin name, and a term built with `builtinTerm("bls12_381_G1_compress")` encoded as `bls12_381_G1_uncompress`. Decoding and re-encoding an existing script was not affected, because both directions used the same wrong table. Code that matched on these names after decoding, or built terms with them, now gets the Plutus meaning.

- [#691](https://github.com/IntersectMBO/evolution-sdk/pull/691) [`dcd54c1`](https://github.com/IntersectMBO/evolution-sdk/commit/dcd54c13ab0c9e3f9144e1b2a405ffcf5e299b50) Thanks [@nemo83](https://github.com/nemo83)! - UPLC Flat decoding now rejects a program with input left after its final filler, or with no final filler, as Plutus does (`postAlignedDecoder` with `strictDecoder`). Before, decoding stopped after the first complete term and ignored the rest. A script that was misread or truncated therefore decoded without error, and `applyParamsToScript` or a re-encode could silently produce a different, shorter script.

## 0.7.0

### Minor Changes

- [#652](https://github.com/IntersectMBO/evolution-sdk/pull/652) [`f4e7823`](https://github.com/IntersectMBO/evolution-sdk/commit/f4e7823e2dc8e92c37d5d103c65b0ad0520b2401) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - `build()` takes a new `codecOptions` option, the CBOR options to encode the transaction with. The builder computes the fee, the size limit, the minimum UTxO of payment, change and collateral return outputs, the script data hash and the auxiliary data hash over that encoding. The built transaction keeps the encoding through `sign()`, `partialSign()`, `signWithWitness()`, `assemble()` and `submit()`, and evaluators and providers write the same bytes.

  ```ts
  const signBuilder = await client
    .newTx()
    .payToAddress({ address, assets })
    .build({ codecOptions: CBOR.TX_CANONICAL_OPTIONS })
  const txHash = await (await signBuilder.sign()).submit()
  ```

  For a transaction that hardware wallet tooling witnesses, pass `CBOR.TX_HW_CLI_OPTIONS`. Before it witnesses a transaction, that tooling checks that the map keys are in bytewise order, and `CBOR.TX_CANONICAL_OPTIONS` writes them in length-first order.

  The build fails when the options write a native script in the witness set with other bytes than the default options, as options with indefinite arrays do. The ledger hashes the written bytes, so the script would no longer match its script hash.

  Before, the builder always hashed the default encoding, so a transaction written with `CBOR.TX_CANONICAL_OPTIONS` carried a stale script data hash and auxiliary data hash.

  With no `codecOptions`, `CBOR.TX_DEFAULT_OPTIONS` or `CBOR.CML_DEFAULT_OPTIONS`, every byte, transaction id, fee and signature stays the same.

  `Transaction.withCodecOptions(tx, options)` records options for a transaction. `Transaction.toCBORBytes` and `Transaction.toCBORHex` then use them when the caller passes no options. Options passed explicitly, other than `CBOR.TX_DEFAULT_OPTIONS` and `CBOR.CML_DEFAULT_OPTIONS`, come first, then the encoding a decoded transaction was read from, then the recorded options. `Transaction.addVKeyWitnesses` keeps the recorded options.

  The chain `txHash` and the seed and private key wallets now hash the body bytes the transaction is written with. Some valid bytes decode to a `Transaction` that the default encoder writes differently, such as a body with its keys in another order. Given such a `Transaction`, `signTx` now signs the decoded body bytes and gives the signature it gives for the hex. Before, it signed a re-encoded body, and the node rejected the witness.

- [#650](https://github.com/IntersectMBO/evolution-sdk/pull/650) [`4c0ac79`](https://github.com/IntersectMBO/evolution-sdk/commit/4c0ac790b38517017f672cbc721e5ecab3d563c1) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - `CBOR.CodecOptions` takes a `keyOrder` option, the order of map keys when the encoder sorts them: in canonical mode, and in custom mode with `sortMapKeys: true`.

  - `"lengthFirst"`, the default, puts the shorter encoded key first and orders keys of equal length bytewise (RFC 7049 Section 3.9).
  - `"bytewise"` orders the encoded keys bytewise, and a key that is a prefix of another comes first (RFC 8949 Section 4.2.1).

  ```ts
  const datum = Data.map([
    [1000n, 1n],
    [-1n, 2n]
  ])
  Data.toCBORHex(datum, CBOR.CANONICAL_OPTIONS) // a220021903e801: -1 (20) is shorter than 1000 (1903e8)
  Data.toCBORHex(datum, CBOR.HW_CLI_OPTIONS) // a21903e8012002: 1000 (19...) sorts before -1 (20)
  ```

  Two new presets write the bytewise order, which hardware wallet tooling checks before it witnesses a transaction:

  - `CBOR.HW_CLI_OPTIONS`: `{ mode: "canonical", keyOrder: "bytewise" }`.
  - `CBOR.TX_HW_CLI_OPTIONS`: `CBOR.HW_CLI_OPTIONS` for both `ledger` and `plutusData`.

  No preset passes that check when a redeemer or a witness datum holds a byte string over 64 bytes, the bytes of a bignum included. Plutus requires such a string in 64-byte chunks, and the check requires it in one piece.

  Every existing preset writes the same bytes as before. `CBOR.CANONICAL_OPTIONS` and `CBOR.TX_CANONICAL_OPTIONS` keep the length-first order, and their documentation now cites RFC 7049 Section 3.9 for it instead of RFC 8949 Section 4.2.1.

- [#617](https://github.com/IntersectMBO/evolution-sdk/pull/617) [`98e8b38`](https://github.com/IntersectMBO/evolution-sdk/commit/98e8b380ef6f1b747c65e4be39f75308c55423fa) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Plutus data is now encoded by default with `CBOR.PLUTUS_DATA_OPTIONS`, the layout the node writes: non-empty lists and constructor fields indefinite, maps definite. Before, the default was `CBOR.CML_DATA_DEFAULT_OPTIONS`, which also wrote non-empty maps indefinite. `Data.DEFAULT_CBOR_OPTIONS` and `CBOR.TX_DEFAULT_OPTIONS.plutusData` are now `CBOR.PLUTUS_DATA_OPTIONS`, and `CBOR.toTxCodecOptions` maps `CBOR.CML_DEFAULT_OPTIONS` to it.

  Only data that holds a non-empty map changes, and only in its map headers. `Data.map([[1n, 2n]])` was `bf0102ff` and is now `a10102`. For such data these change:

  - datum hashes from `Data.toDatumHash`, which now match the hashes the node computes
  - inline datums, witness datums and redeemer data in new transactions
  - script data hashes of transactions that carry such datums or redeemers

  Applied script hashes do not change, since `UPLC.applyParamsToScript` already used `CBOR.PLUTUS_DATA_OPTIONS`. Decoding is unchanged, and a decoded transaction keeps the original bytes of its datums and redeemers.

  To keep the old bytes, pass the old options:

  ```ts
  Data.toDatumHash(datum, CBOR.CML_DATA_DEFAULT_OPTIONS)
  Transaction.toCBORHex(tx, { ledger: CBOR.CML_DEFAULT_OPTIONS, plutusData: CBOR.CML_DATA_DEFAULT_OPTIONS })
  ```

  The transaction options cover inline datums, witness datums and redeemer data, so the second call keeps the old bytes for all three.

  `CBOR.CML_DATA_DEFAULT_OPTIONS` is deprecated in favor of `CBOR.PLUTUS_DATA_OPTIONS`. It keeps its bytes, but matches no tool exactly, so use it only to reproduce bytes and datum hashes written before this release.

- [#618](https://github.com/IntersectMBO/evolution-sdk/pull/618) [`4e748e6`](https://github.com/IntersectMBO/evolution-sdk/commit/4e748e6a6925773a8be3802e6aa6fabee10cfffd) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - A new inline datum is now written with the `plutusData` transaction options, as witness datums and redeemer data are. Before, it was written with `Data.DEFAULT_CBOR_OPTIONS` whatever options the caller passed to the transaction encoder.

  ```ts
  const datum = Data.map([[1n, 2n]])
  // Before: 24(h'a10102') under every option set
  // Now: 24(h'bf0102ff'), the bytes Data.toCBORHex(datum, CBOR.CML_DATA_DEFAULT_OPTIONS) gives
  Transaction.toCBORHex(tx, { ledger: CBOR.CML_DEFAULT_OPTIONS, plutusData: CBOR.CML_DATA_DEFAULT_OPTIONS })
  ```

  The encoders and schemas of `TransactionBody`, `TxOut`, `TransactionOutput` and `DatumOption` take `CBOR.TxCodecOptions` and default to `CBOR.TX_DEFAULT_OPTIONS`. Plain `CBOR.CodecOptions` are still accepted, read as `CBOR.toTxCodecOptions` reads them. `DatumOption.makeFromCDDL` and `TxOut.makeFromCDDL` build the CDDL schema for given `plutusData` options.

  With no options, `CBOR.TX_DEFAULT_OPTIONS` or `CBOR.CML_DEFAULT_OPTIONS`, every byte stays the same. Under other options only the bytes inside tag 24 change, so the transaction id of a transaction with a new inline datum changes. A decoded inline datum keeps its bytes, and an inline datum added to a decoded transaction is written with the default options.

- [#616](https://github.com/IntersectMBO/evolution-sdk/pull/616) [`6f6a471`](https://github.com/IntersectMBO/evolution-sdk/commit/6f6a471fbf580be4433222f1855987f1b21777a9) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Plutus data now has its own encoder, so three kinds of value get the bytes the node writes under every option preset. Their bytes and datum hashes change:

  - A constructor index above 127 writes its `[index, fields]` pair as a definite two-item array. `Data.constr(128n, [1n])` was `d8669f18809f01ffff` and is now `d8668218809f01ff`.
  - The integer -2^64 is a plain negative integer, `3bffffffffffffffff`, where it was a negative bignum.
  - A bignum whose bytes are longer than 64 is written in 64-byte chunks, as a long byte string already was.

  `Data.toCBORBytes`, `Data.toCBORHex`, `Data.toDatumHash` and the encode side of `Data.FromCBORBytes` and `Data.FromCBORHex` use the new encoder, and so do redeemers, witness datums, inline datums, UPLC data constants and `Redeemers.toScriptDataHash`. All other data keeps its bytes under every preset. Decoding is unchanged. `Data.toCBORBytes` and `Data.toCBORHex` no longer validate their input with the schema first; a value that is not Plutus data now throws `DataError` instead of `ParseError`.

  The CBOR encoder also writes -2^64 as `3bffffffffffffffff`. When a decoded transaction or witness set is written back, an integer decoded from a bignum tag keeps that tag, so a decoded -2^64 keeps its bytes in either form.

- [#610](https://github.com/IntersectMBO/evolution-sdk/pull/610) [`a1b619b`](https://github.com/IntersectMBO/evolution-sdk/commit/a1b619b480e96f91f5891200cca4d7d1ea78aad8) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Witness datums and redeemer data are now written with their own Plutus data options. Before, the witness set wrote them with the transaction options, so a datum in the witness set did not match the bytes its datum hash covers.

  `CBOR.TxCodecOptions` holds two sets of options. `ledger` is for ledger structures: the body, the witness set, and the containers that hold datums and redeemers. `plutusData` is for Plutus data items: new inline datums, witness datums and redeemer data. Two presets come with it:

  - `CBOR.TX_DEFAULT_OPTIONS`: `ledger` is `CBOR.CML_DEFAULT_OPTIONS` and `plutusData` is `CBOR.PLUTUS_DATA_OPTIONS`, the `Data` default.
  - `CBOR.TX_CANONICAL_OPTIONS`: `CBOR.CANONICAL_OPTIONS` for both.

  The encoders and schemas of `Transaction`, `TransactionWitnessSet`, `Redeemers` and `Redeemer`, and `Redeemers.toScriptDataHash`, take `CBOR.TxCodecOptions` and default to `CBOR.TX_DEFAULT_OPTIONS`:

  ```ts
  Transaction.toCBORHex(tx)
  Transaction.toCBORHex(tx, CBOR.TX_CANONICAL_OPTIONS)
  Transaction.toCBORHex(tx, { ledger: CBOR.CML_DEFAULT_OPTIONS, plutusData: CBOR.PLUTUS_DATA_OPTIONS })
  ```

  Plain `CBOR.CodecOptions` are still accepted, read as `CBOR.toTxCodecOptions` reads them: the options serve as both, except that `CBOR.CML_DEFAULT_OPTIONS` writes Plutus data with `CBOR.PLUTUS_DATA_OPTIONS`, as passing no options does. Decoded datums and redeemers keep their bytes, and a datum or redeemer added to a decoded transaction is written with the default Plutus data options.

  Script transactions whose redeemer data or witness datums hold a non-empty list, map or constructor fields change bytes. Simple data such as `Data.constr(0n, [])` or an integer keeps its bytes. The builder wrote redeemer data definite, for example `d87982a101028103`, and now writes it in the data default with indefinite lists and constructor fields and a definite map: `d8799fa101029f03ffff`. To keep the old redeemer layout, pass `{ ledger: CBOR.CML_DEFAULT_OPTIONS, plutusData: CBOR.CML_DATA_DEFINITE_OPTIONS }` to the encoders and to `Redeemers.toScriptDataHash`. That call also writes new inline datums fully definite.

- [#613](https://github.com/IntersectMBO/evolution-sdk/pull/613) [`0656f6a`](https://github.com/IntersectMBO/evolution-sdk/commit/0656f6ace84a2094aff64807d340d18be099fb60) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - A proposal procedure now requires an anchor. The ledger has no null anchor for a proposal, so the node rejected a transaction whose proposal had one as malformed. Before, `ProposalProcedure` accepted `anchor: null` and wrote it as CBOR null.

  `ProposalProcedure.anchor`, the `anchor` parameter of `ProposalProcedures.single` and `ProposeParams.anchor` for `propose()` are now `Anchor.Anchor`. Decoding a proposal procedure with a null anchor fails. Callers that passed `null` must pass an anchor with the metadata URL and hash of the proposal. Voting procedure anchors can still be null.

### Patch Changes

- [#654](https://github.com/IntersectMBO/evolution-sdk/pull/654) [`22a848c`](https://github.com/IntersectMBO/evolution-sdk/commit/22a848ce3f0a3cda88a5bb37b8d806bb35cb1107) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - `Transaction.addVKeyWitnessesHex` and `Transaction.addVKeyWitnessesBytes` now write the vkey witnesses key at its ascending position when the decoded witness set keys ascend. A transaction that passes a hardware wallet's canonical check stays canonical after each signature, so a second hardware wallet can witness it.

  This changes the bytes these functions write by default. Signing an unsigned transaction whose witness set holds keys 5 and 7 now writes key 0 first, where it came last before. The transaction id, the body bytes and the bytes of each existing entry stay the same. The same holds for `Transaction.addVKeyWitnesses` followed by `Transaction.toCBORHex`, and for a key added through `Transaction.toCBORHexWithFormat` or `TransactionWitnessSet.toCBORHexWithFormat`. A witness set whose decoded keys do not ascend still gets the new key last.

- [#663](https://github.com/IntersectMBO/evolution-sdk/pull/663) [`66e0230`](https://github.com/IntersectMBO/evolution-sdk/commit/66e0230fd9a65eb480940178b22c9131e049fa3b) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - The CBOR decoder no longer reads past the end of its input or trusts a declared array or map length that the input cannot hold. The five bytes `9a7fffffff` declare an array of 2^31 - 1 items, and `CBOR.fromCBORHex` and `Transaction.fromCBORHex` allocated for them until the process ran out of memory. The map form `ba7fffffff` ran for tens of seconds. The decoder also read a 4-byte length of 2^31 or more as a negative number, so the seven bytes `9f7afffffffbff` decoded the same item over and over until memory ran out. It now reads lengths unsigned. All of these now throw `CBORError` at once, as other truncated input already did. Well-formed CBOR decodes as before.

- [#608](https://github.com/IntersectMBO/evolution-sdk/pull/608) [`04c4ec3`](https://github.com/IntersectMBO/evolution-sdk/commit/04c4ec32476c1803964b3d1e71effcd0d38c76dd) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - A decoded transaction now keeps the original bytes of witness datums and redeemers that contain a Plutus data map whose keys hold byte strings. This covers byte-string keys, list and constructor keys that contain them, and repeated keys. Before, re-encoding the transaction or adding a witness with `Transaction.addVKeyWitnessesHex` rewrote the value under each such key, so the node reported a script data hash mismatch.

- [#677](https://github.com/IntersectMBO/evolution-sdk/pull/677) [`da1c3ca`](https://github.com/IntersectMBO/evolution-sdk/commit/da1c3caf0b40b52395f3af10e6ea0a565141a7ca) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Decoding no longer fails on data nested thousands of levels deep. `Data.fromCBORHex("81".repeat(1250) + "00")`, a list nested 1,250 levels deep, threw `ParseError` over "Maximum call stack size exceeded", and `CBOR.fromCBORHex` threw `RangeError` from about 1,700 levels. The ledger accepts data nested as deep as a transaction allows. One UTxO holding such a datum made `getUtxos` fail for its whole address on Blockfrost and Kupmios, and in CIP-30 wallets. The CBOR decoder now passes anything deeper than 64 levels to a decoder that keeps its place on an explicit stack. The conversion from CBOR to Plutus data no longer recurses, so data of any depth decodes.

  - `Data.fromCBORBytes` and `Data.fromCBORHex` decode directly instead of through the `Data.FromCBORBytes` schema; the 24,000 golden test datums decode in 75 ms instead of 5.5 s. They still throw `ParseError` with the same message underneath, without the schema path lines above it.
  - The providers build each decoded inline datum without validating it a second time.
  - Koios and Maestro still fail from about 1,250 levels, in the JSON parsing of their responses. Encoding, comparing and hashing such data still recurse.

- [#656](https://github.com/IntersectMBO/evolution-sdk/pull/656) [`cc277be`](https://github.com/IntersectMBO/evolution-sdk/commit/cc277be41a39147ed05f259fd97f8790e2f993d1) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - The builder now computes the fee with the redeemer indices the transaction is written with. Before, the fee estimate numbered redeemers 0, 1, 2 and so on, and a real index of 24 or more takes one more CBOR byte. A script transaction with two or more redeemers at index 24 or later, such as two script inputs that sort after 24 other inputs, paid too small a fee, and the node rejected it.

  The fee changes only where a redeemer's index and its old number take a different number of bytes. Each redeemer at index 24 or more whose old number was under 24 adds the fee of one byte. With 25 or more redeemers, the reverse case removes one. Every other transaction keeps its bytes.

- [#654](https://github.com/IntersectMBO/evolution-sdk/pull/654) [`22a848c`](https://github.com/IntersectMBO/evolution-sdk/commit/22a848ce3f0a3cda88a5bb37b8d806bb35cb1107) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - `SignBuilder.signWithWitness` now keeps the transaction's own witness set and adds the vkey and bootstrap witnesses of the given set. Before, it built the signed transaction from the given set alone. A Plutus transaction signed with only the vkey witnesses a hardware wallet returns lost its scripts, datums and redeemers. It skips a vkey witness the transaction already holds and adds a repeated one once. It ignores scripts, datums and redeemers in the given set, since the body's script data hash covers the transaction's own.

- [#655](https://github.com/IntersectMBO/evolution-sdk/pull/655) [`d0ef3e8`](https://github.com/IntersectMBO/evolution-sdk/commit/d0ef3e85a26402a2c35877b48c225786065bdb13) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - The redeemer `Data.int(0n)` now works in every builder operation. A Plutus integer is a `bigint`, so that redeemer is `0n`, and the operations tested the redeemer for truthiness. `collectFrom` and the stake operations, such as `withdraw`, failed with "Redeemer required". The DRep and committee operations and `vote` dropped the redeemer, so the build failed later. `mintAssets` dropped it without an error and built a transaction with no mint redeemer. The operations now test whether a redeemer was given, as `propose` already did.

## 0.6.0

### Minor Changes

- [#606](https://github.com/IntersectMBO/evolution-sdk/pull/606) [`b1770ea`](https://github.com/IntersectMBO/evolution-sdk/commit/b1770ea7931b180337c996db7326c2073093c85a) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - The new `CBOR.PLUTUS_DATA_OPTIONS` preset encodes Plutus data in the layout the node writes. It writes non-empty lists and constructor fields with indefinite length, maps with definite length, the empty list as `80`, and the empty map as `a0`.

  `UPLC.applyParamsToScript` and `UPLC.dataConstant` now encode parameters with `PLUTUS_DATA_OPTIONS` by default, so a map parameter gives the same bytes and script hash as `aiken blueprint apply`. Before, a map parameter became a list of pairs, which is a different value and gives a different script hash. Scripts applied with map parameters therefore get a new hash.

  `CBOR.AIKEN_DEFAULT_OPTIONS` now matches Aiken `cbor.serialise()`, which writes `Pairs` as a definite map, and is deprecated in favor of `PLUTUS_DATA_OPTIONS`. The new `CBOR.CML_DATA_DEFINITE_OPTIONS` writes lists and maps with definite length, like CML `PlutusData.to_cbor_hex()`. `CBOR.CARDANO_NODE_DATA_OPTIONS` is deprecated in favor of it, since the node does not write that layout.

  The default for `Data` encoding stays `CBOR.CML_DATA_DEFAULT_OPTIONS`, and transaction encoding is unchanged.

## 0.5.19

### Patch Changes

- [#603](https://github.com/IntersectMBO/evolution-sdk/pull/603) [`9008ebc`](https://github.com/IntersectMBO/evolution-sdk/commit/9008ebc135640d8d05cff896e298bb50635250a6) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Decoding then re-encoding a transaction now keeps each inline datum's original bytes, so adding witnesses to a decoded transaction keeps its transaction id. Previously the encoder rewrote an inline datum whose layout differed from the default, for example turning a definite map `a10102` into `bf0102ff`.

- [#599](https://github.com/IntersectMBO/evolution-sdk/pull/599) [`b9d1d5e`](https://github.com/IntersectMBO/evolution-sdk/commit/b9d1d5ebee0c75d197fabb42ea0eea9e24e05f76) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - `Redeemers.toScriptDataHash` now encodes datums with the codec options it is given. Before, it applied the options to the redeemers only and always wrote datums in the default Plutus data encoding. A hash requested with `CBOR.CANONICAL_OPTIONS` then did not match a witness set holding canonical datums, and the node rejected the transaction. Calls without options produce the same hashes as before.

## 0.5.18

### Patch Changes

- [#595](https://github.com/IntersectMBO/evolution-sdk/pull/595) [`efb96b4`](https://github.com/IntersectMBO/evolution-sdk/commit/efb96b43a69800319e98ee35958d3ebb8b0fec06) Thanks [@katomm](https://github.com/katomm)! - `.propose()` can now run the constitution's guardrail script. `ProposeParams` takes an optional `redeemer` (and `label`), which the builder adds under the propose purpose at the proposal's index, evaluates and balances like any other script redeemer. Provide the guardrail script with `.attachScript()` or `.readFrom()`. This makes `TreasuryWithdrawalsAction` and `ParameterChangeAction` submittable on networks whose constitution has a guardrail, such as mainnet. The build now fails early when a proposal with a Plutus `policyHash` has no redeemer or no guardrail script, when a redeemer is given for a proposal that runs no guardrail, or when a self redeemer is passed.

  Native scripts carried by a spent input are now recognized for voters, certificates and proposals, and their signers are counted in the fee estimate.

  The devnet `ConwayGenesis` type accepts an optional `constitution.script` guardrail hash.

## 0.5.17

### Patch Changes

- [#506](https://github.com/IntersectMBO/evolution-sdk/pull/506) [`750b753`](https://github.com/IntersectMBO/evolution-sdk/commit/750b75329a91b2b08ddcb41976091b9c36beab55) Thanks [@dependabot](https://github.com/apps/dependabot)! - `Bech32.FromBytes` failed on strings longer than 90 characters, such as base addresses, when `@scure/base` 2.4 or later was installed. That version made `bech32.decodeToBytes` enforce the 90-character BIP-173 limit by default, and the SDK called it without a limit. It now passes no limit, as every other bech32 decode in the SDK already does.

## 0.5.16

### Patch Changes

- [#566](https://github.com/IntersectMBO/evolution-sdk/pull/566) [`3f6e357`](https://github.com/IntersectMBO/evolution-sdk/commit/3f6e35725f79e301f55e84bc2c886f2c0c39503f) Thanks [@yanggu0t](https://github.com/yanggu0t)! - Add an optional codec options argument to `AuxiliaryData.toHash`. The function always hashed the default encoding. A caller that serialized a transaction with canonical or custom options therefore got an auxiliary data hash that did not match the auxiliary data in that transaction. It now hashes the encoding the given options produce, and without options it returns the same hash as before.

- [#533](https://github.com/IntersectMBO/evolution-sdk/pull/533) [`f413154`](https://github.com/IntersectMBO/evolution-sdk/commit/f41315474634e8c3b2668f864bd7ffcd80e6e9f2) Thanks [@emmanuel-musau](https://github.com/emmanuel-musau)! - Send exact 64-bit amounts in the Ogmios, Koios and Blockfrost `evaluateTx` requests. The additional UTxO amounts were converted through `Number()`, which rounds anything above 2^53-1 ([#406](https://github.com/IntersectMBO/evolution-sdk/issues/406), [#455](https://github.com/IntersectMBO/evolution-sdk/issues/455)). The request bodies are now described with schemas whose amounts encode through `JSON.rawJSON` as exact unquoted integers. That needs Node 21+, Chrome 114, Firefox 135 or Safari 18.4; older runtimes fail such a request with a typed error instead of rounding. Blockfrost now also sends native assets under `assets`, the only place the Ogmios v5 evaluator it uses by default reads them, so tokens are no longer dropped from evaluation. The `Provider` interface is unchanged. Inside `sdk/provider/internal`, the Ogmios `OgmiosAssets` and `OgmiosUTxO` types now carry `bigint` amounts and a `bigint` index.

- [#185](https://github.com/IntersectMBO/evolution-sdk/pull/185) [`e916b59`](https://github.com/IntersectMBO/evolution-sdk/commit/e916b5982550271ad7e3602a7a7858e613fdc006) Thanks [@danbaruka](https://github.com/danbaruka)! - The transaction builder rejected reference scripts totalling more than 200,000 bytes. The Conway ledger allows up to 204,800 bytes (200 × 1024), so transactions between the two limits failed to build although the node accepts them. The builder now uses 204,800.

## 0.5.15

### Patch Changes

- [#555](https://github.com/IntersectMBO/evolution-sdk/pull/555) [`e232196`](https://github.com/IntersectMBO/evolution-sdk/commit/e23219645cbdd3f2a3eeb08fffb811a7b0fbdfb7) Thanks [@yanggu0t](https://github.com/yanggu0t)! - Sort equal-length map keys bytewise in canonical CBOR encoding. Canonical mode and custom mode with `sortMapKeys: true` ordered map keys by encoded length only, so keys of the same length kept their insertion order. They now follow the length-first rule of RFC 8949 section 4.2.3, shorter keys first and equal lengths in bytewise order, which is the order the ledger and hardware wallets expect. The default encoding still keeps insertion order, and re-encoding with a captured format still reproduces the original bytes.

- [#563](https://github.com/IntersectMBO/evolution-sdk/pull/563) [`96306a3`](https://github.com/IntersectMBO/evolution-sdk/commit/96306a3da64b893d1503ae78104cbc19bf64b7eb) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Fix the script data hash for transactions that use a PlutusV1 script together with a PlutusV2 or V3 script. The language views map put the PlutusV1 entry first, but the ledger sorts its keys shortest first. The V1 key is two bytes, while the V2 and V3 keys are one byte each. The node rejected such transactions before running any script. `CostModel.languageViewsEncoding` now encodes the map with canonical key order, and transactions with a single Plutus language keep the same hash.

- [#558](https://github.com/IntersectMBO/evolution-sdk/pull/558) [`f0ac2d7`](https://github.com/IntersectMBO/evolution-sdk/commit/f0ac2d7a4a183c3db2585eba2f50a18698a01fff) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Read every integer in provider responses exactly, at any size. The HTTP helpers parsed response bodies with `JSON.parse`, which rounds any integer above 2^53, and the provider schemas mixed `number` and `bigint` for integer fields. The HTTP helpers now decode each body with one composed `Schema.parseJson` schema whose reviver hands every JSON number to the field schema as the text the server wrote. Every integer field in the Koios, Kupo, Ogmios, Blockfrost and Maestro response schemas decodes with `Schema.BigInt`, and decimal fields decode with `Schema.NumberFromString`.

  - Koios lovelace fields decode whether Koios sends them as strings, as it does today, or as JSON numbers, as it will from v1.5 ([#539](https://github.com/IntersectMBO/evolution-sdk/issues/539)).
  - Kupo token quantities above 2^53 are no longer rounded ([#454](https://github.com/IntersectMBO/evolution-sdk/issues/454)).
  - `awaitTx` on Koios reads only the transaction hash from `/tx_info`.
  - A response body that is not the expected JSON now fails with a `ParseError` instead of an `HttpResponseError`. Public provider methods still fail with `ProviderError` in both cases.
  - This release keeps the public `Provider.ProtocolParameters` type as it was. Each provider converts the fields it declares as `number` at that boundary, and [#557](https://github.com/IntersectMBO/evolution-sdk/issues/557) tracks moving them to `bigint`.

- [#560](https://github.com/IntersectMBO/evolution-sdk/pull/560) [`1134444`](https://github.com/IntersectMBO/evolution-sdk/commit/11344442281537af6eb15f0fb86f4fd8e03ad799) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Export the redeemer types that the public transaction builder state refers to. `DeferredRedeemerData` in `TransactionBuilder` referenced `DeferredRedeemer`, which the build stripped as internal, so consumers type-checking the published declarations with `skipLibCheck: false` got TS2305, and with `skipLibCheck: true` the field silently became `any`. `StaticRedeemer`, `SelfRedeemer`, `BatchRedeemer` and `DeferredRedeemer` are now public types in `RedeemerBuilder`. CI now type-checks the built declaration files before a release.

## 0.5.14

### Patch Changes

- [#548](https://github.com/IntersectMBO/evolution-sdk/pull/548) [`96c2c91`](https://github.com/IntersectMBO/evolution-sdk/commit/96c2c91acc4b5153b8ac10ddbd3ea2795364ab53) Thanks [@emmanuel-musau](https://github.com/emmanuel-musau)! - Remove the `@effect/platform` runtime dependency. The providers used it only as a fetch wrapper: three helpers in `HttpUtils.ts` built on `FetchHttpClient`, plus one error class in the Blockfrost error mapping. Those helpers are now written directly on the global `fetch`, which is available on every runtime the SDK supports, and the `Effect.provide(FetchHttpClient.layer)` wiring in the Koios and Kupmios internals is gone with it. Request and response handling is unchanged, including the `non 2xx status code : ...` failure message, the Blockfrost 404 mapping, and the JSON-with-plain-text-fallback used by submit endpoints that return an unquoted transaction hash. Failures now surface as `HttpRequestError` (no response) and `HttpResponseError` (non-2xx, or an unreadable body). Both are internal and the public provider methods still fail with `ProviderError`, so no signature changes, but the value carried in `ProviderError.cause` has a different shape: the old `ResponseError`'s `description` and `response` fields are replaced by `message` and `status`. Anything matching on those field names needs updating — in this package that was the evaluation phase's Ogmios failure parser, which now reads either name. Following on from the previous dependency cleanup, a fresh install of `@evolution-sdk/evolution` now resolves 10 packages instead of 23, and 48 MB instead of 72 MB.

- [#532](https://github.com/IntersectMBO/evolution-sdk/pull/532) [`0099194`](https://github.com/IntersectMBO/evolution-sdk/commit/0099194f70f8696c964bedd58b869a67f2acf4ae) Thanks [@emmanuel-musau](https://github.com/emmanuel-musau)! - Remove three dependencies the published package never imports. `@effect/platform-node` was declared but is not referenced anywhere in the package; because it pins `@effect/cluster`, `@effect/rpc` and `@effect/sql` as peer dependencies, every consumer auto-installed that entire subtree along with `@effect/experimental`, `@effect/workflow`, `@effect/platform-node-shared`, and `@parcel/watcher` with its thirteen prebuilt native binaries. `bip39` is used only by one test and moves to `devDependencies`; `@scure/bip39` remains the runtime implementation. `@types/bip39` is a deprecated stub whose own npm metadata states that `bip39` ships its own type definitions. A fresh install of `@evolution-sdk/evolution` now resolves 23 packages instead of 55, and 72 MB instead of 89 MB, with no source or public API change.

- [#544](https://github.com/IntersectMBO/evolution-sdk/pull/544) [`0167cf9`](https://github.com/IntersectMBO/evolution-sdk/commit/0167cf91381eea2c2f33db5ab1396a66b4dbe2da) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Fix Koios `getUtxosByOutRef`, which failed for outputs of transactions that ran Plutus scripts and returned outputs from only one transaction when the refs spanned several. It now queries `/utxo_info` with the requested refs instead of decoding whole transactions from `/tx_info`.

## 0.5.13

### Patch Changes

- [#519](https://github.com/IntersectMBO/evolution-sdk/pull/519) [`5d4ef7c`](https://github.com/IntersectMBO/evolution-sdk/commit/5d4ef7c581bf06beacd087b643bd00e1a8019ef6) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Look assets up by structural equality in `MultiAsset` and compare quantities directly in `Value.geq`. `getAsset`, `hasAsset`, `getAssetsByPolicy`, and `MultiAsset.subtract` read the map with `Map.get`, which compares `PolicyId` and `AssetName` by reference. Keys decoded from CBOR are fresh instances, so every lookup against decoded data missed: `getAsset` returned `undefined` for an asset that was present, `hasAsset` returned `false`, `getAssetsByPolicy` returned an empty array, and `subtract` returned the minuend unchanged instead of reducing it. `Value.geq` inferred sufficiency from `subtract` not throwing, so it reported that a value covered an amount it did not hold. These functions now match keys the way `addAsset` already did, and `geq` compares the coin and each requested quantity directly.

- [#494](https://github.com/IntersectMBO/evolution-sdk/pull/494) [`2b6825f`](https://github.com/IntersectMBO/evolution-sdk/commit/2b6825ffaab4d37b5631708a1f60c10272444a1d) Thanks [@emmanuel-musau](https://github.com/emmanuel-musau)! - `TxBuilder` no longer requires a Plutus redeemer to authorize a hot credential or resign a native-script (multisig) constitutional committee cold credential. A CC certificate whose cold credential is a native script is authorized by vkey witnesses, not a redeemer, so previously `.authCommitteeHot()` and `.resignCommitteeCold()` could not build these ledger-valid certificates. Mirroring the DRep certificate fix, the native-vs-Plutus distinction is made at build time once the cold credential's script is attached via `.attachScript()` (or supplied through a reference input): a redeemer is required only for Plutus-script cold credentials, and a redeemer mistakenly supplied for a native-script cold credential is pruned from the transaction.

- [#494](https://github.com/IntersectMBO/evolution-sdk/pull/494) [`2b6825f`](https://github.com/IntersectMBO/evolution-sdk/commit/2b6825ffaab4d37b5631708a1f60c10272444a1d) Thanks [@emmanuel-musau](https://github.com/emmanuel-musau)! - `TxBuilder` no longer requires a Plutus redeemer to register, update, or deregister a native-script (multisig) DRep. A script-controlled DRep certificate whose script is native is authorized by vkey witnesses, not a redeemer, so previously these certificates could not be built even though they are ledger-valid. Mirroring the native-script vote fix, the native-vs-Plutus distinction is now made at build time, once the DRep's script is attached via `.attachScript()` (or supplied through a reference input): a redeemer is required only for Plutus-script DRep credentials, and a redeemer mistakenly supplied for a native-script DRep certificate is pruned from the transaction.

## 0.5.12

### Patch Changes

- [#477](https://github.com/IntersectMBO/evolution-sdk/pull/477) [`2545221`](https://github.com/IntersectMBO/evolution-sdk/commit/2545221cb7980ba7bb47a1d294f2d53d21b1690f) Thanks [@hadelive](https://github.com/hadelive)! - Fix the Maestro provider host and transaction submission endpoint. Submission posted to `/submit` (or `/turbo/submit` with `turboSubmit`), but Maestro accepts transactions through its Transaction Manager API at `/txmanager` and `/txmanager/turbosubmit`, so every submit returned a 404. The pre-configured `mainnet`, `preprod`, and `preview` constructors also pointed at `*.api.maestro.org`, which does not serve the Cardano API; they now use `https://{network}.gomaestro-api.org/v1`, affecting every request the provider makes, not just submission.

## 0.5.11

### Patch Changes

- [#430](https://github.com/IntersectMBO/evolution-sdk/pull/430) [`198a206`](https://github.com/IntersectMBO/evolution-sdk/commit/198a206a60232aa71e8621589493d7c334fd883e) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - CIP-30 wallets can now provide typed UTxOs directly, without going through a provider. The API wallet exposes `getUtxos()` returning parsed `UTxO` values, and a new `Codegen`-free helper `cip30UtxoFromCBORHex` converts a single CIP-30 UTxO (the CBOR of a `[transaction_input, transaction_output]` pair) into a `UTxO`. Previously the only built-in source of wallet UTxOs was the provider (`getWalletUtxos` resolved the address and queried `provider.getUtxos`), so consumers had to parse the wallet's CBOR themselves.

  Transaction building and `getWalletUtxos` now prefer the wallet's own UTxOs when the wallet is a CIP-30 wallet, falling back to the provider for seed and private-key wallets. This reflects the wallet's own view, including UTxOs created by transactions it has just submitted, so chained transactions no longer wait for a provider to index them. A provider is still required for protocol parameters during build, since CIP-30 does not expose them.

- [#432](https://github.com/IntersectMBO/evolution-sdk/pull/432) [`939c674`](https://github.com/IntersectMBO/evolution-sdk/commit/939c6745822802d37fd9091fbcc290d589c27d8d) Thanks [@emmanuel-musau](https://github.com/emmanuel-musau)! - `TxBuilder.vote()` no longer requires a Plutus redeemer for native-script (multisig) voters. A native-script DRep or constitutional-committee voter is satisfied by vkey witnesses, not a redeemer, so previously such a vote could not be built even though it is ledger-valid. The native-vs-Plutus distinction is now made at build time, once the voter's script is attached or referenced: a redeemer is required only for Plutus-script voters, and a redeemer supplied for a native-script voter is pruned with a warning. The fee continues to be sized for the script's threshold number of vkey witnesses.

## 0.5.10

### Patch Changes

- [#424](https://github.com/IntersectMBO/evolution-sdk/pull/424) [`6e82a15`](https://github.com/IntersectMBO/evolution-sdk/commit/6e82a15ffb9f4e3374ec0a21f02918001dad4ab2) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Address parsing now validates the CIP-19 header type, not just the byte length. Previously `Address.fromHex` and `Address.fromBech32` chose between a base address and an enterprise address by length alone and never checked the header type nibble. A 29-byte reward (stake) address has the same length as an enterprise address, so it was accepted as an enterprise address with its stake credential silently used as the payment credential. `fromBech32` also ignored the bech32 prefix, so a `stake1...` string parsed as a payment address.

  Parsing now requires header type 0–3 on the 57-byte base branch and 6–7 on the 29-byte enterprise branch, rejecting reward, pointer, Byron, and reserved types; the same check is applied in `BaseAddress.FromBytes` and `EnterpriseAddress.FromBytes`. `fromBech32` now requires an `addr`/`addr_test` prefix that agrees with the network in the header. Reward and stake addresses are handled by `RewardAccount`, not `Address`.

- [#423](https://github.com/IntersectMBO/evolution-sdk/pull/423) [`02b7b7e`](https://github.com/IntersectMBO/evolution-sdk/commit/02b7b7e038462550b83d929bf1633d9ae829aaf2) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Key derivation and signing now use constant-time scalar multiplication for secret key material. Several call sites that derive a public key from a secret scalar used a variable-time base-point multiplication whose execution time depends on the secret, leaking information through a timing side channel. The affected paths were private-key public-key derivation, extended-key signing, verification-key derivation, and the BIP32 child derivation, public-key, and 128-byte export/import paths.

  These sites now use the constant-time multiplication that was already in use for the per-signature nonce. Results are identical for valid keys, so derived public keys and signatures are unchanged; an all-zero scalar (only reachable from an invalid imported key) now raises an error instead of returning a degenerate point.

- [#426](https://github.com/IntersectMBO/evolution-sdk/pull/426) [`4a3aa05`](https://github.com/IntersectMBO/evolution-sdk/commit/4a3aa0579252bccd81f85519be08aab8593f0ea1) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - `COSE.SignData.verifyData` now honors the CIP-8 `hashed` flag. When a signer hashes a large message, the flag is set and the signed payload is the blake2b-224 digest of the message rather than the message itself. Verification previously ignored the flag and always compared the supplied payload to the signed bytes literally, so a hashed message from a wallet could never be verified against its original payload. Verification now reads the flag and, when set, compares the blake2b-224 digest of the supplied payload, matching the message-signing reference used by browser wallets.

  The flag is intentionally left in the unprotected headers to preserve byte-for-byte compatibility with that reference, where the flag also lives in the unprotected map; `signData` output is unchanged.

- [#427](https://github.com/IntersectMBO/evolution-sdk/pull/427) [`2700fd0`](https://github.com/IntersectMBO/evolution-sdk/commit/2700fd00cb2b92de710c2e0592ddf84a4c742eb0) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - The seed/private-key wallet's `signMessage` now signs through a COSE_Sign1 structure instead of signing the caller's bytes directly. Previously it signed the raw payload with the same key and primitive used for transactions, so passing a 32-byte transaction body hash produced a valid transaction witness — making `signMessage` usable as a transaction-signing oracle. The signed bytes are now domain-separated by the COSE `Sig_structure` (the "Signature1" context plus the address in the protected headers), so they can never be a bare transaction witness. The result's `signature` is the COSE_Sign1, matching the format already returned by the CIP-30 wallet path.

- [#422](https://github.com/IntersectMBO/evolution-sdk/pull/422) [`a13cb78`](https://github.com/IntersectMBO/evolution-sdk/commit/a13cb78a63196509fd8fe955f4330951512e4808) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - `COSE.SignData.verifyData` now binds the signing key to the claimed address. Previously it checked the protected-header address and the public-key hash as two independent caller-supplied claims and never required the public key in the signed message to match the credential contained in the address. A signature produced by one key carrying a different address in its protected header would still verify, so address-based authentication and attestation flows could accept a proof from the wrong signer.

  Verification now decodes the claimed address, derives its key-hash credential (the payment credential for base and enterprise addresses, the stake credential for reward addresses), and requires the embedded public key to hash to that credential. Addresses whose credential is a script hash are rejected, since a single Ed25519 key cannot satisfy a script credential. Genuine signatures whose key matches the address continue to verify unchanged.

## 0.5.9

### Patch Changes

- [#334](https://github.com/IntersectMBO/evolution-sdk/pull/334) [`e59b557`](https://github.com/IntersectMBO/evolution-sdk/commit/e59b557e86bbaae01b43a82a9619063e9f7cd2aa) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update lint compatibility for the ESLint JavaScript config 10 upgrade.

## 0.5.8

### Patch Changes

- [#340](https://github.com/IntersectMBO/evolution-sdk/pull/340) [`3f98d9f`](https://github.com/IntersectMBO/evolution-sdk/commit/3f98d9fae5e2c9255700eca691521812c81f18da) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Fix collectFrom storing redeemers for native script UTxOs. When a redeemer was passed to collectFrom for a native script input, it was incorrectly treated as a Plutus spend, causing "associated script witness is missing" errors during evaluation.

## 0.5.7

### Patch Changes

- [#320](https://github.com/IntersectMBO/evolution-sdk/pull/320) [`52dc09a`](https://github.com/IntersectMBO/evolution-sdk/commit/52dc09af57c7702bbab3e3aab18a71981d4ff856) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Add opt-in `autoMinUtxo` to `BuildOptions` and `PayToAddressParams` for automatic minimum UTxO lovelace enforcement

## 0.5.6

### Patch Changes

- [#310](https://github.com/IntersectMBO/evolution-sdk/pull/310) [`72160b7`](https://github.com/IntersectMBO/evolution-sdk/commit/72160b770c58e05b5b1bbad6ada166ebf7943e82) Thanks [@Mavis2103](https://github.com/Mavis2103)! - Add `fullProtocolParameters` to `BuildOptions` for providerless transaction builds

- [#312](https://github.com/IntersectMBO/evolution-sdk/pull/312) [`a4404da`](https://github.com/IntersectMBO/evolution-sdk/commit/a4404daae38a354f019cdbc0805385c55e5c6aee) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Add `registerStakeLegacy` and `deregisterStakeLegacy` builder methods for pre-Conway stake certificate support. These create `StakeRegistration` (CDDL tag 0) and `StakeDeregistration` (CDDL tag 1) certificates with no deposit, matching what most wallets use today. Both methods support script-controlled credentials with redeemers.

## 0.5.5

### Patch Changes

- [#308](https://github.com/IntersectMBO/evolution-sdk/pull/308) [`0da877a`](https://github.com/IntersectMBO/evolution-sdk/commit/0da877a0c9a2147832affc83e15d85ec758dc23a) Thanks [@Mavis2103](https://github.com/Mavis2103)! - Replace instanceof checks with duck-typing for Address vs Credential discrimination in provider implementations

## 0.5.4

### Patch Changes

- [#306](https://github.com/IntersectMBO/evolution-sdk/pull/306) [`73f9aaf`](https://github.com/IntersectMBO/evolution-sdk/commit/73f9aaf93798d80e24593e2d339f8b98efbd29be) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - The provider now reads `cost_models_raw` from the `/epochs/latest/parameters` response instead of the legacy `cost_models` field. The legacy field uses alphabetically-keyed names and is truncated post-Plomin (297 entries vs 350 canonical for PlutusV3), which produces an incorrect `script_data_hash` and causes `ScriptIntegrityHashMismatch` on any transaction carrying Plutus scripts. Falls back to `cost_models` for older API deployments that don't serve `cost_models_raw`.

- [#305](https://github.com/IntersectMBO/evolution-sdk/pull/305) [`032e545`](https://github.com/IntersectMBO/evolution-sdk/commit/032e54543d5798d4f154a59c733e59da02a99ffd) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Credential-based UTxO queries (`getUtxos` and `getUtxosWithUnit` with a `Credential` instead of an `Address`) now work across all providers that support them. Previously, passing a `Credential` to Blockfrost produced an invalid API path, and Koios silently rejected the query. Blockfrost now encodes credentials as CIP-5 bech32 (`addr_vkh`/`script` prefixes), and Koios routes credential queries to the `POST /credential_utxos` endpoint with hex-encoded payment credential hashes.
  - Added `toBech32`/`fromBech32` to `KeyHash` (`addr_vkh` prefix) and `ScriptHash` (`script` prefix)
  - Added `Credential.toHex` and `Credential.toBech32` convenience functions
  - Fixed `BlockfrostEffect.getUtxosWithUnit` reading the address from `addressPath` instead of the response `utxo.address`

## 0.5.3

### Patch Changes

- [#250](https://github.com/IntersectMBO/evolution-sdk/pull/250) [`10e5b44`](https://github.com/IntersectMBO/evolution-sdk/commit/10e5b44bb62055137278b9acc75660db3e3ef645) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Fixed `getUtxos` and `getUtxosWithUnit` in the Kupmios provider producing invalid Kupo URLs when called with a `Credential` instead of an `Address`. The credential hash (a `Uint8Array`) was being interpolated directly into the URL pattern, resulting in a comma-separated list of byte values instead of the expected hex string. Both call sites now convert the hash to hex with `Bytes.toHex` before building the URL.

## 0.5.2

### Patch Changes

- [#246](https://github.com/IntersectMBO/evolution-sdk/pull/246) [`61ed73e`](https://github.com/IntersectMBO/evolution-sdk/commit/61ed73e60bc00951755d3d0a9ee09b12cdbeb149) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Add `Address.fromSeed()` for synchronous address derivation from a BIP-39 seed phrase. This enables deriving addresses without constructing a `Client` or `Chain` instance — useful for devnet genesis funding where the address must be known before the cluster starts.

  The `Derivation` module now accepts a numeric `networkId` (0 = testnet, 1 = mainnet) instead of a `network` string (`"Mainnet" | "Testnet" | "Custom"`). The default changed from mainnet (1) to testnet (0). If you call `walletFromSeed`, `addressFromSeed`, `walletFromBip32`, or `walletFromPrivateKey` with the old `network` option, replace it with `networkId`:
  - `network: "Mainnet"` → `networkId: 1`
  - `network: "Testnet"` or `network: "Custom"` → `networkId: 0` (or omit, since 0 is the default)

- [#242](https://github.com/IntersectMBO/evolution-sdk/pull/242) [`2b464f8`](https://github.com/IntersectMBO/evolution-sdk/commit/2b464f8b4a1c441ca9b1484b08593e867b040710) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Add `signTxs` method to `SigningClient`, `OfflineSignerClient`, and all wallet types for batch transaction signing per CIP-103. For CIP-30 browser wallets, the implementation detects `api.cip103.signTxs`, `api.experimental.signTxs`, or direct `api.signTxs` and falls back to sequential `api.signTx` calls when no batch method is available. Seed and private key wallets delegate to per-transaction signing internally.
  - `WalletApi` now accepts optional `cip103`, `experimental`, and direct `signTxs` properties
  - `TransactionSignatureRequest` type exported from `Wallet` module
  - `signTxsWithAutoFetch` aggregates reference inputs across all transactions in a single provider call

## 0.5.1

### Patch Changes

- [#243](https://github.com/IntersectMBO/evolution-sdk/pull/243) [`7fa8430`](https://github.com/IntersectMBO/evolution-sdk/commit/7fa843040e994b1c496260c101176cd0de679b97) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Restore Certificate.ts as a self-contained module and fix docgen compatibility. Remove convenience re-exports from Time.ts and update stale `@example` import paths for the flat module structure.

## 0.5.0

### Minor Changes

- [#240](https://github.com/IntersectMBO/evolution-sdk/pull/240) [`04c705e`](https://github.com/IntersectMBO/evolution-sdk/commit/04c705ea8c04e19161eaf02e8544279485f48389) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Flatten module structure to eliminate webpack casing conflicts on case-insensitive filesystems. The wildcard export now maps PascalCase filenames directly — namespace name equals filename equals import path, removing the directory/namespace casing mismatch that caused dual module identifiers in webpack builds.

  Modules previously nested in concept folders (address/, block/, transaction/, etc.) are now flat PascalCase files at the package root. Three subdirectories remain for separate domains with naming collisions: `plutus/` (on-chain script types), `cose/` (message signing protocol), and `blueprint/` (CIP-57 codegen). Deep imports into subdirectories are blocked.
  - Concept-folder subpath imports like `@evolution-sdk/evolution/address` are removed. Use the root barrel (`import { Address } from "@evolution-sdk/evolution"`) or the wildcard (`import * as Address from "@evolution-sdk/evolution/Address"`).
  - `MessageSigning` is renamed to `COSE` in the root barrel export.
  - `./plutus`, `./cose`, and `./blueprint` are available as subpath imports with namespaced barrels.
  - Blueprint barrel now uses `export * as` instead of `export *`.

## 0.4.0

### Minor Changes

- [#231](https://github.com/IntersectMBO/evolution-sdk/pull/231) [`7b36dc1`](https://github.com/IntersectMBO/evolution-sdk/commit/7b36dc10b3ae2607a395e721376f1729b7983bb1) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Reorganize flat module structure into semantic concept folders.
  - Move ~130 flat root-level files into 24 concept folders following Effect v4 conventions (camelCase folders, PascalCase files)
  - New folders: `address/`, `assets/`, `block/`, `blueprint/`, `bytes/`, `certificate/`, `credential/`, `data/`, `encoding/`, `governance/`, `messageSigning/`, `metadata/`, `network/`, `numeric/`, `plutus/`, `primitives/`, `relay/`, `script/`, `staking/`, `time/`, `transaction/`, `uplc/`, `value/`
  - Merge `datum/` into `data/` (DatumHash, DatumOption, InlineDatum alongside Data, TSchema, DataJson)
  - Extract `certificate/` from `governance/` (StakeCertificates and PoolCertificates have zero governance dependencies)
  - Move byte primitives (Bytes, Bytes4–448, BoundedBytes) from `primitives/` to `bytes/`
  - Move numeric types (Numeric, Natural, NonZeroInt64, UnitInterval) from `primitives/` to `numeric/`
  - Move CBOR and Codec from root to `encoding/`
  - Dissolve `utils/` anti-pattern: move hash functions to input-type modules via `to` pattern (TransactionBody.toHash, Data.toDatumHash, etc.)
  - Delete dead code: `Combinator.ts` (zero consumers, contained a bug), `FormatError.ts` (zero consumers), `NativeScriptsOLD.ts`, `Function.ts`
  - Rename non-conforming folders: `Assets/` → `assets/`, `Time/` → `time/`, `message-signing/` → `messageSigning/`
  - All public API exports preserved via barrel files and package.json exports map

### Patch Changes

- [#237](https://github.com/IntersectMBO/evolution-sdk/pull/237) [`c68507b`](https://github.com/IntersectMBO/evolution-sdk/commit/c68507b91ea7adfbfdae11ead52280f7cfd95305) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Conway-era transactions encode certificates as `#6.258([+ certificate])` (CBOR tag 258, a nonempty ordered set). TransactionBody deserialization now unwraps tag 258 when present on the certificates field (key 4), and serialization wraps the array in tag 258 so round-tripped bytes match the on-chain encoding.

- [#236](https://github.com/IntersectMBO/evolution-sdk/pull/236) [`f0c7ea4`](https://github.com/IntersectMBO/evolution-sdk/commit/f0c7ea4254a2c9d96551df294ecf4535872e79e4) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - `Transaction.fromCBORHex` and `Transaction.fromCBORBytes` now preserve the original CBOR encoding format (e.g. indefinite-length arrays) through round-trips. Previously, decoding via the default path normalised indefinite-length markers (`0x9f`) to definite-length (`0x81`), which silently broke `scriptDataHash` validation when the transaction contained non-canonical PlutusData in redeemers.

  The fix caches the CBOR format tree in a WeakMap on decode and re-applies it on encode, making the default `fromCBOR → toCBOR` path lossless with no API surface change. `addVKeyWitnesses` transfers the cached format to the resulting transaction.

- [#228](https://github.com/IntersectMBO/evolution-sdk/pull/228) [`a2310b0`](https://github.com/IntersectMBO/evolution-sdk/commit/a2310b0399377c69b3342182b9745c72d9bcd5bf) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Restructure transaction builder internals for maintainability.
  - Extract monolithic `TxBuilderImpl.ts` into focused internal modules (`build.ts`, `ctx.ts`, `factory.ts`, `layers.ts`, `resolve.ts`, `state.ts`, `txBuilder.ts`)
  - Rename internal modules from PascalCase to camelCase per Effect conventions
  - Add `Address.isScript` predicate and `UTxO.totalAssets`/`UTxO.toInputs` utilities to core modules
  - Remove unnecessary Effect wrappers from pure functions (`makeTxOutput`, `calculateTransactionSize`)
  - Fix `Unfrack.ts` ScriptRef encoding to use `fromHexStrings` instead of `fromUnit`
  - Fix `Stake.ts` withdraw to use dependency injection for `TxBuilderConfig`

## 0.3.32

### Patch Changes

- [#227](https://github.com/IntersectMBO/evolution-sdk/pull/227) [`b5eca41`](https://github.com/IntersectMBO/evolution-sdk/commit/b5eca41b1ccd2ac4fe23be618b303a504f241bbd) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Restructured client internals and fixed several consistency issues in the promise-based API layer.

  Signing logic has been extracted from `Wallets.ts` into a dedicated `internal/Signing.ts` module, and client assembly now lives in `internal/Client.ts`. The `WalletNew` module was renamed to `Wallet`; the legacy `ClientImpl` and `dual` modules were removed.

  `runEffectPromise` no longer mutates error stack traces — the `cleanErrorChain` infrastructure was removed entirely. `Cause.squash` now throws the original error object unchanged, which means `instanceof` checks and `_tag` discrimination work correctly when consumers catch errors from promise-based methods.

  All 19 `Effect.runPromise` call sites in the client layer were replaced with `runEffectPromise` so errors are consistently unwrapped across `readOnlyWallet`, `cip30Wallet`, `createOfflineSignerClient`, `createReadOnlyClient`, and `createSigningClient`.
  - Provider method wiring in `SigningClient` now uses spread instead of manual `.bind()` calls
  - `ProviderError.cause` is now optional, matching `WalletError` and `TransactionBuilderError`
  - Removed `cause: null` sentinels from all error constructors

- [#224](https://github.com/IntersectMBO/evolution-sdk/pull/224) [`7e87db9`](https://github.com/IntersectMBO/evolution-sdk/commit/7e87db9c5c0cd934fe070579528c4d139c8d6c7e) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Introduce composable client API with Chain, Providers, and Wallets modules. Fix signMessage returning vkey instead of signature, seedWallet ignoring paymentIndex/stakeIndex, redundant RewardAddress decode in getWalletDelegation, and dualify missing prototype-chain methods. Add chain property to ProviderOnlyClient and ApiWalletClient, remove MinimalClient.attach shortcut, and align ReadOnlyClient.newTx() signature with SigningClient.

## 0.3.31

### Patch Changes

- [`16cb6fd`](https://github.com/IntersectMBO/evolution-sdk/commit/16cb6fd55670bb51f823469e52ac71cfb23b0d1f) Thanks [@hadelive](https://github.com/hadelive)! - fix: make min_utxo optional in Blockfrost protocol parameters schema

## 0.3.30

### Patch Changes

- [#215](https://github.com/IntersectMBO/evolution-sdk/pull/215) [`19829c7`](https://github.com/IntersectMBO/evolution-sdk/commit/19829c7c6e1cd1ac3a33fb180e4482016791dcd5) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Blueprint codegen now supports recursive type schemas — Plutus types that reference themselves
  directly or through an intermediate type (e.g. `MultiSig` containing a `List<MultiSig>` field).
  Cyclic references are emitted as typed `Schema.suspend` thunks where the encoded type `I` is
  inferred by recursively walking the blueprint definition graph rather than hardcoded to `Data.Constr`:
  `list` → `readonly ItemEncoded[]`, `map` → `globalThis.Map<Data.Data, Data.Data>`,
  `bytes` → `Uint8Array`, `integer` → `bigint`, `constructor` and union → `Data.Constr`,
  `$ref` followed transitively up to depth 10. The previous hardcoded `Data.Constr` caused a
  TypeScript invariance error for any recursive field referencing a list type.

  Several other codegen correctness and API improvements ship in the same release:
  - **Namespace emission ordering** — the group-by-namespace emitter is replaced by a streaming emitter
    that walks a global topological sort and opens/closes namespace blocks on demand. TypeScript namespace
    merging handles split declarations transparently. This fixes cases where a type was emitted before
    its cross-namespace dependency (e.g. `Option.OfStakeCredential` appearing before `Cardano.Address.StakeCredential`).
  - **Cyclic type emit pattern** — cyclic types now emit a `export type X = ...` / `export const X = ...`
    pair with no outer `Schema.suspend` wrapper and no `as` cast. Only the inner field references that
    close the cycle use typed thunks: `Schema.suspend((): Schema.Schema<T, I> => T)`.
  - **`unionStyle` config** — `CodegenConfig` gains `unionStyle: "Variant" | "Struct" | "TaggedStruct"`
    in place of the removed `forceVariant` and `useSuspend` fields. `Struct` emits
    `TSchema.Struct({ Tag: TSchema.Struct({...}, { flatFields: true }) }, { flatInUnion: true })`,
    `TaggedStruct` emits `TSchema.TaggedStruct("Tag", {...}, { flatInUnion: true })`,
    and `Variant` emits `TSchema.Variant({ Tag: {...} })`.
  - **Import hygiene** — generated files emit `import { Schema } from "@evolution-sdk/evolution"`
    only when cyclic types are present, rather than always importing from `effect` directly.
    `CodegenConfig.imports.effect` is replaced by `imports.schema`.

## 0.3.29

### Patch Changes

- [#210](https://github.com/IntersectMBO/evolution-sdk/pull/210) [`03e4dea`](https://github.com/IntersectMBO/evolution-sdk/commit/03e4deaace5a98a2def15ebb088262160c77cd2c) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Fix Blockfrost evaluateTx failing on multi-asset UTxOs by correcting the value format sent to the Ogmios endpoint. Standardize error handling across all providers with consistent catchAll + wrapError pattern. Add JSONWSP fault detection to Blockfrost evaluation responses. Accept both CBOR tag-258 and plain array encodings in TransactionBody decoding.

## 0.3.28

### Patch Changes

- [#208](https://github.com/IntersectMBO/evolution-sdk/pull/208) [`76bbaa2`](https://github.com/IntersectMBO/evolution-sdk/commit/76bbaa2d1cebb40a52a037b23cd80f1fef20388d) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Fix Koios `getProtocolParameters` returning stale epoch data on preview by explicitly ordering `epoch_params` descending

## 0.3.27

### Patch Changes

- [#203](https://github.com/IntersectMBO/evolution-sdk/pull/203) [`9701411`](https://github.com/IntersectMBO/evolution-sdk/commit/9701411a17a4a2ef4d9b6c3547d3314801ec616c) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Fix `awaitTx` failing with a `ParseError` when Koios returns `asset_list` as a Haskell show-formatted string on collateral outputs. Add configurable `timeout` parameter to `awaitTx` across all providers (Koios, Blockfrost, Maestro, Kupmios).

- [#204](https://github.com/IntersectMBO/evolution-sdk/pull/204) [`78e8fd7`](https://github.com/IntersectMBO/evolution-sdk/commit/78e8fd756021c69cecd810d3a95ed34af721ce56) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Pass network to TxBuilder so testnet slot configs resolve correctly instead of always defaulting to Mainnet.

## 0.3.26

### Patch Changes

- [#201](https://github.com/IntersectMBO/evolution-sdk/pull/201) [`619c52b`](https://github.com/IntersectMBO/evolution-sdk/commit/619c52bd843d45e3062cfe3a7a49438c181e45d7) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Script transactions with certificate or withdrawal redeemers evaluated via Blockfrost no longer spam warning logs or loop indefinitely. Blockfrost's Ogmios v5 JSONWSP format returns `"certificate:N"` and `"withdrawal:N"` as redeemer pointer keys; these are now normalized to the canonical `"cert"` and `"reward"` tags before evaluation matching. Unmatched redeemer tags from any evaluator now fail immediately instead of silently leaving ExUnits at zero.

- [#200](https://github.com/IntersectMBO/evolution-sdk/pull/200) [`3685736`](https://github.com/IntersectMBO/evolution-sdk/commit/3685736ec8fb7b536d88d7ef4044846a8cebb52f) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Fix several provider mapping bugs that caused incorrect or missing data in `getDelegation`, `getDatum`, and `getUtxos` responses.

  **Koios**
  - `getDelegation`: was decoding the pool ID with `PoolKeyHash.FromHex` but Koios returns a bech32 `pool1…` string — switched to `PoolKeyHash.FromBech32`
  - `getUtxos`: `datumOption` and `scriptRef` fields were never populated — all UTxOs returned `datumOption: null, scriptRef: null` regardless of on-chain state. Now correctly maps inline datums, datum hashes, and native/Plutus script references.

  **Kupmios (Ogmios)**
  - `getDelegation`: the Ogmios v6 response is an array, but the code was using `Object.values(result)[0]` which silently produced wrong data on some responses. Switched to `result[0]`. Also corrected the field path from `delegate.id` to `stakePool.id` to match the v6 schema, and decoded the bech32 pool ID through `Schema.decode(PoolKeyHash.FromBech32)` so the return type satisfies `Provider.Delegation`.

  **Blockfrost**
  - `getDatum`: was calling `/scripts/datum/{hash}` which returns only the data hash — should be `/scripts/datum/{hash}/cbor` to get the actual CBOR-encoded datum value. Switched endpoint and response schema to `BlockfrostDatumCbor`.

## 0.3.25

### Patch Changes

- [#198](https://github.com/IntersectMBO/evolution-sdk/pull/198) [`24f1d59`](https://github.com/IntersectMBO/evolution-sdk/commit/24f1d59ee64dfb9ca0d2f73f8c5afe9b41a09816) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Filter out UTxOs with an empty `tx_hash` in Blockfrost `getUtxos` and `getUtxosWithUnit` to prevent a `ParseError` crash when providers like Dolos return malformed entries

- [#183](https://github.com/IntersectMBO/evolution-sdk/pull/183) [`277df7b`](https://github.com/IntersectMBO/evolution-sdk/commit/277df7be130609c16a4e44c023de0bce637a4fd4) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Handle plain-text responses in `postUint8Array` for compatibility with backends that return unquoted strings from `POST /tx/submit`

- [#192](https://github.com/IntersectMBO/evolution-sdk/pull/192) [`536eeb3`](https://github.com/IntersectMBO/evolution-sdk/commit/536eeb37ec734db2547da4fc597f5466dd94c12a) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - `addVKeyWitnessesBytes` now uses the WithFormat round-trip to merge witnesses, preserving original CBOR encoding rather than performing manual byte surgery.

## 0.3.24

### Patch Changes

- [#193](https://github.com/IntersectMBO/evolution-sdk/pull/193) [`37bd6fe`](https://github.com/IntersectMBO/evolution-sdk/commit/37bd6fe86eba7de12e7d77f072fe71f386ef7194) Thanks [@hadelive](https://github.com/hadelive)! - fix preserve original CBOR bytes when signing hex transactions

## 0.3.23

### Patch Changes

- [#191](https://github.com/IntersectMBO/evolution-sdk/pull/191) [`2a0c360`](https://github.com/IntersectMBO/evolution-sdk/commit/2a0c3603fbb3405c3b1e0d6e51935f28ed035611) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Add CBOR encoding preservation for bit-perfect round-trip fidelity and redesign Redeemers as a discriminated union (RedeemerMap + RedeemerArray)

## 0.3.22

### Patch Changes

- [#174](https://github.com/IntersectMBO/evolution-sdk/pull/174) [`a4fbd49`](https://github.com/IntersectMBO/evolution-sdk/commit/a4fbd49410b65a831d3d84091cfe11ba6b730ee8) Thanks [@hadelive](https://github.com/hadelive)! - byte-level vkey witness merging

## 0.3.21

### Patch Changes

- [#175](https://github.com/IntersectMBO/evolution-sdk/pull/175) [`38a460f`](https://github.com/IntersectMBO/evolution-sdk/commit/38a460f7a58212a42c720e3d165456bdee9ce505) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Fix scriptDataHash integrity mismatch when spending UTxOs carrying inline scriptRef (e.g. PlutusV3) via `collectFrom()` without `attachScript()` or `readFrom()`. Also correct tiered reference-script fee calculation to match the Conway ledger formula (stride 25,600 bytes, 1.2× multiplier per tier, `minFeeRefScriptCostPerByte` protocol parameter).

## 0.3.20

### Patch Changes

- [#168](https://github.com/IntersectMBO/evolution-sdk/pull/168) [`e0245ae`](https://github.com/IntersectMBO/evolution-sdk/commit/e0245ae2d33c1712591bc26504928c6797a6a668) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Fix BlockfrostEffect.evaluateTx dropping reference scripts from additionalUtxoSet, which caused missingRequiredScripts errors when evaluating transactions that reference unconfirmed UTxOs carrying minting policies.

- [#169](https://github.com/IntersectMBO/evolution-sdk/pull/169) [`eebd2b0`](https://github.com/IntersectMBO/evolution-sdk/commit/eebd2b0c826f25d96244943da1b28f9b2cefd3e4) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Fix `calculateMinimumUtxoLovelace` to use the Babbage/Conway formula with 160-byte UTxO entry overhead and an exact fixed-point solve to avoid CBOR under-estimation for outputs with script references.

## 0.3.19

### Patch Changes

- [#160](https://github.com/IntersectMBO/evolution-sdk/pull/160) [`e032384`](https://github.com/IntersectMBO/evolution-sdk/commit/e032384da83205f23a3d7358d60776b3b220f810) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Introduces `BoundedBytes` as a first-class CBOR node type that enforces the Conway CDDL `bounded_bytes = bytes .size (0..64)` constraint unconditionally and independently of `CodecOptions`. PlutusData byte strings are now emitted via `CBOR.BoundedBytes.make()`, which applies definite-length encoding for ≤ 64 bytes and indefinite-length 64-byte chunked encoding (`0x5f [chunk]* 0xff`) for larger values. Adds `BoundedBytes` branch to `CBOR.match`. Removes the unused `PreEncoded` node type.

## 0.3.18

### Patch Changes

- [#147](https://github.com/IntersectMBO/evolution-sdk/pull/147) [`16fdf5d`](https://github.com/IntersectMBO/evolution-sdk/commit/16fdf5df0587d373c8006437bfc26a9c60b657ee) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Add `TSchema.PlutusData` schema for opaque PlutusData fields inside TSchema combinators.

  Previously, using `Data.DataSchema` inside `TSchema.Struct` caused a `ParseError` because its encoding layer transforms `Data` into `DataEncoded`, which is incompatible with how TSchema assembles `Constr.fields`. `TSchema.PlutusData` uses `Schema.typeSchema` to strip the encoding layer, matching the same pattern used by `TSchema.ByteArray` and `TSchema.Integer`.

  ```ts
  import * as TSchema from "@evolution-sdk/evolution/TSchema"
  import * as Data from "@evolution-sdk/evolution/Data"

  // Define a struct with an opaque PlutusData field
  const FooSchema = TSchema.Struct({
    foo: TSchema.PlutusData // accepts any PlutusData value
  })

  // Extract the TypeScript type from the schema
  type Foo = typeof FooSchema.Type

  // Create a serialiser using the schema
  const serialise = (d: Foo) => Data.withSchema(FooSchema).toCBORHex(d)

  // Encode a struct containing arbitrary PlutusData (e.g. Constr(0, []))
  serialise({ foo: Data.fromCBORHex("d87980") })
  // => "d8799fd87980ff"
  ```

  Fixes #146

- [#149](https://github.com/IntersectMBO/evolution-sdk/pull/149) [`d31f1d4`](https://github.com/IntersectMBO/evolution-sdk/commit/d31f1d43a9555b9dfda244867c4c1173b3298bde) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Fix blueprint codegen ignoring constructor index for empty constructors.

  `generateTypeScript` now emits `{ index: N }` for `TSchema.Literal` when the constructor index is non-zero (e.g. `Never` with `index: 1`).

  Fixes #148

## 0.3.17

### Patch Changes

- [#143](https://github.com/IntersectMBO/evolution-sdk/pull/143) [`25ebda0`](https://github.com/IntersectMBO/evolution-sdk/commit/25ebda0a7812571d412abf8ba46830c688a80e15) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Add `Data.hashData()` function for computing blake2b-256 hash of PlutusData.

  This moves the hashing functionality from `utils/Hash.hashPlutusData()` to the Data module for better organization and discoverability. The function computes the datum hash used for inline datums and datum witnesses.

  **Example:**

  ```typescript
  import * as Data from "@evolution-sdk/evolution/Data"

  // Hash a simple integer
  const intHash = Data.hashData(42n)

  // Hash a constructor (e.g., for a custom datum type)
  const constr = new Data.Constr({ index: 0n, fields: [1n, 2n] })
  const constrHash = Data.hashData(constr)

  // Hash a bytearray
  const bytes = new Uint8Array([0xde, 0xad, 0xbe, 0xef])
  const bytesHash = Data.hashData(bytes)

  // Hash a map
  const map = new Map<Data.Data, Data.Data>([[1n, 2n]])
  const mapHash = Data.hashData(map)
  ```

  **Breaking Change:** `hashPlutusData` has been removed from `utils/Hash`. Use `Data.hashData()` instead.

## 0.3.16

### Patch Changes

- [#139](https://github.com/IntersectMBO/evolution-sdk/pull/139) [`63c8491`](https://github.com/IntersectMBO/evolution-sdk/commit/63c84919b79690dc3b108616bb84fbd3841f09b7) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Update Address module @since labels from 1.0.0 to 2.0.0

## 0.3.15

### Patch Changes

- [#135](https://github.com/IntersectMBO/evolution-sdk/pull/135) [`d801fa1`](https://github.com/IntersectMBO/evolution-sdk/commit/d801fa1ce89c4cdea70cb19c4efa919446dadcaa) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Separate DatumOption into dedicated DatumHash and InlineDatum modules.
  - Add `DatumHash` module with `fromHex`, `toHex`, `fromBytes`, `toBytes` functions
  - Add `InlineDatum` module for inline plutus data
  - Refactor `DatumOption` to import from new modules (union type preserved)
  - Fix `BlockfrostUTxO` schema to include `address` field
  - Update all provider implementations to use new module imports

## 0.3.14

### Patch Changes

- [#131](https://github.com/IntersectMBO/evolution-sdk/pull/131) [`d21109b`](https://github.com/IntersectMBO/evolution-sdk/commit/d21109b3f42bdee33f1c8e3ecf274ca04735f8f5) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Add `sendAll()` API to TxBuilder for draining wallet assets to a single address.

  This new method simplifies the common use case of transferring all wallet assets:
  - Automatically selects all wallet UTxOs as inputs
  - Creates a single output with all assets minus the transaction fee
  - Properly calculates minimum lovelace for the destination output
  - Validates incompatibility with other operations (payToAddress, collectFrom, mint, staking, governance)

  Usage:

  ```typescript
  const tx = await client.newTx().sendAll({ to: recipientAddress }).build()
  ```

## 0.3.13

### Patch Changes

- [#128](https://github.com/IntersectMBO/evolution-sdk/pull/128) [`2742e40`](https://github.com/IntersectMBO/evolution-sdk/commit/2742e40ea0e62cd75d2a958bed0b6ff6138ded59) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - ### Provider Improvements: Full UTxO Resolution with Scripts and Datums

  **Blockfrost Provider:**
  - Added pagination support for `getUtxos` and `getUtxosWithUnit` (handles addresses with >100 UTxOs)
  - Full UTxO resolution now fetches reference scripts and resolves datum hashes
  - Updated `BlockfrostDelegation` schema to match actual `/accounts/{stake_address}` endpoint response
  - Added `BlockfrostAssetAddress` and `BlockfrostTxUtxos` schemas for proper endpoint handling
  - Improved `evaluateTx` to always use the more reliable `/utils/txs/evaluate/utxos` JSON endpoint
  - Added `EvaluationFailure` handling in evaluation response schema
  - Fixed delegation transformation to use `withdrawable_amount` for rewards
  - Added Conway era governance parameters (`drep_deposit`, `gov_action_deposit`) to protocol params

  **Kupmios Provider:**
  - Removed unnecessary double CBOR encoding for Plutus scripts (Kupo returns properly encoded scripts)

  **PoolKeyHash:**
  - Added `FromBech32` schema for parsing pool IDs in bech32 format (pool1...)
  - Added `fromBech32` and `toBech32` helper functions

  **Transaction Builder:**
  - Added `passAdditionalUtxos` option to control UTxO passing to provider evaluators (default: false to avoid OverlappingAdditionalUtxo errors)
  - Added `scriptDataFormat` option to choose between Conway-era array format and Babbage-era map format for redeemers
  - Fixed cost model detection to check reference scripts (not just witness set scripts) for Plutus version detection

## 0.3.12

### Patch Changes

- [#127](https://github.com/IntersectMBO/evolution-sdk/pull/127) [`15be602`](https://github.com/IntersectMBO/evolution-sdk/commit/15be602a53dfcf59b8f0ccec55081904eaf7ff89) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - **BREAKING CHANGE:** Remove `Core` namespace, flatten package structure

  ### What changed
  - Moved all modules from `src/core/` to `src/`
  - Removed the `Core` namespace export
  - Added `Cardano` namespace for API discovery/exploration
  - Individual module exports remain available for tree-shaking

  ### Migration

  **Before:**

  ```typescript
  import { Core } from "@evolution-sdk/evolution"
  const address = Core.Address.fromBech32("addr...")
  ```

  **After (namespace style):**

  ```typescript
  import { Cardano } from "@evolution-sdk/evolution"
  const address = Cardano.Address.fromBech32("addr...")
  ```

  **After (individual imports - recommended for production):**

  ```typescript
  import { Address } from "@evolution-sdk/evolution"
  const address = Address.fromBech32("addr...")
  ```

- [#125](https://github.com/IntersectMBO/evolution-sdk/pull/125) [`8b8ade7`](https://github.com/IntersectMBO/evolution-sdk/commit/8b8ade75f51dd1103dcf4b3714f0012d8e430725) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - # Remove SDK types and consolidate type system

  This release removes the duplicate SDK-level type wrappers and consolidates the type system to use core types throughout the codebase.

  ## Breaking Changes
  - **Removed SDK type modules**: Deleted redundant type wrappers including `sdk/Address.ts`, `sdk/AddressDetails.ts`, `sdk/Assets.ts`, `sdk/Credential.ts`, `sdk/Datum.ts`, `sdk/Delegation.ts`, `sdk/Network.ts`, `sdk/OutRef.ts`, `sdk/PolicyId.ts`, `sdk/PoolParams.ts`, `sdk/ProtocolParameters.ts`, `sdk/Relay.ts`, `sdk/RewardAddress.ts`, `sdk/Script.ts`, `sdk/UTxO.ts`, and `sdk/Unit.ts`
  - **Direct core type usage**: All components now use core types directly instead of going through SDK wrappers, simplifying the type system and reducing maintenance burden

  ## Bug Fixes
  - **Aiken UPLC evaluator**: Fixed incorrect RedeemerTag mappings in the Aiken WASM evaluator
    - Changed `cert: "publish"` → `cert: "cert"`
    - Changed `reward: "withdraw"` → `reward: "reward"`
    - Fixed `ex_units` to properly instantiate `Redeemer.ExUnits` class instead of plain objects
    - Changed `Number()` to `BigInt()` for ExUnits memory and steps values
  - **TransactionHash type handling**: Fixed numerous type errors related to `TransactionHash` object usage across test files
    - Removed incorrect `.fromHex()` calls on `TransactionHash` objects
    - Added proper `.toHex()` conversions for string operations
    - Fixed length checks and string comparisons to use hex representation

  ## Internal Changes
  - Simplified type imports across the codebase
  - Reduced code duplication between SDK and core type definitions
  - Improved type safety by using Effect Schema validation throughout

## 0.3.11

### Patch Changes

- [#122](https://github.com/IntersectMBO/evolution-sdk/pull/122) [`079fd98`](https://github.com/IntersectMBO/evolution-sdk/commit/079fd98c2a1457b2d0fa2417d6e29ef996b59411) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Add propose and vote APIs: introduce new operations for creating governance proposals and casting votes, including supporting types, procedures, and validators.

## 0.3.10

### Patch Changes

- [#120](https://github.com/IntersectMBO/evolution-sdk/pull/120) [`ed9bdc0`](https://github.com/IntersectMBO/evolution-sdk/commit/ed9bdc07011bcc4875b61fdd6b4f8e4219bb67e4) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Add governance and pool operation APIs to transaction builder

  This release adds comprehensive support for Conway-era governance operations and stake pool management:

  **New Delegation APIs**
  - `delegateToPool`: Delegate stake to a pool (with optional registration)
  - `delegateToDRep`: Delegate voting power to a DRep (with optional registration)
  - `delegateToPoolAndDRep`: Delegate to both pool and DRep simultaneously

  **DRep Operations**
  - `registerDRep`: Register as a Delegated Representative
  - `updateDRep`: Update DRep anchor/metadata
  - `deregisterDRep`: Deregister DRep and reclaim deposit

  **Constitutional Committee Operations**
  - `authCommitteeHot`: Authorize hot credential for committee member
  - `resignCommitteeCold`: Resign from constitutional committee

  **Stake Pool Operations**
  - `registerPool`: Register a new stake pool with parameters
  - `retirePool`: Retire a stake pool at specified epoch

  **Transaction Balance Improvements**
  - Proper accounting for certificate deposits and refunds
  - Withdrawal balance calculations
  - Minimum 1 input requirement enforcement (replay attack prevention)

## 0.3.9

### Patch Changes

- [#115](https://github.com/IntersectMBO/evolution-sdk/pull/115) [`0503b96`](https://github.com/IntersectMBO/evolution-sdk/commit/0503b968735bc221b3f4d005d5c97ac8a0a1c592) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - ### TxBuilder Composition API

  Add `compose()` and `getPrograms()` methods for modular transaction building:

  ```ts
  // Create reusable builder fragments
  const mintBuilder = client
    .newTx()
    .mintAssets({ policyId, assets: { tokenName: 1n }, redeemer })
    .attachScript({ script: mintingPolicy })

  const metadataBuilder = client.newTx().attachMetadata({ label: 674n, metadata: "Composed transaction" })

  // Compose multiple builders into one transaction
  const tx = await client
    .newTx()
    .payToAddress({ address, assets: { lovelace: 5_000_000n } })
    .compose(mintBuilder)
    .compose(metadataBuilder)
    .build()
  ```

  **Features:**
  - Merge operations from multiple builders into a single transaction
  - Snapshot accumulated operations with `getPrograms()` for inspection
  - Compose builders from different client instances
  - Works with all builder methods (payments, validity, metadata, minting, staking, etc.)

  ### Fixed Validity Interval Fee Calculation Bug

  Fixed bug where validity interval fields (`ttl` and `validityIntervalStart`) were not included during fee calculation, causing "insufficient fee" errors when using `setValidity()`.

  **Root Cause**: Validity fields were being added during transaction assembly AFTER fee calculation completed, causing the actual transaction to be 3-8 bytes larger than estimated.

  **Fix**: Convert validity Unix times to slots BEFORE the fee calculation loop and include them in the TransactionBody during size estimation.

  ### Error Type Corrections

  Corrected error types for pure constructor functions to use `never` instead of `TransactionBuilderError`:
  - `makeTxOutput` - creates TransactionOutput
  - `txOutputToTransactionOutput` - creates TransactionOutput
  - `mergeAssetsIntoUTxO` - creates UTxO
  - `mergeAssetsIntoOutput` - creates TransactionOutput
  - `buildTransactionInputs` - creates and sorts TransactionInputs

  ### Error Message Improvements

  Enhanced error messages throughout the builder to include underlying error details for better debugging.

## 0.3.8

### Patch Changes

- [#113](https://github.com/IntersectMBO/evolution-sdk/pull/113) [`7905507`](https://github.com/IntersectMBO/evolution-sdk/commit/79055076ab31214dc4c7462553484e9c2bcaf22c) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Add `attachMetadata()` operation to TransactionBuilder for attaching transaction metadata according to CIP-10 standard.

  **Changes:**
  - Added `attachMetadata()` method to attach metadata with custom labels
  - Metadata labels are now bigint (unbounded positive integers) supporting CIP-20 messages (label 674) and custom labels
  - Automatic computation of auxiliaryDataHash in transaction body when metadata is present
  - Proper fee calculation accounting for auxiliary data size
  - TransactionMetadatum refactored to simple union type: `string | bigint | Uint8Array | Map | Array`
  - Added `NonNegativeInteger` schema to Numeric module for unbounded non-negative integers

  **Example:**

  ```typescript
  await client
    .newTx()
    .attachMetadata({
      label: 674n, // CIP-20 message label
      metadata: "Hello Cardano!"
    })
    .payToAddress({ address, assets })
    .build()
    .then((tx) => tx.sign().submit())
  ```

## 0.3.7

### Patch Changes

- [#112](https://github.com/IntersectMBO/evolution-sdk/pull/112) [`c59507e`](https://github.com/IntersectMBO/evolution-sdk/commit/c59507eafd942cd5bce1d3608c9c3e9c99a4cac8) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Add transaction chaining support via `SignBuilder.chainResult()`
  - Add `chainResult()` method to `SignBuilder` for building dependent transactions
  - Returns `ChainResult` with `consumed`, `available` UTxOs and pre-computed `txHash`
  - Lazy evaluation with memoization - computed on first call, cached for subsequent calls
  - Add `signAndSubmit()` convenience method combining sign and submit in one call
  - Remove redundant `chain()`, `chainEffect()`, `chainEither()` methods from TransactionBuilder

- [#110](https://github.com/IntersectMBO/evolution-sdk/pull/110) [`9ddc79d`](https://github.com/IntersectMBO/evolution-sdk/commit/9ddc79dbc9b6667b3f2981dd06875878d9ad14f5) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - ### Native Scripts & Multi-Sig Support
  - **`addSigner` operation**: Add required signers to transactions for multi-sig and script validation
  - **Native script minting**: Full support for `ScriptAll`, `ScriptAny`, `ScriptNOfK`, `InvalidBefore`, `InvalidHereafter`
  - **Reference scripts**: Use native scripts via `readFrom` instead of attaching them to transactions
  - **Multi-sig spending**: Spend from native script addresses with multi-party signing
  - **Improved fee calculation**: Accurate fee estimation for transactions with native scripts and reference scripts

  ### API Changes
  - `UTxO.scriptRef` type changed from `ScriptRef` to `Script` for better type safety
  - `PayToAddressParams.scriptRef` renamed to `script` for consistency
  - Wallet `signTx` now accepts `referenceUtxos` context for native script signer detection
  - Client `signTx` auto-fetches reference UTxOs when signing transactions with reference inputs

- [#109](https://github.com/IntersectMBO/evolution-sdk/pull/109) [`0730f23`](https://github.com/IntersectMBO/evolution-sdk/commit/0730f2353490ff1fa75743cccc0d05b33cff1b23) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - ### TxBuilder setValidity API

  Add `setValidity()` method to TxBuilder for setting transaction validity intervals:

  ```ts
  client.newTx()
    .setValidity({
      from: Date.now(),           // Valid after this Unix time (optional)
      to: Date.now() + 300_000    // Expires after this Unix time (optional)
    })
    .payToAddress({ ... })
    .build()
  ```

  - Times are provided as Unix milliseconds and converted to slots during transaction assembly
  - At least one of `from` or `to` must be specified
  - Validates that `from < to` when both are provided

  ### slotConfig support for devnets

  Add `slotConfig` parameter to `createClient()` for custom slot configurations:

  ```ts
  const slotConfig = Cluster.getSlotConfig(devnetCluster)
  const client = createClient({
    network: 0,
    slotConfig,  // Custom slot config for devnet
    provider: { ... },
    wallet: { ... }
  })
  ```

  Priority chain for slot config resolution:
  1. `BuildOptions.slotConfig` (per-transaction override)
  2. `TxBuilderConfig.slotConfig` (client default)
  3. `SLOT_CONFIG_NETWORK[network]` (hardcoded fallback)

  ### Cluster.getSlotConfig helper

  Add `getSlotConfig()` helper to derive slot configuration from devnet cluster genesis:

  ```ts
  const slotConfig = Cluster.getSlotConfig(cluster)
  // Returns: { zeroTime, zeroSlot, slotLength }
  ```

## 0.3.6

### Patch Changes

- [#107](https://github.com/IntersectMBO/evolution-sdk/pull/107) [`1e1aec8`](https://github.com/IntersectMBO/evolution-sdk/commit/1e1aec88dfc726ff66809f51671d80b3f469eb5c) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - ### Added: Redeemer Labels for Script Debugging

  Added optional `label` property to redeemer operations (`collectFrom`, `withdraw`, `mint`, and stake operations) to help identify which script failed during evaluation.

  ```typescript
  client
    .newTx()
    .collectFrom({
      inputs: [utxo],
      redeemer: makeSpendRedeemer(999n),
      label: "coordinator-spend-utxo" // Shows in failure output
    })
    .withdraw({
      stakeCredential,
      amount: 0n,
      redeemer: makeWithdrawRedeemer([999n]),
      label: "coordinator-withdrawal"
    })
  ```

  When scripts fail, the `EvaluationError` now includes a structured `failures` array:

  ```typescript
  interface ScriptFailure {
    purpose: "spend" | "mint" | "withdraw" | "cert"
    index: number
    label?: string // User-provided label
    redeemerKey: string // e.g., "spend:0", "withdraw:0"
    utxoRef?: string // For spend failures
    credential?: string // For withdraw/cert failures
    policyId?: string // For mint failures
    validationError: string
    traces: string[]
  }
  ```

  ### Added: Stake Operations

  Full support for Conway-era stake operations:
  - `registerStake` - Register stake credential (RegCert)
  - `deregisterStake` - Deregister stake credential (UnregCert)
  - `delegateTo` - Delegate to pool and/or DRep (StakeDelegation, VoteDelegCert, StakeVoteDelegCert)
  - `registerAndDelegateTo` - Combined registration + delegation (StakeRegDelegCert, VoteRegDelegCert, StakeVoteRegDelegCert)
  - `withdraw` - Withdraw staking rewards (supports coordinator pattern with amount: 0n)

  All operations support script-controlled credentials with RedeemerBuilder for deferred redeemer resolution.

## 0.3.5

### Patch Changes

- [#105](https://github.com/IntersectMBO/evolution-sdk/pull/105) [`98b59fa`](https://github.com/IntersectMBO/evolution-sdk/commit/98b59fa49d5a4e454e242a9c400572677e2f986f) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Add deferred redeemer construction for dynamic index resolution

  **RedeemerBuilder module** (`RedeemerBuilder.ts`):
  - `IndexedInput` type: `{ index: number, utxo: UTxO }` - provides the final sorted index and original UTxO after coin selection
  - Three modes for redeemer construction:
    - `Static`: Direct Data value when index not needed
    - `Self`: Per-input function `(input: IndexedInput) => Data` for single UTxO index
    - `Batch`: Multi-input function `(inputs: IndexedInput[]) => Data` for stake validator coordinator pattern
  - Type guards: `isSelfFn`, `isBatchBuilder`, `isStaticData`
  - Internal types: `DeferredRedeemer`, `toDeferredRedeemer`

  **Evaluation phase updates**:
  - Add `resolveDeferredRedeemers` to convert deferred redeemers after coin selection
  - Build `refToIndex` and `refToUtxo` mappings from sorted inputs
  - Invoke Self/Batch callbacks with resolved `IndexedInput` objects

  **Operations updates**:
  - `collectFrom` and `mintTokens` now accept `RedeemerArg` (Data | SelfRedeemerFn | BatchRedeemerBuilder)
  - Store deferred redeemers in `state.deferredRedeemers` for later resolution

  **Test coverage** (`TxBuilder.RedeemerBuilder.test.ts`):
  - Tests for all three modes with mint_multi_validator.ak spec

  **Architecture docs** (`redeemer-indexing.mdx`):
  - Document the circular dependency problem and deferred construction solution
  - Explain stake validator coordinator pattern with O(1) index lookup

## 0.3.4

### Patch Changes

- [#101](https://github.com/IntersectMBO/evolution-sdk/pull/101) [`aaf0882`](https://github.com/IntersectMBO/evolution-sdk/commit/aaf0882e280fad9769410a81419ebf1c6af48785) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - ### Core Module Enhancements

  **Mint Module**
  - Added `Mint.getByHex()` and `Mint.getAssetsByPolicyHex()` utilities for hex-based lookups
  - Fixed `Mint.insert`, `removePolicy`, `removeAsset`, and `get` to use content-based equality (`Equal.equals`) instead of reference equality for PolicyId/AssetName lookups

  **Fee Calculation**
  - Fixed `calculateFeeIteratively` to include mint field in fee calculation via TxContext access
  - Removed unnecessary 5000n fee buffer that caused fee overpayment

  **Transaction Builder**
  - Added `.mint()` method to TransactionBuilder for native token minting/burning
  - `.attachScript()` now accepts `{ script: CoreScript }` parameter format
  - Improved type safety by using Core types directly instead of SDK wrappers

  ### Devnet Package

  **Test Infrastructure**
  - Added `TxBuilder.Mint.test.ts` with devnet submit tests for minting and burning
  - Updated `TxBuilder.Scripts.test.ts` to use Core types (`PlutusV2.PlutusV2`) instead of SDK format
  - Refactored `createCoreTestUtxo` helper to accept Core `Script` types directly
  - Removed unused `createTestUtxo` (SDK format) helper
  - Added `Genesis.calculateUtxosFromConfig()` for retrieving initial UTxOs from genesis config
  - Replaced all `Buffer.from().toString("hex")` with `Text.toHex()` in tests

  ### Breaking Changes
  - `attachScript()` now requires `{ script: ... }` object format instead of passing script directly
  - Test helpers now use Core types exclusively

- [#103](https://github.com/IntersectMBO/evolution-sdk/pull/103) [`65b7259`](https://github.com/IntersectMBO/evolution-sdk/commit/65b7259b8b250b87d5420bca6458a5e862ba9406) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - ### Remove Buffer Usage from Source Code

  Replaced all `Buffer.from()` usage with `Bytes.fromHex()` and `Bytes.toHex()` from the core module for better cross-platform compatibility.

  **Files Updated:**
  - `TxBuilderImpl.ts` - Use `Bytes.toHex()` for key hash hex conversion in `buildFakeWitnessSet`
  - `Assets/index.ts` - Use `Bytes.fromHex()` for policy ID and asset name decoding
  - `MaestroEffect.ts` - Use `Bytes.fromHex()` for transaction CBOR conversion
  - `Ogmios.ts` - Use `Bytes.toHex()` for datum hash hex conversion
  - `KupmiosEffects.ts` - Use `Bytes.fromHex()` for datum hash and script bytes decoding

- [#104](https://github.com/IntersectMBO/evolution-sdk/pull/104) [`c26391a`](https://github.com/IntersectMBO/evolution-sdk/commit/c26391a3783a5dca95b2ab1b2af95c98c62e4966) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - ### PlutusV3 Minting Support
  - Add PlutusV3 script minting with automatic script evaluation via Ogmios
  - Add `mintAssets` builder method for Plutus script-based minting policies
  - Add `attachScript` builder method for attaching Plutus scripts to transactions
  - Support both minting (positive amounts) and burning (negative amounts)

  ### Redeemer API Improvements
  - **Breaking**: Change `redeemer` parameter type from `string` (CBOR hex) to `Data.Data`
    - Affects `collectFrom()` and `mintAssets()` builder methods
    - Provides type-safe redeemer construction without manual CBOR encoding
    - Example: `redeemer: Data.constr(0n, [Data.int(1n)])` instead of hex strings

  ### Core Module Additions
  - Add `Redeemers` module with Conway CDDL-compliant encoding (array format)
  - Refactor `hashScriptData` to use proper module encoders for redeemers and datums
  - Add `Redeemers.toCBORBytes()` for script data hash computation

  ### Internal Improvements
  - Store `PlutusData.Data` directly in builder state instead of CBOR hex strings
  - Remove redundant CBOR hex encoding/decoding in transaction assembly
  - Add PlutusV3 minting devnet tests with real script evaluation

## 0.3.3

### Patch Changes

- [#98](https://github.com/IntersectMBO/evolution-sdk/pull/98) [`ef563f3`](https://github.com/IntersectMBO/evolution-sdk/commit/ef563f305879e6e7411d930a87733cc4e9f34314) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Migrate transaction builder and provider layer to use Core UTxO types throughout the SDK.

  ### New Core Types
  - **`Core.UTxO`** — Schema-validated UTxO with branded types (`TransactionHash`, `Address`, `Assets`)
  - **`Core.Assets`** — Enhanced with `merge`, `subtract`, `negate`, `getAsset`, `setAsset`, `hasAsset` operations
  - **`Core.Time`** — New module for slot/time conversions with `SlotConfig`, `Slot`, `UnixTime`
  - **`Core.Address`** — Added `getAddressDetails`, `getPaymentCredential`, `getStakingCredential` utilities

  ### SDK Changes
  - Provider methods (`getUtxos`, `getUtxoByUnit`, `getUtxosWithUnit`) now return `Core.UTxO.UTxO[]`
  - Client methods (`getWalletUtxos`, `newTx`) use Core UTxO internally
  - Transaction builder accepts `Core.UTxO.UTxO[]` for `availableUtxos`
  - `Genesis.calculateUtxosFromConfig` and `Genesis.queryUtxos` return Core UTxOs

  ### Rationale

  The SDK previously used a lightweight `{ txHash, outputIndex, address, assets }` record for UTxOs, requiring constant conversions when interfacing with the Core layer (transaction building, CBOR serialization). This caused:
  1. **Conversion overhead** — Every transaction build required converting SDK UTxOs to Core types
  2. **Type ambiguity** — `txHash: string` vs `TransactionHash`, `address: string` vs `Address` led to runtime errors
  3. **Inconsistent APIs** — Some methods returned Core types, others SDK types

  By standardizing on Core UTxO:
  - **Zero conversion** — UTxOs flow directly from provider → wallet → builder → transaction
  - **Type safety** — Branded types prevent mixing up transaction hashes, addresses, policy IDs
  - **Unified model** — Single UTxO representation across the entire SDK

  ### Migration

  ```typescript
  // Before
  const lovelace = Assets.getAsset(utxo.assets, "lovelace")
  const txId = utxo.txHash
  const idx = utxo.outputIndex
  const addr = utxo.address // string

  // After
  const lovelace = utxo.assets.lovelace
  const txId = Core.TransactionHash.toHex(utxo.transactionId)
  const idx = utxo.index // bigint
  const addr = Core.Address.toBech32(utxo.address) // or use Address directly
  ```

## 0.3.2

### Patch Changes

- [#88](https://github.com/IntersectMBO/evolution-sdk/pull/88) [`61ffded`](https://github.com/IntersectMBO/evolution-sdk/commit/61ffded47892f12bda6f538e8028b3fd64492187) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Add CIP-30 message signing support with modular architecture

  This release introduces comprehensive CIP-30 `signData` and `verifyData` support, implementing the complete COSE Sign1 specification with a clean, modular structure:

  **New Features:**
  - Full CIP-30 message signing (`signData`) and verification (`verifyData`) implementation
  - COSE (CBOR Object Signing and Encryption) primitives per RFC 8152

## 0.3.1

### Patch Changes

- [#86](https://github.com/IntersectMBO/evolution-sdk/pull/86) [`5ee95bc`](https://github.com/IntersectMBO/evolution-sdk/commit/5ee95bc78220c9aa72bda42954b88e47c81a23eb) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Fix UTxO references in transaction building.

## 0.3.0

### Minor Changes

- [#76](https://github.com/IntersectMBO/evolution-sdk/pull/76) [`1f0671c`](https://github.com/IntersectMBO/evolution-sdk/commit/1f0671c068d44c1f88e677eb2d8bb55312ff2c38) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Extract devnet functionality to separate `@evolution-sdk/devnet` package for better modularity.

## 0.2.5

### Patch Changes

- [#72](https://github.com/IntersectMBO/evolution-sdk/pull/72) [`ea9ffbe`](https://github.com/IntersectMBO/evolution-sdk/commit/ea9ffbe11a8b6a8e97c1531c108d5467a7eda6a8) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Add Plutus script spending support with reference inputs and inline datums.

## 0.2.4

### Patch Changes

- [#70](https://github.com/IntersectMBO/evolution-sdk/pull/70) [`5b735c8`](https://github.com/IntersectMBO/evolution-sdk/commit/5b735c856fac3562f0e5892bf84c841b1dc85281) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Add Kupmios provider combining Kupo and Ogmios for efficient querying.

## 0.2.3

### Patch Changes

- [#68](https://github.com/IntersectMBO/evolution-sdk/pull/68) [`29c3e4d`](https://github.com/IntersectMBO/evolution-sdk/commit/29c3e4d3bac9b35c1586c6a94d6aee037aeb6d62) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Add Maestro provider support.

## 0.2.2

### Patch Changes

- [#66](https://github.com/IntersectMBO/evolution-sdk/pull/66) [`7bb1da3`](https://github.com/IntersectMBO/evolution-sdk/commit/7bb1da32488c5a1a92a9c8b90e5aa4514e004232) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Add Blockfrost provider support.

- [#64](https://github.com/IntersectMBO/evolution-sdk/pull/64) [`844dfec`](https://github.com/IntersectMBO/evolution-sdk/commit/844dfeccb48c0af0ce0cebfc67e6cdcc67e28cc8) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Improve transaction builder API with better error handling.

## 0.2.1

### Patch Changes

- [#62](https://github.com/IntersectMBO/evolution-sdk/pull/62) [`0dcf415`](https://github.com/IntersectMBO/evolution-sdk/commit/0dcf4155e7950ff46061100300355fb0a69e902d) Thanks [@solidsnakedev](https://github.com/solidsnakedev)! - Initial public release with core transaction building functionality.
