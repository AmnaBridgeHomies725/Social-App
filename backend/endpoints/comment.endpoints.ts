import { Elysia, t } from "elysia";
import { createComment, getComments } from "../logic/comment.logic";

const commentEndpoints = new Elysia({ prefix: "/comments" })
	.get("/post/:postId", ({ params }) => getComments(params.postId))
	.post(
		"/post/:postId",
		({ params, request, body }) =>
			createComment(request.headers, params.postId, body),
		{
			body: t.Object({
				comment: t.String(),
				parentCommentId: t.Optional(t.Union([t.String(), t.Number()])),
			}),
		},
	);

export default commentEndpoints;
