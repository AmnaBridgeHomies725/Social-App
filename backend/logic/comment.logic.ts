import { asc, eq } from "drizzle-orm";
import db from "../database/connection";
import { comments, posts, profiles, user } from "../schemas/schema";
import { ApiError } from "./api-error";
import { requireSession } from "./auth";

function parseId(value: string | number) {
	const id = Number(value);
	if (!Number.isInteger(id) || id <= 0) {
		throw new ApiError(400, "Invalid ID.");
	}
	return id;
}

export async function getComments(postIdValue: string) {
	const postId = parseId(postIdValue);
	const [post] = await db
		.select({ id: posts.id })
		.from(posts)
		.where(eq(posts.id, postId))
		.limit(1);
	if (!post) throw new ApiError(404, "Post not found.");

	const rows = await db
		.select({
			id: comments.id,
			post_id: comments.postId,
			parent_comment_id: comments.parentCommentId,
			user_id: comments.userId,
			profileUsername: profiles.username,
			accountName: user.name,
			user_image_url: profiles.imageUrl,
			comment: comments.comment,
			created_at: comments.createdAt,
		})
		.from(comments)
		.leftJoin(user, eq(comments.userId, user.id))
		.leftJoin(profiles, eq(comments.userId, profiles.userId))
		.where(eq(comments.postId, postId))
		.orderBy(asc(comments.createdAt), asc(comments.id));

	return rows.map((row) => ({
		...row,
		id: String(row.id),
		post_id: String(row.post_id),
		parent_comment_id: row.parent_comment_id
			? String(row.parent_comment_id)
			: null,
		user_id: row.user_id ?? "",
		user_name: row.profileUsername ?? row.accountName ?? "Unknown",
		created_at: row.created_at.toISOString(),
	}));
}

export async function createComment(
	headers: Headers,
	postIdValue: string,
	input: { comment: string; parentCommentId?: string | number },
) {
	const session = await requireSession(headers);
	const postId = parseId(postIdValue);
	const text = input.comment.trim();
	if (!text) throw new ApiError(400, "Comment cannot be empty.");
	if (text.length > 300) {
		throw new ApiError(400, "Comment cannot exceed 300 characters.");
	}

	const [post] = await db
		.select({ id: posts.id })
		.from(posts)
		.where(eq(posts.id, postId))
		.limit(1);
	if (!post) throw new ApiError(404, "Post not found.");

	const parentCommentId = input.parentCommentId
		? parseId(input.parentCommentId)
		: null;
	if (parentCommentId) {
		const [parent] = await db
			.select({
				id: comments.id,
				postId: comments.postId,
				parentCommentId: comments.parentCommentId,
			})
			.from(comments)
			.where(eq(comments.id, parentCommentId))
			.limit(1);
		if (!parent || parent.postId !== postId) {
			throw new ApiError(400, "The parent comment was not found on this post.");
		}
		if (parent.parentCommentId) {
			throw new ApiError(
				400,
				"Replies can only be added to an original comment.",
			);
		}
	}

	const [profile] = await db
		.select({ username: profiles.username, imageUrl: profiles.imageUrl })
		.from(profiles)
		.where(eq(profiles.userId, session.user.id))
		.limit(1);
	const [newComment] = await db
		.insert(comments)
		.values({
			postId,
			userId: session.user.id,
			parentCommentId,
			comment: text,
		})
		.returning();

	return {
		id: String(newComment.id),
		post_id: String(newComment.postId),
		parent_comment_id: newComment.parentCommentId
			? String(newComment.parentCommentId)
			: null,
		user_id: session.user.id,
		user_name: profile?.username ?? session.user.name,
		user_image_url: profile?.imageUrl ?? null,
		comment: newComment.comment,
		created_at: newComment.createdAt.toISOString(),
	};
}
