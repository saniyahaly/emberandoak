import { createAccessControl } from "better-auth/plugins/access";

import {
  defaultStatements,
  adminAc,
} from "better-auth/plugins/admin/access";

export const ac = createAccessControl(defaultStatements);

export const customerRole = ac.newRole({
  user: [],
  session: [],
});

export const waiterRole = ac.newRole({
  user: [],
  session: [],
});

export const administratorRole = ac.newRole({
  ...adminAc.statements,
});

export const roles = {
  customer: customerRole,
  waiter: waiterRole,
  admin: administratorRole,
};