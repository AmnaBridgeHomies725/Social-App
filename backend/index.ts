import "dotenv/config";
import { cors } from "@elysiajs/cors";
import { node } from "@elysiajs/node";
import { openapi } from "@elysiajs/openapi";
import { Elysia } from "elysia";
import authEndpoints from "./endpoints/auth.endpoints";
import commentEndpoints from "./endpoints/comment.endpoints";
import likeEndpoints from "./endpoints/like.endpoints";
import postEndpoints from "./endpoints/post.endpoints";
import profileEndpoints from "./endpoints/profile.endpoints";
import uploadEndpoints from "./endpoints/upload.endpoints";
import { ApiError } from "./logic/api-error";

const app = new Elysia({ adapter: node() })
	.use(
		cors({
			origin: process.env.FRONTEND_URL ?? "http://localhost:3000",
			credentials: true,
		}),
	)
	.use(openapi())
	.onError(({ error, set }) => {
		if (error instanceof ApiError) {
			set.status = error.status;
			return { message: error.message };
		}
	})
	.use(authEndpoints)
	.use(postEndpoints)
	.use(commentEndpoints)
	.use(likeEndpoints)
	.use(profileEndpoints)
	.use(uploadEndpoints)
	.get("/", () => ({ message: "Social App Elysia Backend is running!" }))
	.listen(3001);

console.log(
	`Elysia server is running at ${app.server?.hostname}:${app.server?.port}`,
);
