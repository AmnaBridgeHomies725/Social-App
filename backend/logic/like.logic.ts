import { and, count, eq } from "drizzle-orm";
import db from "../database/connection";
import { likes, posts, savedPosts } from "../schemas/schema";
import { ApiError } from "./api-error";
import { auth, requireSession } from "./auth";

function parsePostId(value: string) {
	const id = Number(value);
	if (!Number.isInteger(id) || id <= 0) {
		throw new ApiError(400, "Invalid post ID.");
	}
	return id;
}

async function ensurePostExists(postId: number) {
	const [post] = await db
		.select({ id: posts.id })
		.from(posts)
		.where(eq(posts.id, postId))
		.limit(1);
	if (!post) throw new ApiError(404, "Post not found.");
	return post;
}

async function getLikeSummary(postId: number, userId?: string) {
	const [countRow] = await db
		.select({ count: count() })
		.from(likes)
		.where(eq(likes.postId, postId));
	let isLiked = false;
	if (userId) {
		const [existingLike] = await db
			.select({ id: likes.id })
			.from(likes)
			.where(and(eq(likes.postId, postId), eq(likes.userId, userId)))
			.limit(1);
		isLiked = Boolean(existingLike);
	}
	return { postId: String(postId), likes: countRow?.count ?? 0, isLiked };
}

export async function getLikeState(headers: Headers, postIdValue: string) {
	const postId = parsePostId(postIdValue);
	await ensurePostExists(postId);
	const session = await auth.api.getSession({ headers });
	return getLikeSummary(postId, session?.user.id);
}

export async function toggleLike(headers: Headers, postIdValue: string) {
	const session = await requireSession(headers);
	const postId = parsePostId(postIdValue);
	await ensurePostExists(postId);

	const [existingLike] = await db
		.select({ id: likes.id })
		.from(likes)
		.where(and(eq(likes.postId, postId), eq(likes.userId, session.user.id)))
		.limit(1);

	if (existingLike) {
		await db.delete(likes).where(eq(likes.id, existingLike.id));
	} else {
		await db.insert(likes).values({ postId, userId: session.user.id });
	}

	return getLikeSummary(postId, session.user.id);
}

export async function setLike(
	headers: Headers,
	postIdValue: string,
	liked: boolean,
) {
	const session = await requireSession(headers);
	const postId = parsePostId(postIdValue);
	await ensurePostExists(postId);

	if (liked) {
		await db
			.insert(likes)
			.values({ postId, userId: session.user.id })
			.onConflictDoNothing();
	} else {
		await db
			.delete(likes)
			.where(and(eq(likes.postId, postId), eq(likes.userId, session.user.id)));
	}

	return getLikeSummary(postId, session.user.id);
}

export async function toggleSavedPost(headers: Headers, postIdValue: string) {
	const session = await requireSession(headers);
	const postId = parsePostId(postIdValue);
	await ensurePostExists(postId);

	const [existingSave] = await db
		.select({ id: savedPosts.id })
		.from(savedPosts)
		.where(
			and(
				eq(savedPosts.postId, postId),
				eq(savedPosts.userId, session.user.id),
			),
		)
		.limit(1);

	const isSaved = !existingSave;
	if (existingSave) {
		await db.delete(savedPosts).where(eq(savedPosts.id, existingSave.id));
	} else {
		await db.insert(savedPosts).values({
			postId,
			userId: session.user.id,
		});
	}

	return { postId: String(postId), isSaved };
}
