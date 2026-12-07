---
"@evolution-sdk/evolution": minor
---

Remove the Maestro provider, including `withMaestro`, `MaestroConfig`, and the `@evolution-sdk/evolution/sdk/provider/Maestro` subpath export. Since Maestro's sunset, the `mainnet`, `preprod`, and `preview.gomaestro-api.org` endpoints no longer resolve, so existing `withMaestro` calls already fail.

Migrate to `withBlockfrost`, `withKoios`, or `withKupmios` instead.
