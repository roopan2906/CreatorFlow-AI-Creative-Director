import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Node's --watch mode attempts to watch --env-file paths even when the optional
// file is absent. Loading it here keeps local startup credential-free and quiet.
const envPath = fileURLToPath(new URL("../.env", import.meta.url));

if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}
