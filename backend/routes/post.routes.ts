
import { Elysia, t } from "elysia";
import { desc, eq } from "drizzle-orm";
import db from "../../src/server/database/postgres-db";
import { posts } from "../../src/server/database/schema";
import { auth } from "../../src/server/auth";

const postSchema = t.Object({
  id: t.Number(),
  userId: t.Nullable(t.String()),
  text: t.String(),
  imageUrl: t.Nullable(t.String()),
  createdAt: t.Date(),
});

const postRoutes = new Elysia({ prefix: "/posts" })

  .get(
    "/",
    async ({ query }) => {
      const allPosts = await db
        .select()
        .from(posts)
        .orderBy(desc(posts.createdAt))
        .limit(query.limit ?? 10);

      return allPosts;
    },
    {
      query: t.Object({
        limit: t.Optional(
          t.Numeric({ minimum: 1, maximum: 100 })
        ),
      }),
      response: t.Array(postSchema),
      detail: {
        summary: "Get all posts",
        tags: ["Posts"],
      },
    }
  )

  .get(
    "/:id",
    async ({ params, status }) => {
      const postId = Number(params.id);

      if (!Number.isInteger(postId) || postId <= 0) {
        return status(400, { message: "Invalid post ID." });
      }

      const [post] = await db
        .select()
        .from(posts)
        .where(eq(posts.id, postId));

      if (!post) {
        return status(404, { message: "Post not found." });
      }

      return post;
    },
    {
      detail: {
        summary: "Get post by ID",
        tags: ["Posts"],
      },
    }
  )

  .post(
    "/",
    async ({ body, request, status }) => {
      const session = await auth.api.getSession({
        headers: request.headers,
      });

      if (!session) {
        return status(401, { message: "Please login first." });
      }

      const [newPost] = await db
        .insert(posts)
        .values({
          userId: session.user.id,
          text: body.text,
          imageUrl: body.imageUrl ?? null,
        })
        .returning();

      return status(201, newPost);
    },
    {
      body: t.Object({
        text: t.String({ minLength: 1 }),
        imageUrl: t.Optional(t.Nullable(t.String())),
      }),
      detail: {
        summary: "Create a post",
        tags: ["Posts"],
      },
    }
  )

  .patch(
    "/:id",
    async ({ params, body, request, status }) => {
      const session = await auth.api.getSession({
        headers: request.headers,
      });

      if (!session) {
        return status(401, { message: "Please login first." });
      }

      const postId = Number(params.id);

      if (!Number.isInteger(postId) || postId <= 0) {
        return status(400, { message: "Invalid post ID." });
      }

      if (body.text === undefined && body.imageUrl === undefined) {
        return status(400, { message: "Provide a field to update." });
      }

      const [existingPost] = await db
        .select()
        .from(posts)
        .where(eq(posts.id, postId));

      if (!existingPost) {
        return status(404, { message: "Post not found." });
      }

      if (existingPost.userId !== session.user.id) {
        return status(403, { message: "Not allowed to update this post." });
      }

      const updateValues: {
        text?: string;
        imageUrl?: string | null;
      } = {};

      if (body.text !== undefined) updateValues.text = body.text;
      if (body.imageUrl !== undefined) updateValues.imageUrl = body.imageUrl;

      const [updatedPost] = await db
        .update(posts)
        .set(updateValues)
        .where(eq(posts.id, postId))
        .returning();

      return updatedPost;
    },
    {
      body: t.Object({
        text: t.Optional(t.String({ minLength: 1 })),
        imageUrl: t.Optional(t.Nullable(t.String())),
      }),
      detail: {
        summary: "Update a post",
        tags: ["Posts"],
      },
    }
  )

  .delete(
    "/:id",
    async ({ params, request, status }) => {
      const session = await auth.api.getSession({
        headers: request.headers,
      });

      if (!session) {
        return status(401, { message: "Please login first." });
      }

      const postId = Number(params.id);

      if (!Number.isInteger(postId) || postId <= 0) {
        return status(400, { message: "Invalid post ID." });
      }

      const [existingPost] = await db
        .select()
        .from(posts)
        .where(eq(posts.id, postId));

      if (!existingPost) {
        return status(404, { message: "Post not found." });
      }

      if (existingPost.userId !== session.user.id) {
        return status(403, { message: "Not allowed to delete this post." });
      }

      await db.delete(posts).where(eq(posts.id, postId));

      return { message: "Post deleted successfully!" };
    },
    {
      detail: {
        summary: "Delete a post",
        tags: ["Posts"],
      },
    }
  );

export default postRoutes;
