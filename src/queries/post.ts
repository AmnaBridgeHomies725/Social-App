import {
	type InfiniteData,
	infiniteQueryOptions,
	queryOptions,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import type { PostComment } from "../types/comment";
import type { Post, PostDetail } from "../types/post";

export type FeedPage = {
	posts: Post[];
	hasMore: boolean;
	nextCursor: string | null;
};

export const postKeys = {
	all: ["posts"] as const,
	feed: () => [...postKeys.all, "feed"] as const,
	saved: () => [...postKeys.all, "saved"] as const,
	detail: (id: string) => [...postKeys.all, "detail", id] as const,
};

export const feedQueryOptions = () =>
	infiniteQueryOptions({
		queryKey: postKeys.feed(),
		queryFn: ({ pageParam }) => {
			const params = new URLSearchParams();
			if (pageParam) params.set("cursor", pageParam);
			return apiFetch<FeedPage>(`/posts?${params.toString()}`);
		},
		initialPageParam: undefined as string | undefined,
		staleTime: 30_000,
		getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
	});

export const savedPostsQueryOptions = () =>
	queryOptions({
		queryKey: postKeys.saved(),
		queryFn: () => apiFetch<Post[]>("/posts/saved"),
		staleTime: 30_000,
	});

export const postDetailQueryOptions = (postId: string) =>
	queryOptions({
		queryKey: postKeys.detail(postId),
		queryFn: () => apiFetch<PostDetail | null>(`/posts/${postId}`),
	});

export function useCreatePostMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (data: { text: string; imageUrl: string }) =>
			apiFetch<PostDetail>("/posts", {
				method: "POST",
				body: JSON.stringify(data),
			}),
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: postKeys.feed() }),
	});
}

export function useUploadImageMutation() {
	return useMutation({
		mutationFn: (file: File) => {
			const formData = new FormData();
			formData.append("image", file);
			return apiFetch<{ imageUrl: string }>("/uploads", {
				method: "POST",
				body: formData,
			});
		},
	});
}

export function useDeleteUploadedImageMutation() {
	return useMutation({
		mutationFn: (imageUrl: string) =>
			apiFetch<{ success: true }>("/uploads", {
				method: "DELETE",
				body: JSON.stringify({ imageUrl }),
			}),
	});
}

export function useToggleLikeMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (postId: string) =>
			apiFetch<{ postId: string; likes: number; isLiked: boolean }>(
				`/posts/${postId}/like`,
				{ method: "POST" },
			),
		onSuccess: (data) => {
			queryClient.setQueriesData<InfiniteData<FeedPage>>(
				{ queryKey: postKeys.feed() },
				(oldData) =>
					oldData && {
						...oldData,
						pages: oldData.pages.map((page) => ({
							...page,
							posts: page.posts.map((post) =>
								post.id === data.postId
									? { ...post, likes: data.likes, isLiked: data.isLiked }
									: post,
							),
						})),
					},
			);
			queryClient.setQueryData<PostDetail | null>(
				postKeys.detail(data.postId),
				(oldPost) =>
					oldPost
						? { ...oldPost, likes: data.likes, isLiked: data.isLiked }
						: oldPost,
			);
		},
	});
}

export function useToggleSavePostMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (postId: string) =>
			apiFetch<{ postId: string; isSaved: boolean }>(`/posts/${postId}/save`, {
				method: "POST",
			}),
		onSuccess: (data) => {
			queryClient.setQueriesData<InfiniteData<FeedPage>>(
				{ queryKey: postKeys.feed() },
				(oldData) =>
					oldData && {
						...oldData,
						pages: oldData.pages.map((page) => ({
							...page,
							posts: page.posts.map((post) =>
								post.id === data.postId
									? { ...post, isSaved: data.isSaved }
									: post,
							),
						})),
					},
			);
			queryClient.setQueryData<PostDetail | null>(
				postKeys.detail(data.postId),
				(oldPost) =>
					oldPost ? { ...oldPost, isSaved: data.isSaved } : oldPost,
			);
			void queryClient.invalidateQueries({ queryKey: postKeys.saved() });
			void queryClient.invalidateQueries({ queryKey: ["saved", "count"] });
		},
	});
}

export function useCreateCommentMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (data: {
			postId: string;
			comment: string;
			parentCommentId?: string;
		}) =>
			apiFetch<PostComment>(`/comments/post/${data.postId}`, {
				method: "POST",
				body: JSON.stringify({
					comment: data.comment,
					parentCommentId: data.parentCommentId,
				}),
			}),
		onSuccess: async (newComment, variables) => {
			queryClient.setQueryData<PostDetail | null>(
				postKeys.detail(variables.postId),
				(oldPost) =>
					oldPost
						? { ...oldPost, comments: [...oldPost.comments, newComment] }
						: oldPost,
			);
			await queryClient.invalidateQueries({ queryKey: postKeys.feed() });
		},
	});
}

export async function getSavedCount() {
	return apiFetch<number>("/posts/saved/count");
}

export async function deleteUploadedImage(imageUrl: string) {
	return apiFetch<{ success: true }>("/uploads", {
		method: "DELETE",
		body: JSON.stringify({ imageUrl }),
	});
}
