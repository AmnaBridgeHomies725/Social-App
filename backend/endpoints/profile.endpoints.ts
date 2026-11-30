import { Elysia, t } from "elysia";
import {
	getMyProfile,
	getProfileByUsername,
	saveMyProfile,
} from "../logic/profile.logic";

const profileEndpoints = new Elysia({ prefix: "/profiles" })
	.get("/me", ({ request }) => getMyProfile(request.headers))
	.get("/:username", ({ params }) => getProfileByUsername(params.username))
	.put("/me", ({ request, body }) => saveMyProfile(request.headers, body), {
		body: t.Object({
			username: t.String({ minLength: 1 }),
			bio: t.Optional(t.String()),
			imageUrl: t.Optional(t.String()),
		}),
	});

export default profileEndpoints;
