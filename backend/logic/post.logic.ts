import {
	and,
	asc,
	count,
	desc,
	eq,
	inArray,
	lt,
	or,
	type SQL,
} from "drizzle-orm";
import db from "../database/connection";
import {
	comments,
	likes,
	posts,
	profiles,
	savedPosts,
	uploads,
	user,
} from "../schemas/schema";
import { UPLOAD_PATH_REGEX } from "../utils/uploads";
import { ApiError } from "./api-error";
import { auth, requireSession } from "./auth";
import { removeOwnedUpload } from "./upload.logic";

type PostRow = {
	id: number;
	userId: string | null;
	profileUsername: string | null;
	accountName: string | null;
	userImageUrl: string | null;
	text: string;
	imageUrl: string | null;
	createdAt: Date;
};

type PostStats = {
	likes: number;
	commentCount: number;
	isLiked: boolean;
	isSaved: boolean;
};

function parsePostId(value: string | number) {
	const id = Number(value);
	if (!Number.isInteger(id) || id <= 0) {
		throw new ApiError(400, "Invalid post ID.");
	}
	return id;
}

function encodeCursor(createdAt: Date, id: number) {
	return Buffer.from(
		JSON.stringify({ createdAt: createdAt.toISOString(), id: String(id) }),
	).toString("base64url");
}

function decodeCursor(cursor: string) {
	try {
		const value = JSON.parse(Buffer.from(cursor, "base64url").toString());
		const createdAt = new Date(value.createdAt);
		const id = Number(value.id);
		if (
			!Number.isFinite(createdAt.getTime()) ||
			!Number.isInteger(id) ||
			id <= 0
		) {
			return null;
		}
		return { createdAt, id };
	} catch {
		return null;
	}
}

async function getPostStats(postIds: number[], userId?: string) {
	const stats = new Map<number, PostStats>();
	for (const postId of postIds) {
		stats.set(postId, {
			likes: 0,
			commentCount: 0,
			isLiked: false,
			isSaved: false,
		});
	}
	if (postIds.length === 0) return stats;

	const likeCounts = await db
		.select({ postId: likes.postId, total: count() })
		.from(likes)
		.where(inArray(likes.postId, postIds))
		.groupBy(likes.postId);
	for (const row of likeCounts) {
		const postStats = stats.get(row.postId);
		if (postStats) postStats.likes = row.total;
	}

	const commentCounts = await db
		.select({ postId: comments.postId, total: count() })
		.from(comments)
		.where(inArray(comments.postId, postIds))
		.groupBy(comments.postId);
	for (const row of commentCounts) {
		const postStats = stats.get(row.postId);
		if (postStats) postStats.commentCount = row.total;
	}

	if (userId) {
		const userLikes = await db
			.select({ postId: likes.postId })
			.from(likes)
			.where(and(inArray(likes.postId, postIds), eq(likes.userId, userId)));
		for (const row of userLikes) {
			const postStats = stats.get(row.postId);
			if (postStats) postStats.isLiked = true;
		}

		const userSaves = await db
			.select({ postId: savedPosts.postId })
			.from(savedPosts)
			.where(
				and(inArray(savedPosts.postId, postIds), eq(savedPosts.userId, userId)),
			);
		for (const row of userSaves) {
			const postStats = stats.get(row.postId);
			if (postStats) postStats.isSaved = true;
		}
	}

	return stats;
}

function toPost(row: PostRow, stats: PostStats) {
	return {
		id: String(row.id),
		userName: row.profileUsername ?? row.accountName ?? "Unknown",
		userImageUrl: row.userImageUrl,
		userId: row.userId ?? undefined,
		text: row.text,
		imageUrl: row.imageUrl ?? undefined,
		timestamp: row.createdAt.toISOString(),
		likes: stats.likes,
		commentCount: stats.commentCount,
		isLiked: stats.isLiked,
		isSaved: stats.isSaved,
	};
}

function postSelection() {
	return {
		id: posts.id,
		userId: posts.userId,
		profileUsername: profiles.username,
		accountName: user.name,
		userImageUrl: profiles.imageUrl,
		text: posts.text,
		imageUrl: posts.imageUrl,
		createdAt: posts.createdAt,
	};
}

export async function getFeed(
	headers: Headers,
	query: { pageSize?: number; cursor?: string },
) {
	const session = await auth.api.getSession({ headers });
	const pageSize = Math.min(Math.max(Number(query.pageSize ?? 10), 1), 50);
	const conditions: SQL[] = [];

	if (query.cursor) {
		const cursor = decodeCursor(query.cursor);
		if (!cursor) throw new ApiError(400, "Invalid page cursor.");
		const cursorFilter = or(
			lt(posts.createdAt, cursor.createdAt),
			and(eq(posts.createdAt, cursor.createdAt), lt(posts.id, cursor.id)),
		);
		if (cursorFilter) conditions.push(cursorFilter);
	}

	const fetchedPosts = await db
		.select(postSelection())
		.from(posts)
		.leftJoin(user, eq(posts.userId, user.id))
		.leftJoin(profiles, eq(posts.userId, profiles.userId))
		.where(and(...conditions))
		.orderBy(desc(posts.createdAt), desc(posts.id))
		.limit(pageSize + 1);

	const hasMore = fetchedPosts.length > pageSize;
	const page = hasMore ? fetchedPosts.slice(0, pageSize) : fetchedPosts;
	const pageStats = await getPostStats(
		page.map((post) => post.id),
		session?.user.id,
	);
	const lastPost = page[page.length - 1];

	return {
		posts: page.map((post) =>
			toPost(post, pageStats.get(post.id) as PostStats),
		),
		hasMore,
		nextCursor:
			hasMore && lastPost
				? encodeCursor(lastPost.createdAt, lastPost.id)
				: null,
	};
}

export async function getSavedCount(headers: Headers) {
	const session = await auth.api.getSession({ headers });
	if (!session) return 0;
	const [row] = await db
		.select({ total: count() })
		.from(savedPosts)
		.where(eq(savedPosts.userId, session.user.id));
	return row?.total ?? 0;
}

export async function getSavedPosts(headers: Headers) {
	const session = await requireSession(headers);
	const rows = await db
		.select(postSelection())
		.from(savedPosts)
		.innerJoin(posts, eq(savedPosts.postId, posts.id))
		.leftJoin(user, eq(posts.userId, user.id))
		.leftJoin(profiles, eq(posts.userId, profiles.userId))
		.where(eq(savedPosts.userId, session.user.id))
		.orderBy(desc(savedPosts.id));
	const stats = await getPostStats(
		rows.map((post) => post.id),
		session.user.id,
	);

	return rows.map((post) => ({
		...toPost(post, stats.get(post.id) as PostStats),
		isSaved: true,
	}));
}

export async function getPostById(postIdValue: string, headers: Headers) {
	const postId = parsePostId(postIdValue);
	const session = await auth.api.getSession({ headers });
	const [post] = await db
		.select(postSelection())
		.from(posts)
		.leftJoin(user, eq(posts.userId, user.id))
		.leftJoin(profiles, eq(posts.userId, profiles.userId))
		.where(eq(posts.id, postId))
		.limit(1);

	if (!post) return null;
	const stats = await getPostStats([postId], session?.user.id);
	const commentRows = await db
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

	return {
		...toPost(post, stats.get(postId) as PostStats),
		comments: commentRows.map((comment) => ({
			id: String(comment.id),
			post_id: String(comment.post_id),
			parent_comment_id: comment.parent_comment_id
				? String(comment.parent_comment_id)
				: null,
			user_id: comment.user_id ?? "",
			user_name: comment.profileUsername ?? comment.accountName ?? "Unknown",
			user_image_url: comment.user_image_url,
			comment: comment.comment,
			created_at: comment.created_at.toISOString(),
		})),
	};
}

export async function createPost(
	headers: Headers,
	input: { text: string; imageUrl?: string },
) {
	const session = await requireSession(headers);
	const text = input.text.trim();
	const imageUrl = input.imageUrl?.trim() ?? "";
	if (!text) throw new ApiError(400, "Post text cannot be empty.");
	if (text.length > 500) {
		throw new ApiError(400, "Post cannot exceed 500 characters.");
	}
	if (
		imageUrl &&
		!/^https?:\/\/\S+$/i.test(imageUrl) &&
		!UPLOAD_PATH_REGEX.test(imageUrl)
	) {
		throw new ApiError(400, "Please enter a valid image URL.");
	}
	await validatePostImage(session.user.id, imageUrl);

	const [profile] = await db
		.select({ username: profiles.username, imageUrl: profiles.imageUrl })
		.from(profiles)
		.where(eq(profiles.userId, session.user.id))
		.limit(1);
	const [newPost] = await db
		.insert(posts)
		.values({ userId: session.user.id, text, imageUrl: imageUrl || null })
		.returning();

	return {
		id: String(newPost.id),
		userName: profile?.username ?? session.user.name,
		userImageUrl: profile?.imageUrl ?? null,
		userId: newPost.userId ?? undefined,
		text: newPost.text,
		imageUrl: newPost.imageUrl ?? undefined,
		timestamp: newPost.createdAt.toISOString(),
		likes: 0,
		commentCount: 0,
		isLiked: false,
		isSaved: false,
		comments: [],
	};
}

async function validatePostImage(userId: string, imageUrl: string | null) {
	if (!imageUrl || !UPLOAD_PATH_REGEX.test(imageUrl)) return;
	const [upload] = await db
		.select({ id: uploads.id })
		.from(uploads)
		.where(and(eq(uploads.filePath, imageUrl), eq(uploads.userId, userId)))
		.limit(1);
	if (!upload) throw new ApiError(400, "You cannot use that uploaded image.");
}

async function getPostForOwner(headers: Headers, postIdValue: string) {
	const session = await requireSession(headers);
	const postId = parsePostId(postIdValue);
	const [post] = await db
		.select({ id: posts.id, userId: posts.userId, imageUrl: posts.imageUrl })
		.from(posts)
		.where(eq(posts.id, postId))
		.limit(1);
	if (!post) throw new ApiError(404, "Post not found.");
	if (post.userId !== session.user.id) {
		throw new ApiError(403, "You can only change your own posts.");
	}
	return { session, post, postId };
}

async function savePostChanges(
	headers: Headers,
	postIdValue: string,
	input: { text?: string; imageUrl?: string | null },
	partial: boolean,
) {
	const { session, post, postId } = await getPostForOwner(headers, postIdValue);
	if (partial && input.text === undefined && input.imageUrl === undefined) {
		throw new ApiError(400, "Provide text or imageUrl to update.");
	}

	const text =
		partial && input.text === undefined ? undefined : input.text?.trim();
	const nextText = text ?? (partial ? undefined : "");
	if (nextText !== undefined && !nextText) {
		throw new ApiError(400, "Post text cannot be empty.");
	}
	if (nextText && nextText.length > 500) {
		throw new ApiError(400, "Post cannot exceed 500 characters.");
	}

	const imageWasProvided = !partial || input.imageUrl !== undefined;
	const nextImageUrl = imageWasProvided
		? input.imageUrl?.trim() || null
		: post.imageUrl;
	if (
		nextImageUrl &&
		!/^https?:\/\/\S+$/i.test(nextImageUrl) &&
		!UPLOAD_PATH_REGEX.test(nextImageUrl)
	) {
		throw new ApiError(400, "Please enter a valid image URL.");
	}
	if (nextImageUrl && nextImageUrl !== post.imageUrl) {
		await validatePostImage(session.user.id, nextImageUrl);
	}

	await db
		.update(posts)
		.set({
			...(nextText !== undefined ? { text: nextText } : {}),
			...(imageWasProvided ? { imageUrl: nextImageUrl } : {}),
		})
		.where(eq(posts.id, postId));

	if (post.imageUrl && post.imageUrl !== nextImageUrl) {
		await removeOwnedUpload(post.imageUrl, session.user.id).catch(() => false);
	}

	const updatedPost = await getPostById(String(postId), headers);
	if (!updatedPost) throw new ApiError(404, "Post not found.");
	return updatedPost;
}

export function replacePost(
	headers: Headers,
	postIdValue: string,
	input: { text: string; imageUrl?: string | null },
) {
	return savePostChanges(headers, postIdValue, input, false);
}

export function patchPost(
	headers: Headers,
	postIdValue: string,
	input: { text?: string; imageUrl?: string | null },
) {
	return savePostChanges(headers, postIdValue, input, true);
}

export async function deletePost(headers: Headers, postIdValue: string) {
	const { session, post, postId } = await getPostForOwner(headers, postIdValue);
	await db.delete(posts).where(eq(posts.id, postId));
	if (post.imageUrl && UPLOAD_PATH_REGEX.test(post.imageUrl)) {
		await removeOwnedUpload(post.imageUrl, session.user.id).catch(() => false);
	}
	return { postId: String(postId), success: true as const };
}
