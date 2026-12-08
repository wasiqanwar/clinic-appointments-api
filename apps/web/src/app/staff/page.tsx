"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { canManageStaff, useAuth } from "@/components/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, ApiError } from "@/lib/api";
import { roleLabel } from "@/lib/copy";
import { Role } from "@/lib/types";

const INVITE_ROLES: Role[] = ["admin", "receptionist", "practitioner"];

export default function StaffPage() {
  const { clinic } = useAuth();
  const queryClient = useQueryClient();
  const [inviteToken, setInviteToken] = useState<string | null>(null);
  const form = useForm<{ email: string; role: Role }>({
    defaultValues: { email: "", role: "receptionist" },
  });
  const members = useQuery({
    queryKey: ["members", clinic?.clinicId],
    enabled: Boolean(clinic),
    queryFn: () => api.members(clinic!.accessToken),
  });

  if (clinic && !canManageStaff(clinic.role)) {
    return <p className="text-sm text-muted-foreground">Only owners and admins can manage staff.</p>;
  }

  async function onInvite(values: { email: string; role: Role }) {
    if (!clinic) {
      return;
    }
    try {
      const result = await api.invite(clinic.accessToken, values);
      setInviteToken(result.token);
      toast.success("Invite created. Copy the token and share it with the new staff member.");
      form.reset({ email: "", role: "receptionist" });
      await queryClient.invalidateQueries({ queryKey: ["members"] });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not create invite");
    }
  }

  async function changeRole(userId: string, role: Role) {
    if (!clinic) {
      return;
    }
    try {
      await api.changeRole(clinic.accessToken, userId, role);
      await queryClient.invalidateQueries({ queryKey: ["members"] });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not change role");
    }
  }

  async function remove(userId: string) {
    if (!clinic) {
      return;
    }
    try {
      await api.removeMember(clinic.accessToken, userId);
      await queryClient.invalidateQueries({ queryKey: ["members"] });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not remove member");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Staff</h1>
        <p className="text-sm text-muted-foreground">
          Invites return a token in this screen. There is no email send in v1.
        </p>
      </div>
      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle>Invite someone</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form className="grid gap-4 md:grid-cols-[1fr_10rem_auto]" onSubmit={form.handleSubmit(onInvite)}>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" {...form.register("email", { required: true })} />
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <Select
                defaultValue="receptionist"
                onValueChange={(value) => form.setValue("role", value as Role)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {INVITE_ROLES.map((role) => (
                    <SelectItem key={role} value={role}>
                      {roleLabel[role]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button className="self-end" type="submit">
              Invite
            </Button>
          </form>
          {inviteToken ? (
            <div className="space-y-2 rounded-md border p-3">
              <p className="text-sm font-medium">Invite token</p>
              <p className="break-all font-mono text-xs">{inviteToken}</p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  void navigator.clipboard.writeText(inviteToken);
                  toast.success("Token copied");
                }}
              >
                Copy token
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Members</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(members.data ?? []).map((member) => (
                <TableRow key={member.id}>
                  <TableCell>{member.email}</TableCell>
                  <TableCell>{roleLabel[member.role]}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{member.status}</Badge>
                  </TableCell>
                  <TableCell className="space-x-2">
                    {member.userId ? (
                      <>
                        <Select
                          defaultValue={member.role}
                          onValueChange={(value) => void changeRole(member.userId!, value as Role)}
                        >
                          <SelectTrigger className="w-40">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(["owner", "admin", "receptionist", "practitioner"] as Role[]).map((role) => (
                              <SelectItem key={role} value={role}>
                                {roleLabel[role]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button size="sm" variant="outline" onClick={() => void remove(member.userId!)}>
                          Remove
                        </Button>
                      </>
                    ) : (
                      <span className="text-sm text-muted-foreground">Pending invite</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
