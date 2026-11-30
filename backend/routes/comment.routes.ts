
import { Elysia, t } from "elysia";
import { eq } from "drizzle-orm";
import db from "../../src/server/database/postgres-db";
import { comments, posts } from "../../src/server/database/schema";
import { auth } from "../../src/server/auth";

const commentRoutes = new Elysia({ prefix: "/comments" })

  .get(
    "/post/:postId",
    async ({ params, status }) => {
      const postId = Number(params.postId);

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

      return db
        .select()
        .from(comments)
        .where(eq(comments.postId, postId));
    },
    {
      detail: {
        summary: "Get post comments",
        tags: ["Comments"],
      },
    }
  )

  .post(
    "/post/:postId",
    async ({ params, body, request, status }) => {
      const session = await auth.api.getSession({
        headers: request.headers,
      });

      if (!session) {
        return status(401, { message: "Please login first." });
      }

      const postId = Number(params.postId);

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

      const [newComment] = await db
        .insert(comments)
        .values({
          postId,
          userId: session.user.id,
          comment: body.comment,
          parentCommentId: body.parentCommentId ?? null,
        })
        .returning();

      return status(201, newComment);
    },
    {
      body: t.Object({
        comment: t.String({ minLength: 1 }),
        parentCommentId: t.Optional(t.Nullable(t.Number())),
      }),
      detail: {
        summary: "Create a comment",
        tags: ["Comments"],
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

      const commentId = Number(params.id);

      if (!Number.isInteger(commentId) || commentId <= 0) {
        return status(400, { message: "Invalid comment ID." });
      }

      const [existingComment] = await db
        .select()
        .from(comments)
        .where(eq(comments.id, commentId));

      if (!existingComment) {
        return status(404, { message: "Comment not found." });
      }

      if (existingComment.userId !== session.user.id) {
        return status(403, { message: "Not allowed to update this comment." });
      }

      const [updatedComment] = await db
        .update(comments)
        .set({ comment: body.comment })
        .where(eq(comments.id, commentId))
        .returning();

      return updatedComment;
    },
    {
      body: t.Object({
        comment: t.String({ minLength: 1 }),
      }),
      detail: {
        summary: "Update a comment",
        tags: ["Comments"],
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

      const commentId = Number(params.id);

      if (!Number.isInteger(commentId) || commentId <= 0) {
        return status(400, { message: "Invalid comment ID." });
      }

      const [existingComment] = await db
        .select()
        .from(comments)
        .where(eq(comments.id, commentId));

      if (!existingComment) {
        return status(404, { message: "Comment not found." });
      }

      if (existingComment.userId !== session.user.id) {
        return status(403, { message: "Not allowed to delete this comment." });
      }

      await db.delete(comments).where(eq(comments.id, commentId));

      return { message: "Comment deleted successfully!" };
    },
    {
      detail: {
        summary: "Delete a comment",
        tags: ["Comments"],
      },
    }
  );

export default commentRoutes;
