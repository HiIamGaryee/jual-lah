import mongoose, { Schema } from 'mongoose';
import type { Document, Model } from 'mongoose';
import type { Locale } from '@jual-lah/shared';

export type UserStatus = 'active' | 'disabled';
export type UserRole = 'member';

export interface UserDoc extends Document<string> {
  googleId: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  avatarUrl: string | null;
  authProvider: 'google';
  role: UserRole;
  status: UserStatus;
  preferredLanguage: Locale;
  businessName: string | null;
  businessType: string | null;
  onboardingCompleted: boolean;
  /** null = not shown; 'completed' | 'skipped' = done. */
  onboardingStatus: 'completed' | 'skipped' | null;
  lastLoginAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserDoc>(
  {
    googleId: { type: String, required: true },
    email: { type: String, required: true },
    emailVerified: { type: Boolean, required: true },
    displayName: { type: String, required: true },
    avatarUrl: { type: String, default: null },
    authProvider: { type: String, required: true, default: 'google' },
    role: { type: String, required: true, default: 'member' },
    status: { type: String, required: true, default: 'active' },
    preferredLanguage: { type: String, required: true, default: 'ms' },
    businessName: { type: String, default: null },
    businessType: { type: String, default: null },
    onboardingCompleted: { type: Boolean, default: false },
    onboardingStatus: { type: String, default: null, enum: ['completed', 'skipped', null] },
    lastLoginAt: { type: Date, required: true },
  },
  { timestamps: true },
);

// Google's stable `sub` claim is the external account identifier; email is
// informational only and intentionally NOT unique (accounts are never merged
// by email).
userSchema.index({ googleId: 1 }, { unique: true });
userSchema.index({ email: 1 });

/** Safe serialization: strips internal/metadata fields. */
export function serializeUser(doc: UserDoc) {
  return {
    id: String(doc._id),
    displayName: doc.displayName,
    email: doc.email,
    avatarUrl: doc.avatarUrl,
    preferredLanguage: doc.preferredLanguage,
    businessName: doc.businessName,
    businessType: doc.businessType,
    onboardingCompleted: doc.onboardingCompleted,
    onboardingStatus: doc.onboardingStatus,
    createdAt: doc.createdAt,
  };
}

export const User: Model<UserDoc> =
  (mongoose.models.User as Model<UserDoc>) ??
  mongoose.model<UserDoc>('User', userSchema);
