import { Role } from "./roles";

export const PERMISSIONS = {
  CLINIC_READ: "clinic:read",
  CLINIC_UPDATE: "clinic:update",
  CLINIC_DELETE: "clinic:delete",
  MEMBERS_READ: "members:read",
  MEMBERS_INVITE: "members:invite",
  MEMBERS_MANAGE: "members:manage",
  PATIENTS_READ: "patients:read",
  PATIENTS_WRITE: "patients:write",
  APPOINTMENTS_READ: "appointments:read",
  APPOINTMENTS_CREATE: "appointments:create",
  APPOINTMENTS_UPDATE: "appointments:update",
  APPOINTMENTS_STATUS: "appointments:status",
  APPOINTMENTS_CANCEL: "appointments:cancel",
  AUDIT_READ: "audit:read",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const ALL_PERMISSIONS = Object.values(PERMISSIONS);

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  owner: ALL_PERMISSIONS,
  admin: ALL_PERMISSIONS.filter((permission) => permission !== PERMISSIONS.CLINIC_DELETE),
  receptionist: [
    PERMISSIONS.CLINIC_READ,
    PERMISSIONS.MEMBERS_READ,
    PERMISSIONS.PATIENTS_READ,
    PERMISSIONS.PATIENTS_WRITE,
    PERMISSIONS.APPOINTMENTS_READ,
    PERMISSIONS.APPOINTMENTS_CREATE,
    PERMISSIONS.APPOINTMENTS_UPDATE,
    PERMISSIONS.APPOINTMENTS_STATUS,
    PERMISSIONS.APPOINTMENTS_CANCEL,
  ],
  practitioner: [
    PERMISSIONS.CLINIC_READ,
    PERMISSIONS.MEMBERS_READ,
    PERMISSIONS.PATIENTS_READ,
    PERMISSIONS.APPOINTMENTS_READ,
    PERMISSIONS.APPOINTMENTS_STATUS,
  ],
};

export function roleHasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
