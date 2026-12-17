import mongoose, { Schema, Types } from "mongoose";

let connection: Promise<typeof mongoose> | null = null;

export const connectDb = (): Promise<typeof mongoose> => {
  const uri = process.env.MONGODB_URI;
  if (!uri) return Promise.reject(new Error("MONGODB_URI is not set"));
  // Cached across warm serverless invocations; cleared on failure so the next request retries.
  connection ??= mongoose.connect(uri, { serverSelectionTimeoutMS: 5_000 }).catch((error: unknown) => {
    connection = null;
    throw error;
  });
  return connection;
};

export interface PlayerDoc {
  nickname: string;
  username: string;
  passwordHash: string;
  unlocked: number;
}

export interface ScoreDoc {
  playerId: Types.ObjectId;
  nickname: string;
  level: number;
  score: number;
  timeMs: number;
}

const playerSchema = new Schema<PlayerDoc>(
  {
    nickname: { type: String, required: true },
    // Lowercased login key. Sparse so pre-login guest records do not collide.
    username: { type: String, required: true, unique: true, sparse: true },
    passwordHash: { type: String, required: true, select: false },
    unlocked: { type: Number, default: 0 },
  },
  { timestamps: true },
);

const scoreSchema = new Schema<ScoreDoc>(
  {
    playerId: { type: Schema.Types.ObjectId, required: true, ref: "Player" },
    nickname: { type: String, required: true },
    level: { type: Number, required: true },
    score: { type: Number, required: true },
    timeMs: { type: Number, required: true },
  },
  { timestamps: true },
);
scoreSchema.index({ playerId: 1, level: 1 }, { unique: true });
scoreSchema.index({ level: 1, score: -1 });

export const Player = mongoose.model<PlayerDoc>("Player", playerSchema);
export const Score = mongoose.model<ScoreDoc>("Score", scoreSchema);
