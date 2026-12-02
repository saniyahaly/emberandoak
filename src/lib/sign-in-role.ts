export const signInRoleHeader = "x-ember-sign-in-role";
export const signInDestinations = { customer: "/dashboard", admin: "/admin", waiter: "/waiter" } as const;
export type SignInRole = keyof typeof signInDestinations;
