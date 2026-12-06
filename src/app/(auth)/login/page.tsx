
import type { Metadata } from "next";
import { AuthForm } from "@/features/auth/components/AuthForm";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your Decision OS account.",
};

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
