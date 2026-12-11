import * as BlockchainApplied from "../../provider/BlockchainApplied.js"
import * as Blockfrost from "../../provider/Blockfrost.js"
import * as Koios from "../../provider/Koios.js"
import * as Kupmios from "../../provider/Kupmios.js"
import type { Provider } from "../../provider/Provider.js"
import type { BlockchainAppliedConfig, BlockfrostConfig, KoiosConfig, KupmiosConfig } from "../Client.js"

// ── Blockfrost ────────────────────────────────────────────────────────────────
export const blockfrost = (config: BlockfrostConfig): Provider => Blockfrost.custom(config.baseUrl, config.projectId)

// ── Koios ─────────────────────────────────────────────────────────────────────
export const koios = (config: KoiosConfig): Provider => new Koios.Koios(config.baseUrl, config.token)

// ── Kupmios ───────────────────────────────────────────────────────────────────
export const kupmios = (config: KupmiosConfig): Provider =>
  new Kupmios.KupmiosProvider(config.kupoUrl, config.ogmiosUrl, config.headers)

// ── Blockchain Applied ───────────────────────────────────────────────────────
export const blockchainApplied = (config: BlockchainAppliedConfig): Provider =>
  BlockchainApplied.custom(config.baseUrl, config.token)
