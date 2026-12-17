import express from "express";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import app from "./app.js";

const clientDir = fileURLToPath(new URL("../../client/dist", import.meta.url));
const port = Number(process.env.PORT ?? 3001);
const server = express();

server.use(app);
if (existsSync(clientDir)) {
  server.use(
    express.static(clientDir, {
      // A cached service worker would pin players to an old build.
      setHeaders: (response, path) => {
        if (path.endsWith("sw.js")) response.setHeader("Cache-Control", "no-cache");
      },
    }),
  );
}

server
  .listen(port, () => console.log(`Listening on :${port}`))
  .on("error", (error) => {
    console.error(error);
    process.exit(1);
  });
