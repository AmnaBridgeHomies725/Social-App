import { Elysia, t  } from "elysia";
import { openapi } from "@elysiajs/openapi";
import db from "../src/server/database/postgres-db";
import { posts} from "../src/server/database/schema";
import { desc,eq } from "drizzle-orm";
import { auth } from "../src/server/auth";

const postSchema = t.Object({
  id: t.Number(),
  userId: t.Nullable(t.String()),
  text: t.String(),
  imageUrl: t.Nullable(t.String()),
  createdAt: t.Date(),
});

const createPostSchema = t.Object({
  text: t.String({
    minLength: 1,
  }),
  imageUrl: t.Optional(t.Nullable(t.String())),
});

const app = new Elysia()
  .use(openapi())
  .get("/", () => {
    return {
      message: "Social App Elysia Backend is running!",
    };
  })


.get(
  "/posts",
  async ({ query }) => {
    const limit = query.limit ?? 10;

    const allPosts = await db
      .select()
      .from(posts)
      .orderBy(desc(posts.createdAt))
      .limit(limit);

    return allPosts;
  },
  {
    query: t.Object({
      limit: t.Optional(
        t.Numeric({
          minimum: 1,
          maximum: 100,
        })
      ),
    }),

    response: t.Array(postSchema),

    detail: {
      summary: "Get all posts",
      description: "Fetch posts with a limit from the PostgreSQL database.",
      tags: ["Posts"],
    },
  }
)

.get("/me", async ({ request, status }) => {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session) {
    return status(401, {
      message: "Unauthorized. Please login first.",
    });
  }

  return {
    message: "User is authenticated!",
    user: session.user,
  };
})



.post(
  "/posts",
  async ({ body, request, status }) => {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session) {
      return status(401, {
        message: "Please login first.",
      });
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
    body: createPostSchema,
    response: {
      201: postSchema,
      401: t.Object({
        message: t.String(),
      }),
    },
    detail: {
      summary: "Create a post",
      description: "Create a new post for the authenticated user.",
      tags: ["Posts"],
    },
  }
)


.delete(
  "/posts/:id",
  async ({ params, request, status }) => {
    
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session) {
      return status(401, {
        message: "Please login first.",
      });
    }


    const postId = Number(params.id);

    
    if (Number.isNaN(postId) || !Number.isInteger(postId) || postId <= 0) {
      return status(400, {
        message: "Invalid post ID.",
      });
    }

    
    const [existingPost] = await db
      .select()
      .from(posts)
      .where(eq(posts.id, postId));

    
    if (!existingPost) {
      return status(404, {
        message: "Post not found.",
      });
    }

    
    if (existingPost.userId !== session.user.id) {
      return status(403, {
        message: "You are not allowed to delete this post.",
      });
    }

    
    await db
      .delete(posts)
      .where(eq(posts.id, postId));

    return {
      message: "Post deleted successfully!",
    };
  },
  {
    detail: {
      summary: "Delete a post",
      description: "Delete a post owned by the authenticated user.",
      tags: ["Posts"],
    },
  }
)

.patch(
  "/posts/:id",
  async ({ params, body, request, status }) => {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session) {
      return status(401, {
        message: "Please login first.",
      });
    }

    const postId = Number(params.id);

    if (
      Number.isNaN(postId) ||
      !Number.isInteger(postId) ||
      postId <= 0
    ) {
      return status(400, {
        message: "Invalid post ID.",
      });
    }

    if (body.text === undefined && body.imageUrl === undefined) {
      return status(400, {
        message: "Please provide text or imageUrl to update.",
      });
    }

    const [existingPost] = await db
      .select()
      .from(posts)
      .where(eq(posts.id, postId));

    if (!existingPost) {
      return status(404, {
        message: "Post not found.",
      });
    }

    if (existingPost.userId !== session.user.id) {
      return status(403, {
        message: "You are not allowed to update this post.",
      });
    }

    const updateValues: {
      text?: string;
      imageUrl?: string | null;
    } = {};

    if (body.text !== undefined) {
      updateValues.text = body.text;
    }

    if (body.imageUrl !== undefined) {
      updateValues.imageUrl = body.imageUrl;
    }

    const [updatedPost] = await db
      .update(posts)
      .set(updateValues)
      .where(eq(posts.id, postId))
      .returning();

    return status(200, updatedPost);
  },
  {
    body: t.Object({
      text: t.Optional(
        t.String({
          minLength: 1,
        })
      ),
      imageUrl: t.Optional(t.Nullable(t.String())),
    }),
    response: {
      200: postSchema,
      400: t.Object({
        message: t.String(),
      }),
      401: t.Object({
        message: t.String(),
      }),
      403: t.Object({
        message: t.String(),
      }),
      404: t.Object({
        message: t.String(),
      }),
    },
    detail: {
      summary: "Update a post",
      description: "Update an existing post owned by the authenticated user.",
      tags: ["Posts"],
    },
  }
)


.get(
  "/posts/:id",
  async ({ params, status }) => {
    const postId = Number(params.id);

    if (
      Number.isNaN(postId) ||
      !Number.isInteger(postId) ||
      postId <= 0
    ) {
      return status(400, {
        message: "Invalid post ID.",
      });
    }

    const [post] = await db
      .select()
      .from(posts)
      .where(eq(posts.id, postId));

    if (!post) {
      return status(404, {
        message: "Post not found.",
      });
    }

    return post;
  },
  {
    response: {
      200: postSchema,
      400: t.Object({
        message: t.String(),
      }),
      404: t.Object({
        message: t.String(),
      }),
    },
    detail: {
      summary: "Get post by ID",
      description: "Fetch a single post using its ID.",
      tags: ["Posts"],
    },
  }
)

  .listen(3001);


console.log(
  `Elysia server is running at ${app.server?.hostname}:${app.server?.port}`
);
