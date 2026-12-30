import { z } from 'zod';

export const manualReceipt = z.strictObject({
  notes: z.string().trim().min(1).max(300),
  paymentId: z.string().trim().max(128),
});

export type ManualReceipt = z.infer<typeof manualReceipt>;
