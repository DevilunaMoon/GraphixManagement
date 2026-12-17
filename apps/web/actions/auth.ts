"use server";

import bcrypt from "bcryptjs";
import { setSession } from "../lib/session";
import { prisma } from "database";
import { validatePassword } from "../lib/passwordPolicy";

interface RateLimitData {
  count: number;
  lockedUntil: number | null;
}

const loginAttempts = new Map<string, RateLimitData>();
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

export async function register(formData: FormData) {
  const name = ((formData.get("name") as string) || "").trim();
  const rawEmail = ((formData.get("email") as string) || "").trim();
  const email = rawEmail.toLowerCase();
  const rawPhone = ((formData.get("phone") as string) || "").trim();
  const phone = rawPhone.replace(/\D/g, "");
  const password = formData.get("password") as string;
  const confirmPassword = formData.get("confirmPassword") as string;
  const acceptTerms = formData.get("acceptTerms");

  if (!email || !password || !name) {
    return { error: "Missing required fields" };
  }

  // Email format check
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Please enter a valid email address." };
  }

  // PH mobile number format check (11 digits starting with 09, no SMS sent)
  if (!/^09\d{9}$/.test(phone)) {
    return { error: "Please enter a valid 11-digit Philippine mobile number starting with 09 (e.g. 09171234567)." };
  }

  // 1. Password Policy Validation
  const pwdValidation = validatePassword(password);
  if (!pwdValidation.isValid) {
    return { error: pwdValidation.error || "Password does not meet security requirements." };
  }

  // 2. Confirm Password Match
  if (confirmPassword !== undefined && confirmPassword !== null && password !== confirmPassword) {
    return { error: "Passwords do not match." };
  }

  if (acceptTerms !== undefined && acceptTerms !== null && acceptTerms !== "true" && acceptTerms !== "on") {
    return { error: "Please agree to the Terms and Conditions and Privacy Policy before creating your account." };
  }

  try {
    const existingUser = await prisma.user.findFirst({
      where: {
        email: { equals: email, mode: "insensitive" },
      },
    });

    if (existingUser) {
      return { error: "User already exists with this email" };
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        phone,
        password: hashedPassword,
        // role defaults to "CUSTOMER" based on Prisma Schema setup
      },
    });

    return { success: true, role: user.role };
  } catch (err: any) {
    console.error("Register Error:", err);
    return { error: err.message || "Failed to register user" };
  }
}

export async function login(formData: FormData) {
  const identifier = (formData.get("email") as string)?.trim();
  const password = formData.get("password") as string;
  const rememberMe = formData.get("rememberMe") === "true";

  if (!identifier || !password) {
    return { error: "Missing required fields" };
  }

  const now = Date.now();
  const attemptKey = identifier.toLowerCase();
  const attemptData = loginAttempts.get(attemptKey) || { count: 0, lockedUntil: null };

  if (attemptData.lockedUntil && now < attemptData.lockedUntil) {
    const remainingMinutes = Math.ceil((attemptData.lockedUntil - now) / 60000);
    return { error: `Too many failed attempts. Try again in ${remainingMinutes} minute(s).` };
  } else if (attemptData.lockedUntil && now >= attemptData.lockedUntil) {
    // Reset if lockout period has expired
    attemptData.count = 0;
    attemptData.lockedUntil = null;
  }

  try {
    // Case-insensitive lookup by email or username/name
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: identifier, mode: 'insensitive' } },
          { name: { equals: identifier, mode: 'insensitive' } },
        ],
      },
    });

    if (!user) {
      attemptData.count += 1;
      if (attemptData.count >= MAX_ATTEMPTS) {
        attemptData.lockedUntil = now + LOCKOUT_MS;
      }
      loginAttempts.set(attemptKey, attemptData);
      return { error: attemptData.lockedUntil ? "Too many failed attempts. Try again in 15 minute(s)." : "Invalid email or password." };
    }

    if (user.status === 'Inactive') {
      return { error: "This account is currently inactive. Please contact the Super Admin." };
    }

    if (user.status === 'Suspended') {
      if (user.suspendedUntil && user.suspendedUntil > new Date()) {
        const dateStr = user.suspendedUntil.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
        const timeStr = user.suspendedUntil.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
        // Handle permanent suspension
        if (user.suspendedUntil.getFullYear() > 2090) {
          return { error: "Your account has been permanently suspended." };
        }
        return { error: `Your account is suspended until ${dateStr} at ${timeStr}.` };
      } else if (!user.suspendedUntil || user.suspendedUntil <= new Date()) {
        // Automatically lift suspension if it's expired
        await prisma.user.update({
          where: { id: user.id },
          data: { status: 'Active', suspendedUntil: null }
        });
        user.status = 'Active';
        user.suspendedUntil = null;
      }
    }

    if (!user.password) {
      if (user.authProvider === "GOOGLE") {
        return { error: "This account was created via Google. Please sign in with Google." };
      }
      return { error: "Invalid email or password." };
    }

    const passwordsMatch = await bcrypt.compare(password, user.password);

    if (!passwordsMatch) {
      attemptData.count += 1;
      if (attemptData.count >= MAX_ATTEMPTS) {
        attemptData.lockedUntil = now + LOCKOUT_MS;
      }
      loginAttempts.set(attemptKey, attemptData);
      return { error: attemptData.lockedUntil ? "Too many failed attempts. Try again in 15 minute(s)." : "Invalid email or password." };
    }

    // Success, reset attempts
    loginAttempts.delete(attemptKey);

    await setSession(user.id, user.role, user.branch, rememberMe);
    return { success: true, role: user.role, branch: user.branch };
  } catch (err: any) {
    console.error("Login Error:", err);
    return { error: err.message || "Failed to log in" };
  }
}

export async function logoutUser() {
  const { logout } = await import("../lib/session");
  await logout();
  return { success: true };
}

export async function changePassword(formData: FormData) {
  const oldPassword = formData.get("oldPassword") as string;
  const newPassword = formData.get("newPassword") as string;
  const confirmPassword = formData.get("confirmPassword") as string;

  if (!oldPassword || !newPassword) {
    return { error: "Missing required fields" };
  }

  // Confirm password match check if provided
  if (confirmPassword && newPassword !== confirmPassword) {
    return { error: "Passwords do not match." };
  }

  // Prevent reusing current password
  if (oldPassword === newPassword) {
    return { error: "New password must be different from your current password." };
  }

  // Password Policy validation
  const validation = validatePassword(newPassword);
  if (!validation.isValid) {
    return { error: validation.error || "Password does not meet security requirements." };
  }

  try {
    const { getSession } = await import("../lib/session");
    const userSession = await getSession();

    if (!userSession?.userId) {
      return { error: "Not authenticated" };
    }

    const user = await prisma.user.findUnique({
      where: { id: userSession.userId },
    });

    if (!user) {
      return { error: "User not found" };
    }

    if (!user.password) {
      return { error: "Account does not have a password set" };
    }

    const passwordsMatch = await bcrypt.compare(oldPassword, user.password);
    if (!passwordsMatch) {
      return { error: "Current password is incorrect." };
    }

    const hashedNewPassword = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedNewPassword },
    });

    return { success: true, message: "Your password has been changed successfully." };
  } catch (err: any) {
    console.error("Change Password Error:", err);
    return { error: err.message || "Failed to change password" };
  }
}
