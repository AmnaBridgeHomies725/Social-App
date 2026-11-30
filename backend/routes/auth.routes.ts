
import { Elysia } from "elysia";
import { auth } from "../../src/server/auth";

const authRoutes = new Elysia()
  .mount(auth.handler);

export default authRoutes;
