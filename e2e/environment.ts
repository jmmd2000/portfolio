import "dotenv/config";
import { z } from "zod";
import { assertTestDatabase } from "$lib/server/db/wipe";

const environmentSchema = z.object({
  DATABASE_URL_TEST_E2E: z.url(),
});

const parsedEnvironment = environmentSchema.safeParse(process.env);

if (!parsedEnvironment.success) {
  console.error("Invalid e2e environment variables:", z.flattenError(parsedEnvironment.error).fieldErrors);
  throw new Error("Invalid e2e environment variables. Check .env against .env.example.");
}

// Here and not in the setup, because the Playwright config loads this before it starts the server, which also writes to the database
assertTestDatabase(parsedEnvironment.data.DATABASE_URL_TEST_E2E);

/** Environment variables for the e2e tests, validated once when this module loads. */
export const e2eEnvironment = parsedEnvironment.data;
