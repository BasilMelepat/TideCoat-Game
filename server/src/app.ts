import express, { type ErrorRequestHandler, type RequestHandler } from "express";
import { z } from "zod";
import { LEVELS } from "../../shared/levels.js";
import { computeScore, isPlausibleRun } from "../../shared/rules.js";
import { hashPassword, issueToken, verifyPassword, verifyToken } from "./auth.js";
import { connectDb, Player, Score } from "./db.js";
import { createThrottle } from "./throttle.js";

const credentialsSchema = z.object({
  username: z.string().trim().regex(/^[A-Za-z0-9_]{3,16}$/),
  password: z.string().min(8).max(72),
});
const levelSchema = z.coerce.number().int().min(0).max(LEVELS.length - 1);
const runSchema = z.object({
  level: levelSchema,
  shards: z.number().int(),
  hearts: z.number().int(),
  timeMs: z.number().int(),
});

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

const withDb: RequestHandler = async (_request, _response, next) => {
  await connectDb();
  next();
};

const requirePlayer = async (header: string | undefined) => {
  const playerId = verifyToken(header);
  const player = playerId ? await Player.findById(playerId) : null;
  if (!player) throw new HttpError(401, "Invalid session");
  return player;
};

const loginThrottle = createThrottle(10);
const registerThrottle = createThrottle(10);

const isDuplicateKey = (error: unknown): boolean =>
  typeof error === "object" && error !== null && "code" in error && error.code === 11000;

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "4kb" }));

app.get("/api/health", (_request, response) => {
  response.json({ ok: true });
});

app.use("/api", withDb);

app.post("/api/auth/register", async (request, response) => {
  const { username, password } = credentialsSchema.parse(request.body);
  if (!registerThrottle.allow(request.ip ?? "")) throw new HttpError(429, "Too many attempts, try later");
  const passwordHash = await hashPassword(password);
  const player = await Player.create({ nickname: username, username: username.toLowerCase(), passwordHash }).catch(
    (error: unknown) => {
      throw isDuplicateKey(error) ? new HttpError(409, "Username taken") : error;
    },
  );
  response.status(201).json({ token: issueToken(player.id), nickname: player.nickname });
});

app.post("/api/auth/login", async (request, response) => {
  const { username, password } = credentialsSchema.parse(request.body);
  const key = username.toLowerCase();
  const throttleKey = `${request.ip}|${key}`;
  if (!loginThrottle.allow(throttleKey)) throw new HttpError(429, "Too many attempts, try later");
  const player = await Player.findOne({ username: key }).select("+passwordHash");
  if (!player || !(await verifyPassword(password, player.passwordHash))) {
    throw new HttpError(401, "Wrong username or password");
  }
  loginThrottle.reset(throttleKey);
  response.json({ token: issueToken(player.id), nickname: player.nickname });
});

app.get("/api/progress", async (request, response) => {
  const player = await requirePlayer(request.headers.authorization);
  const scores = await Score.find({ playerId: player._id }).lean();
  response.json({
    unlocked: player.unlocked,
    best: Object.fromEntries(scores.map(({ level, score }) => [level, score])),
  });
});

app.post("/api/runs", async (request, response) => {
  const player = await requirePlayer(request.headers.authorization);
  const run = runSchema.parse(request.body);
  if (!isPlausibleRun(run) || run.level > player.unlocked) throw new HttpError(422, "Run rejected");

  const score = computeScore(run);
  const filter = { playerId: player._id, level: run.level };
  await Score.updateOne(filter, { $setOnInsert: { nickname: player.nickname, score, timeMs: run.timeMs } }, { upsert: true });
  await Score.updateOne({ ...filter, score: { $lt: score } }, { score, timeMs: run.timeMs });
  await Player.updateOne(
    { _id: player._id },
    { $max: { unlocked: Math.min(run.level + 1, LEVELS.length - 1) } },
  );
  response.json({ score });
});

app.get("/api/leaderboard/:level", async (request, response) => {
  const level = levelSchema.parse(request.params.level);
  const entries = await Score.find({ level }, { _id: 0, nickname: 1, score: 1, timeMs: 1 })
    .sort({ score: -1, timeMs: 1 })
    .limit(10)
    .lean();
  response.json({ entries });
});

const handleError: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
  if (error instanceof z.ZodError) {
    response.status(400).json({ error: "Invalid input" });
  } else if (error instanceof HttpError) {
    response.status(error.status).json({ error: error.message });
  } else {
    console.error(error);
    response.status(500).json({ error: "Server error" });
  }
};
app.use(handleError);

export default app;
