import { and, eq, ilike } from "drizzle-orm";
import db from "../database/connection";
import { profiles, uploads, user } from "../schemas/schema";
import { UPLOAD_PATH_REGEX } from "../utils/uploads";
import { isValidUsername } from "../utils/validation";
import { ApiError } from "./api-error";
import { requireSession } from "./auth";
import { removeOwnedUpload } from "./upload.logic";

export async function getMyProfile(headers: Headers) {
	const session = await requireSession(headers);
	const [profile] = await db
		.select({
			name: user.name,
			username: profiles.username,
			bio: profiles.bio,
			imageUrl: profiles.imageUrl,
		})
		.from(user)
		.leftJoin(profiles, eq(user.id, profiles.userId))
		.where(eq(user.id, session.user.id));

	if (!profile) throw new ApiError(404, "User not found.");
	return {
		username:
			profile.username ?? profile.name.toLowerCase().replace(/\s+/g, "_"),
		bio: profile.bio ?? "",
		imageUrl: profile.imageUrl ?? "",
	};
}

export async function getProfileByUsername(username: string) {
	const [profile] = await db
		.select()
		.from(profiles)
		.where(eq(profiles.username, username));
	if (!profile) throw new ApiError(404, "Profile not found.");
	return profile;
}

export async function saveMyProfile(
	headers: Headers,
	input: { username: string; bio?: string; imageUrl?: string | null },
) {
	const session = await requireSession(headers);
	const username = input.username.trim().toLowerCase();
	const bio = input.bio?.trim() ?? "";
	const imageUrl = input.imageUrl || null;

	if (!isValidUsername(username)) {
		throw new ApiError(
			400,
			"Username must be 3-20 characters and use letters, numbers, underscores, or periods.",
		);
	}
	if (bio.length > 160) {
		throw new ApiError(400, "Bio must be 160 characters or fewer.");
	}
	if (imageUrl && !UPLOAD_PATH_REGEX.test(imageUrl)) {
		throw new ApiError(400, "Profile image path is invalid.");
	}

	const [oldProfile] = await db
		.select({ imageUrl: profiles.imageUrl })
		.from(profiles)
		.where(eq(profiles.userId, session.user.id))
		.limit(1);

	if (imageUrl && imageUrl !== oldProfile?.imageUrl) {
		const [ownedImage] = await db
			.select({ id: uploads.id })
			.from(uploads)
			.where(
				and(
					eq(uploads.filePath, imageUrl),
					eq(uploads.userId, session.user.id),
				),
			)
			.limit(1);
		if (!ownedImage) throw new ApiError(400, "Profile image path is invalid.");
	}

	const [existingUsername] = await db
		.select({ userId: profiles.userId })
		.from(profiles)
		.where(ilike(profiles.username, username.replaceAll("_", "\\_")))
		.limit(1);
	if (existingUsername && existingUsername.userId !== session.user.id) {
		throw new ApiError(409, "This username is already taken.");
	}

	let savedProfile: typeof profiles.$inferSelect | undefined;
	try {
		[savedProfile] = await db
			.insert(profiles)
			.values({ userId: session.user.id, username, bio, imageUrl })
			.onConflictDoUpdate({
				target: profiles.userId,
				set: { username, bio, imageUrl },
			})
			.returning();

		await db
			.update(user)
			.set({ name: username })
			.where(eq(user.id, session.user.id));
	} catch (error) {
		if (imageUrl && imageUrl !== oldProfile?.imageUrl) {
			await removeOwnedUpload(imageUrl, session.user.id).catch(() => false);
		}
		throw error;
	}

	if (!savedProfile) throw new Error("Profile could not be saved.");
	if (oldProfile?.imageUrl && oldProfile.imageUrl !== imageUrl) {
		await removeOwnedUpload(oldProfile.imageUrl, session.user.id).catch(
			() => false,
		);
	}

	return {
		username: savedProfile.username,
		bio: savedProfile.bio,
		imageUrl: savedProfile.imageUrl ?? "",
	};
}

export async function patchMyProfile(
	headers: Headers,
	input: { username?: string; bio?: string; imageUrl?: string | null },
) {
	if (
		input.username === undefined &&
		input.bio === undefined &&
		input.imageUrl === undefined
	) {
		throw new ApiError(400, "Provide username, bio, or imageUrl to update.");
	}

	const currentProfile = await getMyProfile(headers);
	return saveMyProfile(headers, {
		username: input.username ?? currentProfile.username,
		bio: input.bio ?? currentProfile.bio,
		imageUrl:
			input.imageUrl === undefined
				? currentProfile.imageUrl
				: (input.imageUrl ?? ""),
	});
}

export async function deleteMyProfile(headers: Headers) {
	const session = await requireSession(headers);
	const [profile] = await db
		.select({ imageUrl: profiles.imageUrl })
		.from(profiles)
		.where(eq(profiles.userId, session.user.id))
		.limit(1);
	await db.delete(profiles).where(eq(profiles.userId, session.user.id));
	if (profile?.imageUrl) {
		await removeOwnedUpload(profile.imageUrl, session.user.id).catch(
			() => false,
		);
	}
	return {
		username: session.user.name.toLowerCase().replace(/\s+/g, "_"),
		bio: "",
		imageUrl: "",
	};
}
