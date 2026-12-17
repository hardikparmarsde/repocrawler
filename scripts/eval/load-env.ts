// Imported first by eval scripts so .env.local is loaded before lib/env validates.
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
