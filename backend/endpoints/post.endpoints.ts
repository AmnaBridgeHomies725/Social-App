import { Elysia, t } from "elysia";
import {
	createPost,
	getFeed,
	getPostById,
	getSavedCount,
	getSavedPosts,
} from "../logic/post.logic";

const postEndpoints = new Elysia({ prefix: "/posts" })
	.get("/", ({ request, query }) => getFeed(request.headers, query), {
		query: t.Object({
			pageSize: t.Optional(t.Numeric()),
			cursor: t.Optional(t.String()),
		}),
	})
	.get("/saved/count", ({ request }) => getSavedCount(request.headers))
	.get("/saved", ({ request }) => getSavedPosts(request.headers))
	.get("/:id", ({ params, request }) => getPostById(params.id, request.headers))
	.post("/", ({ request, body }) => createPost(request.headers, body), {
		body: t.Object({
			text: t.String(),
			imageUrl: t.Optional(t.String()),
		}),
	});

export default postEndpoints;
