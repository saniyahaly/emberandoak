import "server-only";

import { db } from "@/db";
import { createAuth } from "./auth-config";
import { resetEmailSender } from "./reset-email";

export const auth = createAuth(db, resetEmailSender());
