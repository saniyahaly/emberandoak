import "server-only";
import { after } from "next/server";
import { resetLifetimeSeconds } from "./password-reset";

export function resetEmailSender() {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.PASSWORD_RESET_FROM?.trim();
  const origin = process.env.BETTER_AUTH_URL;
  if (!apiKey || !from || !origin || !URL.canParse(origin)) return;
  const base = new URL(origin);
  if (base.protocol !== "https:" &&
      !(base.protocol === "http:" && ["localhost", "127.0.0.1"].includes(base.hostname))) return;

  return async ({ user, token }: { user: { email: string }; token: string }) => {
    const link = new URL("/reset-password", base);
    // The fragment stays out of HTTP requests, access logs and referrers.
    link.hash = new URLSearchParams({ token }).toString();
    after(async () => {
      try {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from,
            to: [user.email],
            subject: "Reset your Ember & Oak password",
            text: `Reset your Ember & Oak password using this link:\n\n${link.href}\n\nThis link expires in ${resetLifetimeSeconds / 60} minutes. If you did not request it, you can ignore this email.`,
          }),
          redirect: "error",
          signal: AbortSignal.timeout(8_000),
        });
        if (!response.ok) console.error("Password reset email rejected", response.status);
      } catch {
        console.error("Password reset email delivery request failed");
      }
    });
  };
}
