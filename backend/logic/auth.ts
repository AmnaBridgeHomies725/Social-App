import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import db from "../database/connection";
import * as schema from "../schemas/schema";
import { ApiError } from "./api-error";

export const auth = betterAuth({
	baseURL: process.env.VITE_API_URL ?? "http://localhost:3001",
	database: drizzleAdapter(db, { provider: "pg", schema }),
	emailAndPassword: { enabled: true },
	trustedOrigins: [process.env.FRONTEND_URL ?? "http://localhost:3000"].filter(
		(value): value is string => Boolean(value),
	),
});

export async function getSession(headers: Headers) {
	const session = await auth.api.getSession({ headers });
	if (!session) return null;

	return {
		id: session.user.id,
		name: session.user.name,
		email: session.user.email,
	};
}

export async function requireSession(headers: Headers) {
	const session = await auth.api.getSession({ headers });
	if (!session) throw new ApiError(401, "Please login first.");
	return session;
}
