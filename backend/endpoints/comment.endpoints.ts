import { Elysia, t } from "elysia";
import {
	createComment,
	deleteComment,
	getCommentById,
	getComments,
	updateComment,
} from "../logic/comment.logic";

const commentEndpoints = new Elysia({ prefix: "/comments" })
	.get("/post/:postId", ({ params }) => getComments(params.postId), {
		detail: { tags: ["Comments"], summary: "List comments for a post" },
	})
	.post(
		"/post/:postId",
		({ params, request, body }) =>
			createComment(request.headers, params.postId, body),
		{
			body: t.Object({
				comment: t.String(),
				parentCommentId: t.Optional(t.Union([t.String(), t.Number()])),
			}),
			detail: { tags: ["Comments"], summary: "Create a comment or reply" },
		},
	)
	.get("/:id", ({ params }) => getCommentById(params.id), {
		detail: { tags: ["Comments"], summary: "Get one comment" },
	})
	.put(
		"/:id",
		({ params, request, body }) =>
			updateComment(request.headers, params.id, body),
		{
			body: t.Object({ comment: t.String() }),
			detail: { tags: ["Comments"], summary: "Replace a comment" },
		},
	)
	.patch(
		"/:id",
		({ params, request, body }) =>
			updateComment(request.headers, params.id, body),
		{
			body: t.Object({ comment: t.Optional(t.String()) }),
			detail: { tags: ["Comments"], summary: "Partially update a comment" },
		},
	)
	.delete(
		"/:id",
		({ params, request }) => deleteComment(request.headers, params.id),
		{ detail: { tags: ["Comments"], summary: "Delete a comment" } },
	);

export default commentEndpoints;
