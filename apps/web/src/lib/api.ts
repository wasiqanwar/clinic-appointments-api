import { Appointment, ClinicSummary, Member, Patient, Role } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

export class ApiError extends Error {
  constructor(
    public status: number,
    public statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {},
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  const data = text ? (JSON.parse(text) as { message?: string | string[] }) : {};
  if (!response.ok) {
    const message = Array.isArray(data.message)
      ? data.message.join(", ")
      : (data.message ?? response.statusText);
    throw new ApiError(response.status, response.status, message);
  }
  return data as T;
}

export const api = {
  url: API_URL,
  register: (body: { name: string; email: string; password: string }) =>
    request<{ accessToken: string; refreshToken: string }>("/auth/register", {
      method: "POST",
      body,
    }),
  login: (body: { email: string; password: string }) =>
    request<{ accessToken: string; refreshToken: string }>("/auth/login", {
      method: "POST",
      body,
    }),
  refresh: (refreshToken: string) =>
    request<{ accessToken: string; refreshToken: string }>("/auth/refresh", {
      method: "POST",
      body: { refreshToken },
    }),
  logout: (refreshToken: string) =>
    request<{ ok: boolean }>("/auth/logout", {
      method: "POST",
      body: { refreshToken },
    }),
  clinicToken: (userToken: string, clinicId: string) =>
    request<{ accessToken: string; clinicId: string; role: Role }>(
      `/auth/clinic/${clinicId}`,
      { method: "POST", token: userToken },
    ),
  clinics: (userToken: string) =>
    request<ClinicSummary[]>("/clinics", { token: userToken }),
  createClinic: (userToken: string, name: string) =>
    request<{ _id?: string; id?: string; name: string }>("/clinics", {
      method: "POST",
      token: userToken,
      body: { name },
    }),
  members: (token: string) => request<Member[]>("/members", { token }),
  invite: (token: string, body: { email: string; role: Role }) =>
    request<{ token: string; email: string; role: Role; expiresAt: string }>(
      "/members/invites",
      { method: "POST", token, body },
    ),
  acceptInvite: (userToken: string, inviteToken: string) =>
    request<{ clinicId: string; role: Role }>(`/invites/${inviteToken}/accept`, {
      method: "POST",
      token: userToken,
    }),
  changeRole: (token: string, userId: string, role: Role) =>
    request(`/members/${userId}`, { method: "PATCH", token, body: { role } }),
  removeMember: (token: string, userId: string) =>
    request(`/members/${userId}`, { method: "DELETE", token }),
  patients: (token: string) => request<Patient[]>("/patients", { token }),
  createPatient: (token: string, body: { name: string; email?: string; phone?: string }) =>
    request<Patient>("/patients", { method: "POST", token, body }),
  appointments: (token: string, query: { date?: string; includeCancelled?: boolean } = {}) => {
    const params = new URLSearchParams();
    if (query.date) params.set("date", query.date);
    if (query.includeCancelled) params.set("includeCancelled", "true");
    const suffix = params.toString() ? `?${params.toString()}` : "";
    return request<Appointment[]>(`/appointments${suffix}`, { token });
  },
  createAppointment: (
    token: string,
    body: { patientId: string; practitionerId: string; startsAt: string; endsAt: string },
  ) => request<Appointment>("/appointments", { method: "POST", token, body }),
  updateAppointment: (
    token: string,
    id: string,
    body: { status?: string; startsAt?: string; endsAt?: string },
  ) => request<Appointment>(`/appointments/${id}`, { method: "PATCH", token, body }),
  cancelAppointment: (token: string, id: string) =>
    request<Appointment>(`/appointments/${id}`, { method: "DELETE", token }),
};
