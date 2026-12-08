import mongoose, { Schema } from 'mongoose';
import type { Model } from 'mongoose';

export interface RefreshSessionDoc extends mongoose.Document {
  userId: mongoose.Types.ObjectId;
  /** SHA-256 hash of the opaque refresh token — raw tokens are never stored. */
  tokenHash: string;
  sessionFamilyId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedBySessionId: string | null;
  userAgent: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const refreshSessionSchema = new Schema<RefreshSessionDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    sessionFamilyId: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    replacedBySessionId: { type: String, default: null },
    // Limited metadata only; no location data.
    userAgent: { type: String, default: null },
  },
  { timestamps: true },
);

// TTL cleanup for expired sessions. Expiration is also checked explicitly on
// use — never rely on TTL deletion happening immediately.
refreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshSession: Model<RefreshSessionDoc> =
  (mongoose.models.RefreshSession as Model<RefreshSessionDoc>) ??
  mongoose.model<RefreshSessionDoc>('RefreshSession', refreshSessionSchema);
