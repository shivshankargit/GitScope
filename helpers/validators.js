import { z } from "zod";

// GitHub rules: max 39 chars, alphanumeric + hyphens, no double hyphens
const usernameSchema = z
  .string({
    required_error: "Username is required.",
    invalid_type_error: "Username is required.",
  })
  .min(1, "Username is required.")
  .transform((val) => val.trim().toLowerCase())
  .refine((val) => val.length > 0, { message: "Username is required." })
  .refine((val) => !val.includes("--"), {
    message: "Invalid GitHub username format.",
  })
  .refine((val) => /^[a-z0-9]([a-z0-9-]{0,37}[a-z0-9])?$/.test(val), {
    message: "Invalid GitHub username format.",
  });

export function validateUsername(username) {
  if (!username || typeof username !== "string" || username.trim() === "") {
    return { valid: false, reason: "Username is required." };
  }
  const result = usernameSchema.safeParse(username);
  if (!result.success) {
    return { valid: false, reason: result.error.issues[0].message };
  }
  return { valid: true, sanitized: result.data };
}

export const formatDBDate = (isoString) =>
  isoString ? new Date(isoString) : null;
