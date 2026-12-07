import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

export const sendNotificationEmail = async (to: string, deviceName: string, progress: string, isNew: boolean, baseUrl?: string) => {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    console.error("GMAIL_USER or GMAIL_APP_PASSWORD is not set");
    return;
  }

  const hostUrl = baseUrl || process.env.NEXT_PUBLIC_APP_URL || "https://graphix-management-web.vercel.app";
  const monitoringLink = `${hostUrl}/customer/monitoring`;

  let subject = '';
  let text = '';
  let html = '';

  if (isNew) {
    subject = `Graphix Management - Repair Started for ${deviceName}`;
    text = `Hello,\n\nWe have received your device (${deviceName}) and started the repair process. Current progress: ${progress}.\n\nYou can track the progress live at:\n${monitoringLink}\n\nThank you,\nGraphix Team`;
    html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
        <h2 style="color: #bd00ff;">Repair Started</h2>
        <p>Hello,</p>
        <p>We have successfully registered your device <strong>${deviceName}</strong> into our system and the repair process has begun.</p>
        <p><strong>Current Status/Progress:</strong> ${progress}</p>
        <p>You can track the live progress at any time by clicking the button below:</p>
        <div style="text-align: center; margin: 25px 0;">
          <a href="${monitoringLink}" style="background-color: #bd00ff; color: white; padding: 12px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block; font-size: 16px; box-shadow: 0 4px 6px rgba(189,0,255,0.2);">Track Live Progress</a>
        </div>
        <p>Or copy and paste this link into your browser:</p>
        <p style="word-break: break-all;"><a href="${monitoringLink}">${monitoringLink}</a></p>
        <br/>
        <p>Thank you,</p>
        <p><strong>Graphix Management Team</strong></p>
      </div>
    `;
  } else {
    subject = `Graphix Management - Progress Update for ${deviceName}`;
    text = `Hello,\n\nThere is an update on your device (${deviceName}). Current progress: ${progress}.\n\nYou can track the progress live at:\n${monitoringLink}\n\nThank you,\nGraphix Team`;
    html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
        <h2 style="color: #bd00ff;">Repair Progress Update</h2>
        <p>Hello,</p>
        <p>There has been an update regarding your device: <strong>${deviceName}</strong>.</p>
        <p><strong>New Progress:</strong> ${progress}</p>
        <p>You can track the live progress at any time by clicking the button below:</p>
        <div style="text-align: center; margin: 25px 0;">
          <a href="${monitoringLink}" style="background-color: #bd00ff; color: white; padding: 12px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block; font-size: 16px; box-shadow: 0 4px 6px rgba(189,0,255,0.2);">Track Live Progress</a>
        </div>
        <p>Or copy and paste this link into your browser:</p>
        <p style="word-break: break-all;"><a href="${monitoringLink}">${monitoringLink}</a></p>
        <br/>
        <p>Thank you,</p>
        <p><strong>Graphix Management Team</strong></p>
      </div>
    `;
  }

  try {
    const info = await transporter.sendMail({
      from: '"Graphix PC Repair" <' + process.env.GMAIL_USER + '>',
      to,
      subject,
      text,
      html,
    });
    console.log("Email sent: %s", info.messageId);
    return true;
  } catch (error) {
    console.error("Error sending email: ", error);
    return false;
  }
};

export const sendPasswordResetEmail = async (to: string, token: string, baseUrl: string) => {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    console.error("GMAIL_USER or GMAIL_APP_PASSWORD is not set");
    return;
  }

  const resetLink = `${baseUrl}/reset-password?token=${token}`;

  const subject = "Graphix Management - Password Reset Request";
  const text = `Hello,\n\nYou requested to reset your password. Please click the link below to reset it:\n${resetLink}\n\nIf you did not request this, please ignore this email.\n\nThank you,\nGraphix Team`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
      <h2 style="color: #bd00ff;">Password Reset Request</h2>
      <p>Hello,</p>
      <p>We received a request to reset your password for your Graphix Management account.</p>
      <p>Please click the button below to reset your password. This link is valid for 1 hour.</p>
      <div style="text-align: center; margin: 30px 0;">
        <a href="${resetLink}" style="background-color: #bd00ff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold;">Reset Password</a>
      </div>
      <p>Or copy and paste this link into your browser:</p>
      <p style="word-break: break-all;"><a href="${resetLink}">${resetLink}</a></p>
      <br/>
      <p>If you did not request a password reset, please ignore this email.</p>
      <p>Thank you,</p>
      <p><strong>Graphix Management Team</strong></p>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: '"Graphix PC Repair" <' + process.env.GMAIL_USER + '>',
      to,
      subject,
      text,
      html,
    });
    console.log("Reset email sent: %s", info.messageId);
    return true;
  } catch (error) {
    console.error("Error sending reset email: ", error);
    return false;
  }
};

export const sendPasswordResetOtpEmail = async (to: string, otp: string) => {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    console.error("GMAIL_USER or GMAIL_APP_PASSWORD is not set");
    return false;
  }

  const subject = "Graphix Management - Password Reset Verification Code";
  const text = `Hello,\n\nYour Graphix Management password reset verification code is: ${otp}\n\nThis 6-digit code will expire in 10 minutes. If you did not request a password reset, you can safely ignore this email.\n\nThank you,\nGraphix Management Team`;

  const spacedOtp = otp.split("").join(" ");
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 28px; border: 1px solid #ede9fe; border-radius: 16px; background: #ffffff;">
      <div style="text-align: center; margin-bottom: 20px;">
        <span style="display: inline-block; background: #f3e8ff; color: #7e22ce; font-size: 11px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; padding: 6px 14px; border-radius: 999px;">
          Account Recovery
        </span>
      </div>
      <h2 style="color: #111827; text-align: center; margin: 0 0 10px;">Your Verification Code</h2>
      <p style="color: #4b5563; text-align: center; font-size: 14px; line-height: 1.6; margin: 0 0 24px;">
        Enter the 6-digit code below on the Graphix Forgot Password page to verify your identity and reset your password.
      </p>
      <div style="text-align: center; margin: 24px 0;">
        <div style="display: inline-block; background: #faf5ff; border: 2px solid #c084fc; border-radius: 14px; padding: 16px 28px; font-family: 'Courier New', Courier, monospace; font-size: 32px; font-weight: 900; letter-spacing: 6px; color: #6b21a8;">
          ${spacedOtp}
        </div>
      </div>
      <p style="color: #6b7280; text-align: center; font-size: 12px; margin: 0 0 20px;">
        This code expires in <strong>10 minutes</strong>. Do not share this code with anyone.
      </p>
      <hr style="border: none; border-top: 1px solid #f3f4f6; margin: 20px 0;" />
      <p style="color: #9ca3af; text-align: center; font-size: 12px; margin: 0;">
        If you did not request a password reset, please ignore this email.<br/>
        <strong>Graphix Management Team</strong>
      </p>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: '"Graphix Management" <' + process.env.GMAIL_USER + '>',
      to,
      subject,
      text,
      html,
    });
    console.log("Password reset OTP email sent: %s", info.messageId);
    return true;
  } catch (error) {
    console.error("Error sending password reset OTP email: ", error);
    return false;
  }
};

export const sendDownpaymentEmail = async (to: string, deviceName: string, downpaymentAmount: number, remainingBalance: number, isSettled: boolean) => {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    console.error("GMAIL_USER or GMAIL_APP_PASSWORD is not set");
    return;
  }

  const subject = isSettled
    ? `Graphix Management - Downpayment Balance Settled for ${deviceName}`
    : `Graphix Management - Downpayment Received for ${deviceName}`;

  const text = isSettled
    ? `Hello,\n\nYour downpayment remaining balance of ₱${remainingBalance.toLocaleString()} for ${deviceName} has been fully settled in-store!\n\nThank you,\nGraphix Team`
    : `Hello,\n\nWe have recorded your initial downpayment of ₱${downpaymentAmount.toLocaleString()} for ${deviceName}. Remaining balance: ₱${remainingBalance.toLocaleString()}.\n\nThank you,\nGraphix Team`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
      <h2 style="color: #bd00ff;">${isSettled ? 'Downpayment Fully Settled' : 'Downpayment Received'}</h2>
      <p>Hello,</p>
      <p>Device: <strong>${deviceName}</strong></p>
      <p>Initial Downpayment: <strong>₱${downpaymentAmount.toLocaleString()}</strong></p>
      <p>Remaining Balance: <strong>₱${remainingBalance.toLocaleString()}</strong></p>
      <p>Status: <span style="color: ${isSettled ? '#10b981' : '#f59e0b'}; font-weight: bold;">${isSettled ? 'Fully Settled' : 'Active Downpayment'}</span></p>
      <br/>
      <p>Thank you,</p>
      <p><strong>Graphix Management Team</strong></p>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: '"Graphix Management" <' + process.env.GMAIL_USER + '>',
      to,
      subject,
      text,
      html,
    });
    console.log("Downpayment email sent: %s", info.messageId);
    return true;
  } catch (error) {
    console.error("Error sending downpayment email: ", error);
    return false;
  }
};

