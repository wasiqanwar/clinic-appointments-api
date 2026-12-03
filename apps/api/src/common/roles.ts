export const ROLES = [
  "owner",
  "admin",
  "receptionist",
  "practitioner",
] as const;

export type Role = (typeof ROLES)[number];
