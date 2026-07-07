/**
 * Minimal structural types for the D1/Pages Functions runtime — kept local
 * instead of depending on @cloudflare/workers-types so the app doesn't need
 * an extra devDependency just to type these files. This directory is
 * excluded from the Next.js tsconfig, so it is never part of `next build`'s
 * type-check; Cloudflare's own Functions bundler transpiles TS without
 * requiring these types to be exact.
 */

export interface D1Result<T = unknown> {
  results?: T[];
  success: boolean;
  meta: unknown;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = unknown>(colName?: string): Promise<T | null>;
  run<T = unknown>(): Promise<D1Result<T>>;
  all<T = unknown>(): Promise<D1Result<T>>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
}

export interface Env {
  DB: D1Database;
  SESSION_SECRET?: string;
  INITIAL_LOGIN_PIN?: string;
}

export interface RequestContext {
  request: Request;
  env: Env;
}

export type RequestHandler = (context: RequestContext) => Response | Promise<Response>;
