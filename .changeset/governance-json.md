---
"@evolution-sdk/evolution": minor
---

Fix printing Conway transactions with votes or proposals. `JSON.stringify(tx)` and `tx.toString()` threw `Do not know how to serialize a BigInt` on governance action indices, protocol versions, intervals, cost models and protocol parameter updates. Their `toJSON()` now writes those bigint values as decimal strings. The transaction's CBOR is unchanged.

Breaking: `toJSON()` returns strings where it returned `bigint` for `GovActionId` (`govActionIndex`), `ProtocolVersion` (`major`, `minor`), `UnitInterval` and `NonnegativeInterval` (`numerator`, `denominator`), the elements of `CostModel` `costs`, and the numeric fields of `ProtocolParamUpdate`. `ProtocolParamUpdate`'s execution units (`maxTxExUnits`, `maxBlockExUnits`) gain a `toJSON` that writes `mem` and `steps` as strings. Code that read these fields as `bigint` needs to parse them or use the class fields directly.
