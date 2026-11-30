import {
	queryOptions,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import { apiFetch } from "../lib/api";

export type MyProfile = {
	username: string;
	bio: string;
	imageUrl: string;
};

export const profileQueryKey = ["profile", "me"] as const;

export const myProfileQueryOptions = () =>
	queryOptions({
		queryKey: profileQueryKey,
		queryFn: () => apiFetch<MyProfile>("/profiles/me"),
	});

export function useSaveProfileMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (data: MyProfile) =>
			apiFetch<MyProfile>("/profiles/me", {
				method: "PUT",
				body: JSON.stringify(data),
			}),
		onSuccess: async (profile) => {
			queryClient.setQueryData(profileQueryKey, profile);
			await queryClient.invalidateQueries({ queryKey: ["posts"] });
		},
	});
}

export function useUploadProfileImageMutation() {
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
