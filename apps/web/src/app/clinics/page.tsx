"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError } from "@/lib/api";
import { roleLabel } from "@/lib/copy";
import { entityId } from "@/lib/types";

export default function ClinicsPage() {
  const router = useRouter();
  const { user, selectClinic } = useAuth();
  const form = useForm<{ name: string }>();
  const query = useQuery({
    queryKey: ["clinics"],
    enabled: Boolean(user),
    queryFn: () => api.clinics(user!.accessToken),
  });

  async function openClinic(clinicId: string) {
    try {
      await selectClinic(clinicId);
      router.push("/board");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not open clinic");
    }
  }

  async function onCreate(values: { name: string }) {
    if (!user) {
      return;
    }
    try {
      const clinic = await api.createClinic(user.accessToken, values.name);
      await query.refetch();
      await openClinic(entityId(clinic));
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not create clinic");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Your clinics</h1>
        <p className="text-sm text-muted-foreground">Choose a clinic to open its live board.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {(query.data ?? []).map((clinic) => (
          <Card key={clinic.id}>
            <CardHeader>
              <CardTitle>{clinic.name}</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">{roleLabel[clinic.role]}</span>
              <Button onClick={() => void openClinic(clinic.id)}>Open</Button>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card className="max-w-md">
        <CardHeader>
          <CardTitle>Create a clinic</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="flex items-end gap-3" onSubmit={form.handleSubmit(onCreate)}>
            <div className="flex-1 space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" {...form.register("name", { required: true })} />
            </div>
            <Button type="submit">Create</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
