import type { Request, Response } from 'express';
import { User, serializeUser } from '../models/user.model.js';
import { applyNoStore } from '../utils/cookie.utils.js';
import { sendSuccess } from '../utils/api.js';
import { AuthError, handleAuthError } from './auth.controller.js';
import { getEnv } from '../config/index.js';
import type { Locale } from '@jual-lah/shared';

/**
 * PATCH /api/users/me — allowlisted profile fields only. Mass-assignment is
 * rejected by the strict Zod schema; identity/role/status fields are never
 * editable here.
 */
export async function patchProfile(req: Request, res: Response): Promise<void> {
  try {
    if (!req.authUser) throw new AuthError('UNAUTHORIZED');
    const { displayName, businessName, businessType } = req.body as {
      displayName?: string;
      businessName?: string | null;
      businessType?: string | null;
    };
    const user = await User.findById(req.authUser.id);
    if (!user || user.status !== 'active') throw new AuthError('UNAUTHORIZED');

    if (displayName !== undefined) user.displayName = displayName;
    if (businessName !== undefined) user.businessName = businessName;
    if (businessType !== undefined) user.businessType = businessType;
    await user.save();

    applyNoStore(res);
    sendSuccess(res, { user: serializeUser(user) }, 'OK');
  } catch (error) {
    handleAuthError(error, res);
  }
}

/**
 * PATCH /api/users/me/preferences — preferred language. Synchronizes with the
 * frontend i18next via the returned user; does not touch identity fields.
 */
/**
 * POST /api/users/me/onboarding — complete or skip first-time business setup.
 * Status is persisted so returning users are never re-prompted.
 */
export async function postOnboarding(req: Request, res: Response): Promise<void> {
  try {
    if (!req.authUser) throw new AuthError('UNAUTHORIZED');
    const { businessName, businessType, status } = req.body as {
      businessName?: string;
      businessType?: string;
      status: 'completed' | 'skipped';
    };
    const user = await User.findById(req.authUser.id);
    if (!user || user.status !== 'active') throw new AuthError('UNAUTHORIZED');

    if (status === 'completed') {
      if (businessName !== undefined) user.businessName = businessName || null;
      if (businessType !== undefined) user.businessType = businessType;
      user.onboardingCompleted = true;
      user.onboardingStatus = 'completed';
    } else {
      user.onboardingCompleted = true;
      user.onboardingStatus = 'skipped';
    }
    await user.save();

    applyNoStore(res);
    sendSuccess(res, { user: serializeUser(user) }, 'OK');
  } catch (error) {
    handleAuthError(error, res);
  }
}

export async function patchPreferences(req: Request, res: Response): Promise<void> {
  try {
    if (!req.authUser) throw new AuthError('UNAUTHORIZED');
    const { preferredLanguage } = req.body as { preferredLanguage: Locale };
    const user = await User.findById(req.authUser.id);
    if (!user || user.status !== 'active') throw new AuthError('UNAUTHORIZED');

    user.preferredLanguage = preferredLanguage;
    await user.save();

    applyNoStore(res);
    sendSuccess(res, { user: serializeUser(user) }, 'OK');
    void getEnv;
  } catch (error) {
    handleAuthError(error, res);
  }
}
