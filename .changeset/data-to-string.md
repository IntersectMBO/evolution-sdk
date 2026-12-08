---
"@evolution-sdk/evolution": minor
---

`toString` and `toJSON` now render Plutus data. `toString` threw `Do not know how to serialize a BigInt` on any `InlineDatum`, `UTxO`, `TxOut`, `TransactionOutput`, `Redeemer`, `RedeemerMap`, `RedeemerArray` or `TransactionWitnessSet` whose data held an integer or a constructor, and so did a template string or `JSON.stringify` holding one. Data without integers rendered wrongly: a byte string as an object of byte values, and a map as `{}`.

The new `Data.toJSON` returns data as tagged JSON, so an integer, a byte string, a list and a map never render the same: `{ "int": 42 }`, `{ "bytes": "ab" }`, `{ "list": [...] }`, `{ "map": [{ "k": ..., "v": ... }] }` and `{ "constructor": 0, "fields": [...] }`. An integer or constructor index too large for a JSON number is written as a decimal string. `InlineDatum`, `Redeemer`, `RedeemerMap`, `RedeemerArray` and `TransactionWitnessSet` use it in `toJSON`. `RedeemerValue`, which `RedeemerMap.get` returns, gains `toJSON` and `toString`.

Breaking: `toJSON().data` on these classes, and `plutusData` on `TransactionWitnessSet.toJSON()`, change from `Data` to that JSON form. `Value.toJSON().coin` changes from `bigint` to a decimal string, as `MultiAsset` already writes quantities, so `toString` no longer throws on a `BabbageTransactionOutput`. Code that read these fields as `bigint` or `Uint8Array` needs to read the new form or use the class fields directly.

`console.log` and `util.inspect` still show the data itself, with `bigint` integers and `Uint8Array` bytes.
