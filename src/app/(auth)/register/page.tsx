
import type { Metadata } from "next";
import { AuthForm } from "@/features/auth/components/AuthForm";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Create your Decision OS account.",
};

export default function RegisterPage() {
  return <AuthForm mode="register" />;
}
