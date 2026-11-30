import type { Role } from "@prisma/client";

export type Permission =
  | "dashboard:view"
  | "products:read"
  | "products:write"
  | "prices:write"
  | "categories:write"
  | "inventory:write"
  | "orders:read"
  | "orders:write"
  | "customers:read"
  | "customers:write"
  | "content:write"
  | "settings:write"
  | "audit:read";

const STAFF: Permission[] = ["dashboard:view", "products:read", "inventory:write", "orders:read", "orders:write", "customers:read"];
const ADMIN: Permission[] = [
  ...STAFF,
  "products:write",
  "prices:write",
  "categories:write",
  "customers:write",
  "content:write",
  "settings:write",
  "audit:read",
];

export const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  CUSTOMER: new Set(),
  STAFF: new Set(STAFF),
  ADMIN: new Set(ADMIN),
};

export interface Actor {
  id: string;
  role: Role;
}

export class AuthorizationError extends Error {
  constructor(message = "You do not have permission to perform this action") {
    super(message);
    this.name = "AuthorizationError";
  }
}

export function can(actor: Actor | null | undefined, permission: Permission): boolean {
  return !!actor && ROLE_PERMISSIONS[actor.role].has(permission);
}

/** Server-side authorisation check used by every administrative service function. */
export function assertCan(actor: Actor | null | undefined, permission: Permission): asserts actor is Actor {
  if (!can(actor, permission)) throw new AuthorizationError();
}

export function isStaffRole(role: Role): boolean {
  return role === "ADMIN" || role === "STAFF";
}
