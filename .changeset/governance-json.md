---
"@evolution-sdk/evolution": patch
---

Fix printing Conway transactions with votes or proposals. The JSON representations of governance action indices, protocol versions, intervals, cost models and protocol parameter updates now use decimal strings for bigint values. This preserves precision in `JSON.stringify(tx)` and `tx.toString()` without changing the transaction's CBOR.
