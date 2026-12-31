---
"@evolution-sdk/evolution": patch
---

CBOR text strings that start with a byte order mark (U+FEFF) keep it when decoded. Before, it was dropped, so transaction metadata with such text re-encoded to different bytes and no longer matched its auxiliary data hash.
