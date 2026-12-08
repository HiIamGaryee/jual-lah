import mongoose from 'mongoose';
import type { DatabaseStatus } from '@jual-lah/shared';

/**
 * Thin wrapper around the Mongoose connection that exposes the actual
 * connection state for health/readiness endpoints and manages graceful
 * shutdown. There is no in-memory fallback: when MongoDB is not configured
 * the status is `unconfigured`, and when a configured connection fails the
 * error surfaces clearly.
 */
class DatabaseService {
  private configured = false;

  configure(uri: string): void {
    if (uri.trim().length === 0) {
      this.configured = false;
      return;
    }
    mongoose.set('strictQuery', true);
    this.configured = true;
  }

  get isConfigured(): boolean {
    return this.configured;
  }

  /** Maps the live Mongoose connection state to a reportable status. */
  get status(): DatabaseStatus {
    if (!this.configured) {
      return 'unconfigured';
    }
    switch (mongoose.connection.readyState) {
      case 1:
        return 'connected';
      case 2:
        return 'connecting';
      case 3:
        return 'disconnected';
      default:
        return 'disconnected';
    }
  }

  get isConnected(): boolean {
    return this.status === 'connected';
  }

  /**
   * Connect to MongoDB. Resolves without connecting when unconfigured so
   * development can start in an explicitly unconfigured state.
   */
  async connect(uri: string): Promise<DatabaseStatus> {
    this.configure(uri);
    if (!this.configured) {
      return 'unconfigured';
    }
    if (this.isConnected) {
      return 'connected';
    }
    await mongoose.connect(uri);
    return this.status;
  }

  /** Close the connection gracefully, tolerating an already-closed state. */
  async disconnect(): Promise<void> {
    if (!this.configured || mongoose.connection.readyState === 0) {
      return;
    }
    await mongoose.disconnect();
  }
}

export const databaseService = new DatabaseService();
