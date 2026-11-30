import { Elysia, t } from "elysia";
import {
	deleteUpload,
	getUploadedImage,
	saveUpload,
} from "../logic/upload.logic";

const uploadEndpoints = new Elysia({ prefix: "/uploads" })
	.get("/:file", ({ params }) => getUploadedImage(params.file), {
		detail: { tags: ["Uploads"], summary: "Get an uploaded image" },
	})
	.post("/", async ({ request }) =>
		saveUpload(request.headers, await request.formData()),
		{
			detail: { tags: ["Uploads"], summary: "Upload an image" },
		},
	)
	.delete(
		"/",
		({ request, body }) => deleteUpload(request.headers, body.imageUrl),
		{
			body: t.Object({ imageUrl: t.String() }),
			detail: { tags: ["Uploads"], summary: "Delete an uploaded image" },
		},
	);

export default uploadEndpoints;
