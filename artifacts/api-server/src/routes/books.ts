import { Router, type IRouter } from "express";
import { getCover, getText, listMeta, peekMeta } from "../lib/gutenberg";

const router: IRouter = Router();

/** GET /api/books — every book's details, for the library shelves. Answers at once. */
router.get("/books", (_req, res) => {
  res.set("Cache-Control", "no-cache").json({ books: listMeta() });
});

/** GET /api/books/:id — one book's details and its full text in chapters. */
router.get("/books/:id", async (req, res) => {
  const id = Number(req.params.id);
  // Never wait on the details API: the text is what matters here.
  const meta = Number.isInteger(id) ? peekMeta(id) : null;
  if (!meta) {
    res.status(404).json({ error: "No such book" });
    return;
  }
  try {
    const text = await getText(id);
    res.set("Cache-Control", "public, max-age=86400").json({ ...meta, ...text });
  } catch (e) {
    req.log.warn({ err: e, id }, "book text unavailable");
    res.status(502).json({ error: "The book's text could not be fetched right now. Please try again in a moment." });
  }
});

/** GET /api/books/:id/cover — the cover image, or 404 (the page then draws its own cover). */
router.get("/books/:id/cover", async (req, res) => {
  const id = Number(req.params.id);
  const img = Number.isInteger(id) && peekMeta(id) ? await getCover(id) : null;
  if (!img) {
    res.status(404).end();
    return;
  }
  res.set({ "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=604800" }).send(img);
});

export default router;
