import mongoose, { Schema } from 'mongoose';
import type { Model } from 'mongoose';

/**
 * Short-lived, single-use Google login challenges.
 *
 * A nonce is issued to the initiating browser (bound via a challenge id
 * cookie) and passed to Google Identity Services; the backend verifies and
 * atomically consumes it before creating an application session.
 */
export interface LoginChallengeDoc extends mongoose.Document {
  nonce: string;
  /** SHA-256 hash of the challenge id presented to the browser. */
  challengeHash: string;
  expiresAt: Date;
  consumedAt: Date | null;
  createdAt: Date;
}

const loginChallengeSchema = new Schema<LoginChallengeDoc>({
  nonce: { type: String, required: true },
  challengeHash: { type: String, required: true, index: true },
  expiresAt: { type: Date, required: true },
  consumedAt: { type: Date, default: null },
}, { timestamps: true });

loginChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const LoginChallenge: Model<LoginChallengeDoc> =
  (mongoose.models.LoginChallenge as Model<LoginChallengeDoc>) ??
  mongoose.model<LoginChallengeDoc>('LoginChallenge', loginChallengeSchema);
