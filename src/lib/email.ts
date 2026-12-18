import "server-only";

import { NotificationStatus } from "@prisma/client";
import { db } from "@/lib/db";

export async function sendTransactionalEmail({
  userId,
  recipient,
  subject,
  body,
}: {
  userId?: string;
  recipient: string;
  subject: string;
  body: string;
}) {
  const notification = await db.notification.create({
    data: { userId, recipient, subject, body },
  });
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return notification;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: recipient, subject, text: body }),
    });
    if (!response.ok) {
      const errorText = (await response.text()).slice(0, 1000);
      return db.notification.update({
        where: { id: notification.id },
        data: {
          status: NotificationStatus.FAILED,
          attempts: 1,
          lastError: `Email provider returned ${response.status}: ${errorText}`,
        },
      });
    }
    return db.notification.update({
      where: { id: notification.id },
      data: { status: NotificationStatus.SENT, attempts: 1, sentAt: new Date() },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown email delivery error";
    return db.notification.update({
      where: { id: notification.id },
      data: { status: NotificationStatus.FAILED, attempts: 1, lastError: message.slice(0, 1000) },
    });
  }
}

export async function retryTransactionalEmail(notificationId: string) {
  const notification = await db.notification.findUniqueOrThrow({ where: { id: notificationId } });
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return notification;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: notification.recipient,
        subject: notification.subject,
        text: notification.body,
      }),
    });
    if (!response.ok) {
      const errorText = (await response.text()).slice(0, 1000);
      return db.notification.update({
        where: { id: notificationId },
        data: {
          status: NotificationStatus.FAILED,
          attempts: { increment: 1 },
          lastError: `Email provider returned ${response.status}: ${errorText}`,
        },
      });
    }
    return db.notification.update({
      where: { id: notificationId },
      data: {
        status: NotificationStatus.SENT,
        attempts: { increment: 1 },
        lastError: null,
        sentAt: new Date(),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown email delivery error";
    return db.notification.update({
      where: { id: notificationId },
      data: {
        status: NotificationStatus.FAILED,
        attempts: { increment: 1 },
        lastError: message.slice(0, 1000),
      },
    });
  }
}
