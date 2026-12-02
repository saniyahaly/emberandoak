import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins";

import * as authSchema from "@/db/auth-schema";

import { ac, roles } from "./access-control";
import { resetLifetimeSeconds, resetPasswordRequirement, strongResetPassword } from "./password-reset";
import { signInRoleHeader } from "./sign-in-role";

export function createAuth(
  db: Parameters<typeof drizzleAdapter>[0],
  sendResetPassword?: (data: { user: { email: string }; token: string }) => Promise<void>,
) {
  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: authSchema,
      transaction: true,
    }),

    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      sendResetPassword,
      resetPasswordTokenExpiresIn: resetLifetimeSeconds,
      revokeSessionsOnPasswordReset: true,
    },

    verification: {
      storeIdentifier: { default: "plain", overrides: { "reset-password": "hashed" } },
    },

    databaseHooks: {
      session: {
        create: {
          before: async (session, context) => {
            if (context?.path !== "/sign-in/email") return;
            const selected = (context.headers ?? context.request?.headers)?.get(signInRoleHeader) ?? "customer";
            const account = await context.context.internalAdapter.findUserById(session.userId);
            if (!account || !("role" in account) || account.role !== selected ||
                !["customer", "admin", "waiter"].includes(selected)) {
              throw new APIError("UNAUTHORIZED", { message: "The email or password is incorrect for this sign-in option." });
            }
          },
        },
      },
    },

    hooks: {
      before: createAuthMiddleware(async (context) => {
        if (context.path === "/reset-password" && !strongResetPassword(context.body?.newPassword)) {
          throw new APIError("BAD_REQUEST", { message: resetPasswordRequirement });
        }
        if (context.path !== "/sign-up/email") return;
        const password = context.body?.password;
        if (typeof password !== "string" || !/[A-Z]/.test(password) ||
            !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
          throw new APIError("BAD_REQUEST", {
            message: "Use an uppercase letter, a lowercase letter and a number in your password.",
          });
        }
      }),
    },

    user: {
      deleteUser: {
        enabled: false,
      },
    },

    rateLimit: {
      enabled: true,
      storage: "database",
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/request-password-reset": { window: 900, max: 3 },
        "/reset-password": { window: 60, max: 5 },
      },
    },

    advanced: {
      ipAddress: { ipAddressHeaders: process.env.VERCEL === "1" ? ["x-vercel-forwarded-for"] : [] },
    },

    plugins: [
      admin({
        ac,
        roles,

        defaultRole: "customer",

        adminRoles: ["admin"],

        allowImpersonatingAdmins: false,
      }),
    ],
  });
}
