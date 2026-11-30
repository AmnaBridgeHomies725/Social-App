import { Elysia } from "elysia";
import { auth } from "../../src/server/auth";

const authRoutes = new Elysia()
  .mount(auth.handler)
  .get("/session", async ({ request }) => {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session) {
      return null;
    }

    return {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
    };
  });

export default authRoutes;