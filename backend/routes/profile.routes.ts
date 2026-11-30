import { Elysia, t } from "elysia";
import { eq,sql  } from "drizzle-orm";
import db from "../../src/server/database/postgres-db";
import { profiles, user } from "../../src/server/database/schema";
import { auth } from "../../src/server/auth";
import { isValidUsername } from "../../src/lib/validation";
import { UPLOAD_PATH_REGEX } from "../../src/server/uploads";

const profileRoutes = new Elysia({ prefix: "/profiles" })
  .get(
    "/me",
async ({ body, request, status }) => {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session) {
    return status(401, { message: "Please login first." });
  }

  const username = body.username.trim();
  const bio = body.bio?.trim() ?? "";
  const imageUrl = body.imageUrl ?? null;
  if (imageUrl && !UPLOAD_PATH_REGEX.test(imageUrl)) {
  return status(400, { message: "Profile image path is invalid." });
}

  if (!isValidUsername(username)) {
    return status(400, {
      message:
        "Username must be 3–20 characters and use only letters, numbers, underscores, or periods.",
    });
  }

  if (bio.length > 160) {
    return status(400, { message: "Bio must be 160 characters or fewer." });
  }

  const [existingUsername] = await db
    .select({ userId: profiles.userId })
    .from(profiles)
    .where(sql`lower(${profiles.username}) = ${username.toLowerCase()}`)
    .limit(1);

  if (existingUsername && existingUsername.userId !== session.user.id) {
    return status(409, { message: "This username is already taken." });
  }

  const [savedProfile] = await db
    .insert(profiles)
    .values({
      userId: session.user.id,
      username,
      bio,
      imageUrl,
    })
    .onConflictDoUpdate({
      target: profiles.userId,
      set: { username, bio, imageUrl },
    })
    .returning();

  await db
    .update(user)
    .set({ name: username })
    .where(eq(user.id, session.user.id));

  return {
    username: savedProfile.username,
    bio: savedProfile.bio,
    imageUrl: savedProfile.imageUrl ?? "",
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