import { randomUUID } from "node:crypto";
import { access, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { and, eq } from "drizzle-orm";
import db from "../database/connection";
import { posts, profiles, uploads } from "../schemas/schema";
import {
	detectImageType,
	getUploadDir,
	UPLOAD_PATH_REGEX,
} from "../utils/uploads";
import { ApiError } from "./api-error";
import { requireSession } from "./auth";

const fileExtensions: Record<string, string> = {
	"image/jpeg": ".jpg",
	"image/png": ".png",
	"image/webp": ".webp",
};

const contentTypes: Record<string, string> = {
	jpg: "image/jpeg",
	jpeg: "image/jpeg",
	png: "image/png",
	webp: "image/webp",
};

export async function getUploadedImage(filename: string) {
	if (!filename || filename.includes("..") || /[\\/]/.test(filename)) {
		throw new ApiError(404, "Image not found.");
	}

	const extension = path.extname(filename).slice(1).toLowerCase();
	const contentType = contentTypes[extension];
	if (!contentType) throw new ApiError(404, "Image not found.");

	const uploadDirs = [
		...new Set([
			getUploadDir(),
			path.join(process.cwd(), "uploads"),
			fileURLToPath(new URL("../../public/uploads", import.meta.url)),
		]),
	];
	for (const uploadDir of uploadDirs) {
		const filePath = path.join(uploadDir, filename);
		try {
			await access(filePath);
			const image = await readFile(filePath);
			return new Response(image, {
				headers: {
					"Content-Type": contentType,
					"Cache-Control": "public, max-age=31536000, immutable",
				},
			});
		} catch {}
	}
	throw new ApiError(404, "Image not found.");
}

export async function saveUpload(headers: Headers, form: FormData) {
	const session = await requireSession(headers);
	const file = form.get("image");
	if (!(file instanceof File)) {
		throw new ApiError(400, "Please select an image file.");
	}
	if (!fileExtensions[file.type]) {
		throw new ApiError(400, "Only JPG, PNG, and WEBP images are allowed.");
	}
	if (file.size > 5 * 1024 * 1024) {
		throw new ApiError(400, "Image must be smaller than 5 MB.");
	}

	const imageBytes = Buffer.from(await file.arrayBuffer());
	if (detectImageType(imageBytes) !== file.type) {
		throw new ApiError(400, "The image file is invalid.");
	}

	const filename = `${randomUUID()}${fileExtensions[file.type]}`;
	const filePath = `/uploads/${filename}`;
	const absolutePath = path.join(getUploadDir(), filename);
	await mkdir(getUploadDir(), { recursive: true });
	await writeFile(absolutePath, imageBytes);

	try {
		await db.insert(uploads).values({ userId: session.user.id, filePath });
	} catch (error) {
		await unlink(absolutePath).catch(() => undefined);
		throw error;
	}

	return { imageUrl: filePath };
}

export async function deleteUpload(headers: Headers, imageUrl: string) {
	const session = await requireSession(headers);
	const wasDeleted = await removeOwnedUpload(imageUrl, session.user.id);
	if (!wasDeleted) throw new ApiError(403, "You cannot delete this image.");
	return { success: true as const };
}

export async function removeOwnedUpload(imageUrl: string, userId: string) {
	if (!UPLOAD_PATH_REGEX.test(imageUrl)) return false;

	const [upload] = await db
		.select({ id: uploads.id })
		.from(uploads)
		.where(and(eq(uploads.filePath, imageUrl), eq(uploads.userId, userId)))
		.limit(1);
	if (!upload) return false;
	const [postReference] = await db
		.select({ id: posts.id })
		.from(posts)
		.where(eq(posts.imageUrl, imageUrl))
		.limit(1);
	const [profileReference] = await db
		.select({ userId: profiles.userId })
		.from(profiles)
		.where(eq(profiles.imageUrl, imageUrl))
		.limit(1);
	if (postReference || profileReference) return false;

	await unlink(path.join(getUploadDir(), path.basename(imageUrl))).catch(
		(error: NodeJS.ErrnoException) => {
			if (error.code !== "ENOENT") throw error;
		},
	);
	await db.delete(uploads).where(eq(uploads.id, upload.id));
	return true;
}
