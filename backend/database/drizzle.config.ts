import { defineConfig } from "drizzle-kit";
import "dotenv/config";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
	throw new Error("DATABASE_URL is not defined");
}

export default defineConfig({
	schema: "./backend/schemas/schema.ts",
	out: "./backend/database/migrations",
	dialect: "postgresql",
	dbCredentials: {
		url: databaseUrl,
	},
});
