import { Elysia, t } from "elysia";
import {
	deleteUpload,
	getUploadedImage,
	saveUpload,
} from "../logic/upload.logic";

const uploadEndpoints = new Elysia({ prefix: "/uploads" })
	.get("/:file", ({ params }) => getUploadedImage(params.file))
	.post("/", async ({ request }) =>
		saveUpload(request.headers, await request.formData()),
	)
	.delete(
		"/",
		({ request, body }) => deleteUpload(request.headers, body.imageUrl),
		{
			body: t.Object({ imageUrl: t.String() }),
		},
	);

export default uploadEndpoints;
