"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError } from "@/lib/api";

function InviteForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, selectClinic } = useAuth();
  const form = useForm<{ token: string }>({
    defaultValues: { token: params.get("token") ?? "" },
  });

  async function onSubmit(values: { token: string }) {
    if (!user) {
      router.push(`/login`);
      toast.message("Sign in first, then open this invite again.");
      return;
    }
    try {
      const result = await api.acceptInvite(user.accessToken, values.token.trim());
      await selectClinic(result.clinicId);
      toast.success("Invite accepted");
      router.push("/board");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not accept invite");
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Accept an invite</CardTitle>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
          <div className="space-y-2">
            <Label htmlFor="token">Invite token</Label>
            <Input id="token" {...form.register("token", { required: true })} />
          </div>
          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            Accept invite
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function InvitePage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading...</p>}>
      <InviteForm />
    </Suspense>
  );
}
