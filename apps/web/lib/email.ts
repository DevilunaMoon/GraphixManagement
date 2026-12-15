import nodemailer from 'nodemailer';
import { canonicalizeRepairStatus, buildRepairSmsMessage } from './sms-utils';

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface RepairNotificationEmailOptions {
  customerName?: string;
  repairReference?: string;
  branchName?: string;
  technicianName?: string;
}

export const sendNotificationEmail = async (
  to: string,
  deviceName: string,
  progress: string,
  isNew: boolean,
  baseUrl?: string,
  options?: RepairNotificationEmailOptions
) => {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    console.error("GMAIL_USER or GMAIL_APP_PASSWORD is not set");
    return;
  }

  const hostUrl = baseUrl || process.env.NEXT_PUBLIC_APP_URL || "https://graphix-management-web.vercel.app";
  const monitoringLink = `${hostUrl}/customer/monitoring`;

  const customerName = options?.customerName?.trim() || 'Valued Customer';
  const branchName = (options?.branchName?.trim() || 'Tagoloan').replace(/\s+branch$/i, '');
  const repairReference = options?.repairReference?.trim() || 'N/A';
  const technicianName = options?.technicianName?.trim() || '';
  const trimmedProgress = (progress || '').trim();
  const canonicalStatus = canonicalizeRepairStatus(trimmedProgress);

  let smsAlignedBody = '';
  if (canonicalStatus) {
    smsAlignedBody = buildRepairSmsMessage({
      status: canonicalStatus,
      customerName,
      deviceName,
      repairReference,
      branchName,
    });
  } else if (trimmedProgress.toLowerCase() === 'accepted') {
    smsAlignedBody = `GraphiX Store: Hello ${customerName}, your gadget repair request for ${deviceName} (${repairReference}) has been accepted at our ${branchName} Branch. Our team will proceed with diagnostic evaluation shortly.`;
  } else if (isNew) {
    smsAlignedBody = `GraphiX Store: Hello ${customerName}, we have received your gadget (${deviceName}) at our ${branchName} Branch and started the repair process. Current status: ${trimmedProgress || 'Pending'}. Reference: ${repairReference}.`;
  } else {
    smsAlignedBody = `GraphiX Store: Hello ${customerName}, your gadget (${deviceName}) repair status has been updated to ${trimmedProgress || 'Repair Update'} at our ${branchName} Branch. Reference: ${repairReference}.`;
  }

  const cardBodyText = smsAlignedBody.replace(/^GraphiX Store:\s*/i, '');

  const badgeLabel = canonicalStatus || trimmedProgress || 'Repair Update';
  let statusHeadline = isNew ? 'Repair Started' : 'Repair Progress Update';
  let badgeStyle = { bg: '#f5f3ff', text: '#6d28d9', border: '#ddd6fe' };

  if (canonicalStatus === 'Diagnostic') {
    statusHeadline = 'Diagnostic Evaluation';
    badgeStyle = { bg: '#eef2ff', text: '#4338ca', border: '#c7d2fe' };
  } else if (canonicalStatus === 'Repairing') {
    statusHeadline = 'Repair in Progress';
    badgeStyle = { bg: '#f3e8ff', text: '#7e22ce', border: '#d8b4fe' };
  } else if (canonicalStatus === 'Completed') {
    statusHeadline = 'Repair Completed';
    badgeStyle = { bg: '#ecfdf5', text: '#047857', border: '#a7f3d0' };
  } else if (canonicalStatus === 'Cancelled' || trimmedProgress.toLowerCase() === 'rejected') {
    statusHeadline = 'Repair Cancelled';
    badgeStyle = { bg: '#fff1f2', text: '#be123c', border: '#fecdd3' };
  } else if (trimmedProgress.toLowerCase() === 'accepted') {
    statusHeadline = 'Repair Request Accepted';
    badgeStyle = { bg: '#f5f3ff', text: '#6d28d9', border: '#ddd6fe' };
  }

  const refSuffix = repairReference !== 'N/A' ? ` (${repairReference})` : '';
  const subject = `GraphiX Store — ${statusHeadline}${refSuffix} | ${deviceName}`;
  const text = `${smsAlignedBody}\n\nTrack your repair progress live:\n${monitoringLink}\n\nGraphiX Store — ${branchName} Branch`;

  const summaryRows = [
    ...(repairReference !== 'N/A'
      ? `<tr>
          <td style="padding: 6px 0; color: #6b7280; font-size: 13px; width: 140px;">Reference No.</td>
          <td style="padding: 6px 0; color: #111827; font-size: 13px; font-weight: 700; font-family: 'Courier New', Courier, monospace;">${escapeHtml(repairReference)}</td>
        </tr>`
      : ''),
    `<tr>
      <td style="padding: 6px 0; color: #6b7280; font-size: 13px; width: 140px;">Device</td>
      <td style="padding: 6px 0; color: #111827; font-size: 13px; font-weight: 700;">${escapeHtml(deviceName)}</td>
    </tr>`,
    `<tr>
      <td style="padding: 6px 0; color: #6b7280; font-size: 13px; width: 140px;">Current Status</td>
      <td style="padding: 6px 0; color: ${badgeStyle.text}; font-size: 13px; font-weight: 700;">${escapeHtml(badgeLabel)}</td>
    </tr>`,
    `<tr>
      <td style="padding: 6px 0; color: #6b7280; font-size: 13px; width: 140px;">Branch</td>
      <td style="padding: 6px 0; color: #111827; font-size: 13px; font-weight: 600;">${escapeHtml(branchName)} Branch</td>
    </tr>`,
    ...(technicianName
      ? `<tr>
          <td style="padding: 6px 0; color: #6b7280; font-size: 13px; width: 140px;">Technician</td>
          <td style="padding: 6px 0; color: #111827; font-size: 13px; font-weight: 600;">${escapeHtml(technicianName)}</td>
        </tr>`
      : ''),
  ].join('');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 28px; border: 1px solid #ede9fe; border-radius: 16px; background: #ffffff;">
      <div style="text-align: center; margin-bottom: 18px;">
        <span style="display: inline-block; background: #f3e8ff; color: #7e22ce; font-size: 11px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; padding: 6px 14px; border-radius: 999px;">
          GRAPHIX STORE &bull; REPAIR NOTIFICATION
        </span>
      </div>
      <h2 style="color: #111827; text-align: center; margin: 0 0 10px; font-size: 22px;">${escapeHtml(statusHeadline)}</h2>
      <div style="text-align: center; margin-bottom: 20px;">
        <span style="display: inline-block; background: ${badgeStyle.bg}; color: ${badgeStyle.text}; border: 1px solid ${badgeStyle.border}; font-size: 12px; font-weight: 700; padding: 4px 12px; border-radius: 999px;">
          ${escapeHtml(badgeLabel)}
        </span>
      </div>
      <p style="color: #374151; font-size: 14px; line-height: 1.65; margin: 0 0 20px;">
        ${escapeHtml(cardBodyText)}
      </p>
      <div style="background: #faf5ff; border: 1px solid #ede9fe; border-radius: 12px; padding: 14px 18px; margin: 0 0 24px;">
        <table style="width: 100%; border-collapse: collapse;">
          ${summaryRows}
        </table>
      </div>
      <div style="text-align: center; margin: 24px 0;">
        <a href="${escapeHtml(monitoringLink)}" style="background-color: #7c3aed; color: #ffffff; padding: 12px 28px; text-decoration: none; border-radius: 10px; font-weight: bold; display: inline-block; font-size: 15px;">Track Live Progress</a>
      </div>
      <p style="color: #6b7280; font-size: 12px; text-align: center; margin: 0 0 6px;">Or open this link in your browser:</p>
      <p style="word-break: break-all; font-size: 12px; text-align: center; margin: 0 0 20px;">
        <a href="${escapeHtml(monitoringLink)}" style="color: #7c3aed;">${escapeHtml(monitoringLink)}</a>
      </p>
      <hr style="border: none; border-top: 1px solid #f3f4f6; margin: 20px 0;" />
      <p style="color: #9ca3af; text-align: center; font-size: 12px; margin: 0;">
        Thank you for choosing us!<br/>
        <strong style="color: #4b5563;">GraphiX Store &mdash; ${escapeHtml(branchName)} Branch</strong>
      </p>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: '"GraphiX Store" <' + process.env.GMAIL_USER + '>',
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
      from: '"GraphiX Store" <' + process.env.GMAIL_USER + '>',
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
      from: '"GraphiX Store" <' + process.env.GMAIL_USER + '>',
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
      from: '"GraphiX Store" <' + process.env.GMAIL_USER + '>',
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

