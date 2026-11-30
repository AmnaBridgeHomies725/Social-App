
import { Elysia} from "elysia";
import { and, count, eq } from "drizzle-orm";
import db from "../../src/server/database/postgres-db";
import { likes, posts } from "../../src/server/database/schema";
import { auth } from "../../src/server/auth";

const likeRoutes = new Elysia({ prefix: "/posts" })

  .post(
    "/:id/like",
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

      const [post] = await db
        .select()
        .from(posts)
        .where(eq(posts.id, postId));

      if (!post) {
        return status(404, { message: "Post not found." });
      }

      const [existingLike] = await db
        .select()
        .from(likes)
        .where(
          and(
            eq(likes.postId, postId),
            eq(likes.userId, session.user.id)
          )
        );

      if (existingLike) {
        return {
          message: "You have already liked this post.",
          isLiked: true,
        };
      }

      await db.insert(likes).values({
        postId,
        userId: session.user.id,
      });

      return status(201, {
        message: "Post liked successfully!",
        isLiked: true,
      });
    },
    {
      detail: {
        summary: "Like a post",
        tags: ["Likes"],
      },
    }
  )

  .delete(
    "/:id/like",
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

      const [existingLike] = await db
        .select()
        .from(likes)
        .where(
          and(
            eq(likes.postId, postId),
            eq(likes.userId, session.user.id)
          )
        );

      if (!existingLike) {
        return {
          message: "You have not liked this post.",
          isLiked: false,
        };
      }

      await db.delete(likes).where(eq(likes.id, existingLike.id));

      return {
        message: "Post unliked successfully!",
        isLiked: false,
      };
    },
    {
      detail: {
        summary: "Unlike a post",
        tags: ["Likes"],
      },
    }
  )

  .get(
    "/:id/likes",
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

      const allLikes = await db
        .select({
          id: likes.id,
          userId: likes.userId,
        })
        .from(likes)
        .where(eq(likes.postId, postId));

      const [likeCount] = await db
        .select({ total: count() })
        .from(likes)
        .where(eq(likes.postId, postId));

      return {
        postId,
        likesCount: likeCount.total,
        likes: allLikes,
      };
    },
    {
      detail: {
        summary: "Get post likes",
        tags: ["Likes"],
      },
    }
  );

export default likeRoutes;
