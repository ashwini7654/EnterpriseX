import { z } from "zod";
import { AppError } from "../../middleware/errorHandler";

export const sendEmailSchema = z.object({
  to: z.string().email("Valid recipient email is required"),
  subject: z.string().min(2, "Subject is required").max(200),
  body: z.string().min(2, "Email body is required").max(5000),
  simulateTransientFailureOnce: z.boolean().optional().default(false),
});

export type SendEmailInput = z.infer<typeof sendEmailSchema>;

export interface EmailDeliveryRecord {
  id: string;
  to: string;
  subject: string;
  status: "delivered" | "failed";
  attempts: number;
  timestamp: string;
}

class SandboxEmailAdapter {
  private deliveryLog: EmailDeliveryRecord[] = [];

  async send(
    input: SendEmailInput,
    options: { maxRetries?: number; timeoutMs?: number; baseDelayMs?: number } = {}
  ): Promise<EmailDeliveryRecord> {
    const maxRetries = options.maxRetries ?? 2;
    const timeoutMs = options.timeoutMs ?? 2000;
    const baseDelayMs = options.baseDelayMs ?? 10;

    let attempts = 0;
    let shouldFailFirst = input.simulateTransientFailureOnce;

    while (attempts <= maxRetries) {
      attempts += 1;
      try {
        await Promise.race([
          new Promise<void>((resolve, reject) => {
            if (shouldFailFirst) {
              shouldFailFirst = false;
              reject(new Error("Simulated SMTP 421 transient error"));
              return;
            }
            resolve();
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("EMAIL_TIMEOUT")), timeoutMs)
          ),
        ]);

        const record: EmailDeliveryRecord = {
          id: `eml-${Date.now()}-${this.deliveryLog.length + 1}`,
          to: input.to,
          subject: input.subject,
          status: "delivered",
          attempts,
          timestamp: new Date().toISOString(),
        };
        this.deliveryLog.unshift(record);
        return record;
      } catch {
        if (attempts <= maxRetries) {
          await new Promise((r) => setTimeout(r, baseDelayMs * Math.pow(2, attempts - 1)));
        }
      }
    }

    throw new AppError(502, "EMAIL_DELIVERY_FAILED", "Failed to deliver email after retries");
  }

  listLogs(): EmailDeliveryRecord[] {
    return [...this.deliveryLog];
  }
}

export const emailAdapter = new SandboxEmailAdapter();
