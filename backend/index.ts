import { Elysia } from "elysia";
import { openapi } from "@elysiajs/openapi";
import postRoutes from "./routes/post.routes";
import { authRoutes } from "./routes/auth.routes";

const app = new Elysia()
  .use(openapi())
  .get("/", () => {
    return {
      message: "Social App Elysia Backend is running!",
    };
  })
  .use(authRoutes)
  .use(postRoutes)
  .listen(3001);

console.log(
  `Elysia server is running at ${app.server?.hostname}:${app.server?.port}`,
);
