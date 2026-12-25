import { createHmac, timingSafeEqual } from "crypto";
import { z } from "zod";
import { env } from "../../config/env";
import { AppError } from "../../middleware/errorHandler";

export const vendorWebhookPayloadSchema = z.object({
  eventId: z.string().min(3),
  idempotencyKey: z.string().min(4),
  eventType: z.enum(["po.acknowledged", "shipment.dispatched", "invoice.submitted"]),
  poNumber: z.string().min(3),
  vendorCode: z.string().min(2),
});

export type VendorWebhookPayload = z.infer<typeof vendorWebhookPayloadSchema>;

export function signWebhookPayload(payload: unknown, secret: string = env.WEBHOOK_SECRET): string {
  const raw = typeof payload === "string" ? payload : JSON.stringify(payload);
  return createHmac("sha256", secret).update(raw, "utf8").digest("hex");
}

export function verifyWebhookSignature(
  payload: unknown,
  signature: string | undefined,
  secret: string = env.WEBHOOK_SECRET
): boolean {
  if (!signature) return false;
  const expected = signWebhookPayload(payload, secret);
  const a = Buffer.from(signature.trim(), "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

class VendorWebhookReceiver {
  private processedKeys = new Set<string>();
  private events: VendorWebhookPayload[] = [];

  receive(
    payload: VendorWebhookPayload,
    signature: string | undefined
  ): { deduplicated: boolean; event: VendorWebhookPayload } {
    if (!verifyWebhookSignature(payload, signature)) {
      throw new AppError(401, "INVALID_WEBHOOK_SIGNATURE", "Invalid HMAC-SHA256 webhook signature");
    }

    if (this.processedKeys.has(payload.idempotencyKey)) {
      return { deduplicated: true, event: payload };
    }

    this.processedKeys.add(payload.idempotencyKey);
    this.events.unshift(payload);
    return { deduplicated: false, event: payload };
  }

  listEvents(): VendorWebhookPayload[] {
    return [...this.events];
  }
}

export const vendorWebhookReceiver = new VendorWebhookReceiver();
