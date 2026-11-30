import { Elysia, t } from "elysia";
import {
	deleteMyProfile,
	getMyProfile,
	getProfileByUsername,
	patchMyProfile,
	saveMyProfile,
} from "../logic/profile.logic";

const profileEndpoints = new Elysia({ prefix: "/profiles" })
	.get("/me", ({ request }) => getMyProfile(request.headers), {
		detail: { tags: ["Profile"], summary: "Get my profile" },
	})
	.get("/:username", ({ params }) => getProfileByUsername(params.username), {
		detail: { tags: ["Profile"], summary: "Get a public profile" },
	})
	.post("/me", ({ request, body }) => saveMyProfile(request.headers, body), {
		body: t.Object({
			username: t.String({ minLength: 1 }),
			bio: t.Optional(t.String()),
			imageUrl: t.Optional(t.Nullable(t.String())),
		}),
		detail: { tags: ["Profile"], summary: "Create or upsert my profile" },
	})
	.put("/me", ({ request, body }) => saveMyProfile(request.headers, body), {
		body: t.Object({
			username: t.String({ minLength: 1 }),
			bio: t.Optional(t.String()),
			imageUrl: t.Optional(t.Nullable(t.String())),
		}),
		detail: { tags: ["Profile"], summary: "Replace my profile" },
	})
	.patch("/me", ({ request, body }) => patchMyProfile(request.headers, body), {
		body: t.Object({
			username: t.Optional(t.String({ minLength: 1 })),
			bio: t.Optional(t.String()),
			imageUrl: t.Optional(t.Nullable(t.String())),
		}),
		detail: { tags: ["Profile"], summary: "Partially update my profile" },
	})
	.delete("/me", ({ request }) => deleteMyProfile(request.headers), {
		detail: { tags: ["Profile"], summary: "Reset my profile" },
	});

export default profileEndpoints;
