export const resetLifetimeSeconds = 15 * 60;

export const resetPasswordRequirement =
  "Use 12–128 characters with an uppercase letter, a lowercase letter, a number and a special character.";

export function strongResetPassword(password: unknown): password is string {
  return typeof password === "string" && password.length >= 12 && password.length <= 128 &&
    /[A-Z]/.test(password) && /[a-z]/.test(password) && /[0-9]/.test(password) && /[^A-Za-z0-9\s]/.test(password);
}
