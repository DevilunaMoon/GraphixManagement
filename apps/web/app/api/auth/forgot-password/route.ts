import { NextRequest, NextResponse } from "next/server";
import { prisma } from "database";
import { sendPasswordResetOtpEmail } from "../../../../lib/email";
import crypto from "crypto";

export async function POST(req: NextRequest) {
  try {
    const { email } = await req.json();
    const normalizedEmail = typeof email === "string" ? email.trim() : "";

    if (!normalizedEmail) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    const user = await prisma.user.findFirst({
      where: {
        email: {
          equals: normalizedEmail,
          mode: "insensitive",
        },
      },
    });

    // For security, do not reveal if the email exists or not
    if (!user) {
      return NextResponse.json({
        success: true,
        message: "If that email exists, a 6-digit verification code has been sent.",
      });
    }

    // Generate cryptographically secure 6-digit OTP and store its SHA-256 hash
    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = crypto.createHash("sha256").update(otp).digest("hex");
    // 10 minutes expiry
    const resetTokenExpiry = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetToken: `otp:${otpHash}`,
        resetTokenExpiry,
      },
    });

    const sent = await sendPasswordResetOtpEmail(user.email, otp);

    if (!sent) {
      return NextResponse.json(
        { error: "Failed to send verification code email. Please try again later." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "If that email exists, a 6-digit verification code has been sent.",
    });
  } catch (error) {
    console.error("Forgot Password Error:", error);
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500 });
  }
}
