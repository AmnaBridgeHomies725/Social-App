import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../schemas/schema";

config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
	throw new Error("DATABASE_URL is not defined");
}

const client = postgres(connectionString);

const db = drizzle(client, { schema });

export default db;
