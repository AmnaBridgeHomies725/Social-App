import { Elysia, t } from "elysia";
import {
	getLikeState,
	setLike,
	toggleLike,
	toggleSavedPost,
} from "../logic/like.logic";

const likeEndpoints = new Elysia({ prefix: "/posts" })
	.get(
		"/:id/like",
		({ params, request }) => getLikeState(request.headers, params.id),
		{ detail: { tags: ["Likes"], summary: "Get like status and count" } },
	)
	.post(
		"/:id/like",
		({ params, request }) => toggleLike(request.headers, params.id),
		{ detail: { tags: ["Likes"], summary: "Toggle the current user's like" } },
	)
	.put(
		"/:id/like",
		({ params, request }) => setLike(request.headers, params.id, true),
		{ detail: { tags: ["Likes"], summary: "Like a post" } },
	)
	.patch(
		"/:id/like",
		({ params, request, body }) =>
			setLike(request.headers, params.id, body.liked),
		{
			body: t.Object({ liked: t.Boolean() }),
			detail: { tags: ["Likes"], summary: "Set the current user's like" },
		},
	)
	.delete(
		"/:id/like",
		({ params, request }) => setLike(request.headers, params.id, false),
		{ detail: { tags: ["Likes"], summary: "Unlike a post" } },
	)
	.post(
		"/:id/save",
		({ params, request }) => toggleSavedPost(request.headers, params.id),
		{ detail: { tags: ["Posts"], summary: "Toggle saved state" } },
	);

export default likeEndpoints;
