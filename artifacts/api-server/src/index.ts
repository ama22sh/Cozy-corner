import app from "./app";
import { logger } from "./lib/logger";
import { CATALOG, getCover, getMeta, getText } from "./lib/gutenberg";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
  void warmBooks();
});

/** Fetch every library book once in the background, so readers never wait for a download. */
async function warmBooks() {
  for (const b of CATALOG) {
    try {
      await getMeta(b.id);
      await getText(b.id);
      await getCover(b.id);
    } catch (err) {
      logger.warn({ err, id: b.id }, "could not pre-fetch book (will retry on request)");
    }
  }
  logger.info("library books ready");
}
