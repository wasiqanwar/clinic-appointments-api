export type UserAccessPayload = {
  typ: "user";
  sub: string;
  email: string;
};

export type ClinicAccessPayload = {
  typ: "clinic";
  sub: string;
  email: string;
  clinicId: string;
  role: string;
};

export type RefreshPayload = {
  typ: "refresh";
  sub: string;
  jti: string;
};

export type AccessPayload = UserAccessPayload | ClinicAccessPayload;

export type AuthUser = AccessPayload;
