import { Elysia } from "elysia";
import { auth, getSession } from "../logic/auth";

const authEndpoints = new Elysia()
	.mount(auth.handler)
	.get("/session", async ({ request }) =>
		Response.json(await getSession(request.headers)),
	);

export default authEndpoints;
