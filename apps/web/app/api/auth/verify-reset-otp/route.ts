import { NextRequest, NextResponse } from "next/server";
import { prisma } from "database";
import crypto from "crypto";

export async function POST(req: NextRequest) {
  try {
    const { email, otp } = await req.json();
    const normalizedEmail = typeof email === "string" ? email.trim() : "";
    const cleanOtp = typeof otp === "string" ? otp.replace(/\D/g, "").trim() : "";

    if (!normalizedEmail || cleanOtp.length !== 6) {
      return NextResponse.json(
        { error: "Please enter a valid 6-digit verification code." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        email: {
          equals: normalizedEmail,
          mode: "insensitive",
        },
      },
    });

    if (
      !user ||
      !user.resetToken ||
      !user.resetToken.startsWith("otp:") ||
      !user.resetTokenExpiry ||
      user.resetTokenExpiry <= new Date()
    ) {
      return NextResponse.json(
        { error: "Invalid or expired verification code. Please request a new code." },
        { status: 400 }
      );
    }

    const storedHash = user.resetToken.slice(4);
    const providedHash = crypto.createHash("sha256").update(cleanOtp).digest("hex");

    const storedBuf = Buffer.from(storedHash, "hex");
    const providedBuf = Buffer.from(providedHash, "hex");

    if (
      storedBuf.length !== providedBuf.length ||
      !crypto.timingSafeEqual(storedBuf, providedBuf)
    ) {
      return NextResponse.json(
        { error: "Incorrect verification code. Please check your email and try again." },
        { status: 400 }
      );
    }

    // Exchange verified OTP for a single-use password reset token (15-minute expiry)
    const resetToken = crypto.randomBytes(32).toString("hex");
    const resetTokenExpiry = new Date(Date.now() + 15 * 60 * 1000);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetToken,
        resetTokenExpiry,
      },
    });

    return NextResponse.json({
      success: true,
      resetToken,
    });
  } catch (error) {
    console.error("Verify Reset OTP Error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred while verifying the code." },
      { status: 500 }
    );
  }
}

