/** Compatibility entry for instance-specific Codex login launchers. */
import { runCodexLongLogin } from "../src/auth"

await runCodexLongLogin(process.argv.includes("--check"))
