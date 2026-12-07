"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError } from "@/lib/api";

type FormValues = { email: string; password: string };

export default function LoginPage() {
  const router = useRouter();
  const { setUserSession } = useAuth();
  const form = useForm<FormValues>();

  async function onSubmit(values: FormValues) {
    try {
      const tokens = await api.login(values);
      setUserSession(tokens);
      router.push("/clinics");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not sign in");
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" {...form.register("email", { required: true })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" {...form.register("password", { required: true })} />
          </div>
          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            Sign in
          </Button>
        </form>
        <p className="mt-4 text-sm text-muted-foreground">
          No account? <Link className="underline" href="/register">Create one</Link>
        </p>
      </CardContent>
    </Card>
  );
}
