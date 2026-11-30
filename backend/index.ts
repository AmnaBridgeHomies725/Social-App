
import { Elysia } from "elysia";
import { openapi } from "@elysiajs/openapi";

import postRoutes from "./routes/post.routes";
import commentRoutes from "./routes/comment.routes";
import likeRoutes from "./routes/like.routes";
import profileRoutes from "./routes/profile.routes";
import authRoutes from "./routes/auth.routes";

const app = new Elysia()
  .use(openapi())
  .use(authRoutes)
  .use(postRoutes)
  .use(commentRoutes)
  .use(likeRoutes)
  .use(profileRoutes)
  .get("/", () => ({
    message: "Social App Elysia Backend is running!",
  }))
  .listen(3001);

console.log(
  `Elysia server is running at ${app.server?.hostname}:${app.server?.port}`
);
