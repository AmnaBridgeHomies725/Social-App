import { Elysia, t } from "elysia";
import { eq } from "drizzle-orm";
import db from "../../src/server/database/postgres-db";
import { profiles, user } from "../../src/server/database/schema";
import { auth } from "../../src/server/auth";

const profileRoutes = new Elysia({ prefix: "/profiles" })
  .get(
    "/me",
    async ({ request, status }) => {
      const session = await auth.api.getSession({
        headers: request.headers,
      });

      if (!session) {
        return status(401, { message: "Please login first." });
      }

      const [profile] = await db
        .select({
          name: user.name,
          username: profiles.username,
          bio: profiles.bio,
          imageUrl: profiles.imageUrl,
        })
        .from(user)
        .leftJoin(profiles, eq(user.id, profiles.userId))
        .where(eq(user.id, session.user.id));

      if (!profile) {
        return status(404, { message: "User not found." });
      }

      return {
        username:
          profile.username ?? profile.name.toLowerCase().replace(/\s+/g, "_"),
        bio: profile.bio ?? "",
        imageUrl: profile.imageUrl ?? "",
      };
    },
    {
      detail: {
        summary: "Get my profile",
        tags: ["Profiles"],
      },
    },
  )
  .get(
    "/:username",
    async ({ params, status }) => {
      const [profile] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.username, params.username));

      if (!profile) {
        return status(404, { message: "Profile not found." });
      }

      return profile;
    },
    {
      detail: {
        summary: "Get profile by username",
        tags: ["Profiles"],
      },
    },
  )
  .put(
    "/me",
    async ({ body, request, status }) => {
      const session = await auth.api.getSession({
        headers: request.headers,
      });

      if (!session) {
        return status(401, { message: "Please login first." });
      }

      const [profile] = await db
        .insert(profiles)
        .values({
          userId: session.user.id,
          username: body.username,
          bio: body.bio ?? "",
          imageUrl: body.imageUrl ?? null,
        })
        .onConflictDoUpdate({
          target: profiles.userId,
          set: {
            username: body.username,
            bio: body.bio ?? "",
            imageUrl: body.imageUrl ?? null,
          },
        })
        .returning();

      return profile;
    },
    {
      body: t.Object({
        username: t.String({ minLength: 1 }),
        bio: t.Optional(t.String()),
        imageUrl: t.Optional(t.Nullable(t.String())),
      }),
      detail: {
        summary: "Create or update my profile",
        tags: ["Profiles"],
      },
    },
  );

export default profileRoutes;