import type { Metadata } from "next";
import { RecoveryForm } from "@/components/auth/recovery-form";
import { resetEmailSender } from "@/lib/reset-email";

export const metadata: Metadata = { title: "Forgot password", description: "Request an Ember & Oak password reset when recovery is available." };
export const dynamic = "force-dynamic";

export default function ForgotPasswordPage() {
  return <RecoveryForm mode="request" available={Boolean(resetEmailSender())} />;
}
