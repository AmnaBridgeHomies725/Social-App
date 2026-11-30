import { Elysia, t } from "elysia";
import {
	createPost,
	deletePost,
	getFeed,
	getPostById,
	getSavedCount,
	getSavedPosts,
	patchPost,
	replacePost,
} from "../logic/post.logic";

const postEndpoints = new Elysia({ prefix: "/posts" })
	.get("/", ({ request, query }) => getFeed(request.headers, query), {
		query: t.Object({
			pageSize: t.Optional(t.Numeric()),
			cursor: t.Optional(t.String()),
		}),
		detail: { tags: ["Posts"], summary: "List posts" },
	})
	.get("/saved/count", ({ request }) => getSavedCount(request.headers), {
		detail: { tags: ["Posts"], summary: "Get saved post count" },
	})
	.get("/saved", ({ request }) => getSavedPosts(request.headers), {
		detail: { tags: ["Posts"], summary: "List saved posts" },
	})
	.get(
		"/:id",
		({ params, request }) => getPostById(params.id, request.headers),
		{
			detail: { tags: ["Posts"], summary: "Get one post" },
		},
	)
	.post("/", ({ request, body }) => createPost(request.headers, body), {
		body: t.Object({
			text: t.String(),
			imageUrl: t.Optional(t.String()),
		}),
		detail: { tags: ["Posts"], summary: "Create a post" },
	})
	.put(
		"/:id",
		({ params, request, body }) =>
			replacePost(request.headers, params.id, body),
		{
			body: t.Object({
				text: t.String(),
				imageUrl: t.Optional(t.Nullable(t.String())),
			}),
			detail: { tags: ["Posts"], summary: "Replace a post" },
		},
	)
	.patch(
		"/:id",
		({ params, request, body }) => patchPost(request.headers, params.id, body),
		{
			body: t.Object({
				text: t.Optional(t.String()),
				imageUrl: t.Optional(t.Nullable(t.String())),
			}),
			detail: { tags: ["Posts"], summary: "Partially update a post" },
		},
	)
	.delete(
		"/:id",
		({ params, request }) => deletePost(request.headers, params.id),
		{
			detail: { tags: ["Posts"], summary: "Delete a post" },
		},
	);

export default postEndpoints;
