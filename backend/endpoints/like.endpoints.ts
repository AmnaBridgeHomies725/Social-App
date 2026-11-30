import { Elysia } from "elysia";
import { toggleLike, toggleSavedPost } from "../logic/like.logic";

const likeEndpoints = new Elysia({ prefix: "/posts" })
	.post("/:id/like", ({ params, request }) =>
		toggleLike(request.headers, params.id),
	)
	.post("/:id/save", ({ params, request }) =>
		toggleSavedPost(request.headers, params.id),
	);

export default likeEndpoints;
