---
"@evolution-sdk/evolution": patch
---

Flat decoding now rejects invalid UTF-8 in UPLC string constants with a `UPLCError` and preserves a leading U+FEFF when a string is decoded and re-encoded.
