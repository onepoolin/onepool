import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { blogPostsTable, faqEntriesTable, settingsTable, usersTable } from "@workspace/db";
import { eq, asc, desc } from "drizzle-orm";
import { logger } from "../lib/logger";

const router = Router();

async function checkAdmin(req: any, res: any): Promise<boolean> {
  const auth = getAuth(req);
  if (!auth.userId) {
    logger.warn({ path: req.path }, "admin auth failed: no userId");
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, auth.userId));
  if (!user || !user.isAdmin) {
    logger.warn({ clerkId: auth.userId, path: req.path }, "admin auth failed: not admin");
    res.status(403).json({ error: "Forbidden" });
    return false;
  }
  return true;
}

function formatPost(p: any) {
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt ?? null,
    body: p.body,
    published: p.published,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

function formatFaq(f: any) {
  return {
    id: f.id,
    question: f.question,
    answer: f.answer,
    position: f.position,
    createdAt: f.createdAt.toISOString(),
  };
}

function parseBanner(raw: string | null | undefined) {
  if (!raw) return { enabled: false, message: "", type: "info", link: null };
  try { return JSON.parse(raw); } catch { return { enabled: false, message: "", type: "info", link: null }; }
}

// ─── Public routes ────────────────────────────────────────────────────────────

router.get("/content/banner", async (_req, res) => {
  try {
    const [row] = await db.select().from(settingsTable).where(eq(settingsTable.key, "site_banner_json"));
    res.json(parseBanner(row?.value));
  } catch (err) {
    logger.error({ err }, "Error fetching banner");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/content/blog", async (_req, res) => {
  try {
    const posts = await db
      .select()
      .from(blogPostsTable)
      .where(eq(blogPostsTable.published, true))
      .orderBy(desc(blogPostsTable.createdAt));
    res.json(posts.map(formatPost));
  } catch (err) {
    logger.error({ err }, "Error fetching blog posts");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/content/blog/:slug", async (req, res) => {
  try {
    const [post] = await db
      .select()
      .from(blogPostsTable)
      .where(eq(blogPostsTable.slug, req.params.slug));
    if (!post || !post.published) { res.status(404).json({ error: "Not found" }); return; }
    res.json(formatPost(post));
  } catch (err) {
    logger.error({ err }, "Error fetching blog post");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/content/faq", async (_req, res) => {
  try {
    const entries = await db.select().from(faqEntriesTable).orderBy(asc(faqEntriesTable.position));
    res.json(entries.map(formatFaq));
  } catch (err) {
    logger.error({ err }, "Error fetching FAQ");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Admin routes ─────────────────────────────────────────────────────────────

router.get("/admin/content/posts", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const posts = await db.select().from(blogPostsTable).orderBy(desc(blogPostsTable.createdAt));
    res.json(posts.map(formatPost));
  } catch (err) {
    logger.error({ err }, "Error fetching admin blog posts");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/content/posts", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const { title, slug, excerpt, body, published } = req.body;
    if (!title || !slug) { res.status(400).json({ error: "title and slug are required" }); return; }
    const [post] = await db
      .insert(blogPostsTable)
      .values({ title, slug, excerpt: excerpt ?? null, body: body ?? "", published: !!published })
      .returning();
    res.status(201).json(formatPost(post));
  } catch (err: any) {
    if (err?.code === "23505") { res.status(409).json({ error: "Slug already exists" }); return; }
    logger.error({ err }, "Error creating blog post");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/content/posts/:id", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const [post] = await db.select().from(blogPostsTable).where(eq(blogPostsTable.id, Number(req.params.id)));
    if (!post) { res.status(404).json({ error: "Not found" }); return; }
    res.json(formatPost(post));
  } catch (err) {
    logger.error({ err }, "Error fetching blog post");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/admin/content/posts/:id", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const { title, slug, excerpt, body, published } = req.body;
    if (!title || !slug) { res.status(400).json({ error: "title and slug are required" }); return; }
    const [post] = await db
      .update(blogPostsTable)
      .set({ title, slug, excerpt: excerpt ?? null, body: body ?? "", published: !!published, updatedAt: new Date() })
      .where(eq(blogPostsTable.id, Number(req.params.id)))
      .returning();
    if (!post) { res.status(404).json({ error: "Not found" }); return; }
    res.json(formatPost(post));
  } catch (err: any) {
    if (err?.code === "23505") { res.status(409).json({ error: "Slug already exists" }); return; }
    logger.error({ err }, "Error updating blog post");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/admin/content/posts/:id", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    await db.delete(blogPostsTable).where(eq(blogPostsTable.id, Number(req.params.id)));
    res.status(204).send();
  } catch (err) {
    logger.error({ err }, "Error deleting blog post");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/content/banner", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const [row] = await db.select().from(settingsTable).where(eq(settingsTable.key, "site_banner_json"));
    res.json(parseBanner(row?.value));
  } catch (err) {
    logger.error({ err }, "Error fetching banner");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/admin/content/banner", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const { enabled, message, type, link } = req.body;
    const value = JSON.stringify({ enabled: !!enabled, message: message ?? "", type: type ?? "info", link: link ?? null });
    await db
      .insert(settingsTable)
      .values({ key: "site_banner_json", value })
      .onConflictDoUpdate({ target: settingsTable.key, set: { value, updatedAt: new Date() } });
    res.json(parseBanner(value));
  } catch (err) {
    logger.error({ err }, "Error updating banner");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/content/faq", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const entries = await db.select().from(faqEntriesTable).orderBy(asc(faqEntriesTable.position));
    res.json(entries.map(formatFaq));
  } catch (err) {
    logger.error({ err }, "Error fetching FAQ");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/content/faq", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const { question, answer, position } = req.body;
    if (!question || !answer) { res.status(400).json({ error: "question and answer are required" }); return; }
    const [entry] = await db
      .insert(faqEntriesTable)
      .values({ question, answer, position: Number(position) || 0 })
      .returning();
    res.status(201).json(formatFaq(entry));
  } catch (err) {
    logger.error({ err }, "Error creating FAQ entry");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/admin/content/faq/:id", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const { question, answer, position } = req.body;
    if (!question || !answer) { res.status(400).json({ error: "question and answer are required" }); return; }
    const [entry] = await db
      .update(faqEntriesTable)
      .set({ question, answer, position: Number(position) || 0 })
      .where(eq(faqEntriesTable.id, Number(req.params.id)))
      .returning();
    if (!entry) { res.status(404).json({ error: "Not found" }); return; }
    res.json(formatFaq(entry));
  } catch (err) {
    logger.error({ err }, "Error updating FAQ entry");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/admin/content/faq/:id", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    await db.delete(faqEntriesTable).where(eq(faqEntriesTable.id, Number(req.params.id)));
    res.status(204).send();
  } catch (err) {
    logger.error({ err }, "Error deleting FAQ entry");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
