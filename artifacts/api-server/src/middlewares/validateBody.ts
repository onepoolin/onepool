import { type Request, type Response, type NextFunction } from "express";
import { z } from "zod";

export function validateBody<T extends z.ZodTypeAny>(schema: T) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({ error: "Invalid request body", details: result.error.issues });
      return;
    }
    req.body = result.data;
    next();
  };
}

// ── Wallet schemas ────────────────────────────────────────────────────────────

export const withdrawBodySchema = z.object({
  amountPaise: z.number().int().min(10000, "Minimum withdrawal is ₹100 (10000 paise)"),
  upiId: z.string().regex(/^[a-zA-Z0-9._-]{3,}@[a-zA-Z]{3,}$/, "Invalid UPI ID format"),
});

export const depositBodySchema = z.object({
  amountPaise: z.number().int().min(100, "Minimum deposit is ₹1 (100 paise)"),
  upiId: z.string().optional(),
});

export const topupOrderBodySchema = z.object({
  amountPaise: z.number().int().min(100, "Minimum top-up is ₹1 (100 paise)"),
});

// ── Subscription / payment schemas ───────────────────────────────────────────

export const createOrderBodySchema = z.object({
  planId: z.string().min(1),
});

export const payWithWalletBodySchema = z.object({
  planId: z.string().min(1),
});

export const paymentVerifyBodySchema = z.object({
  order_id: z.string().min(1),
  payment_id: z.string().min(1),
  signature: z.string().min(1).optional(),
});

// ── KYC schema ────────────────────────────────────────────────────────────────

export const kycSubmitBodySchema = z.object({
  fullName: z.string().min(2).max(200),
  panNumber: z.string().regex(/^[A-Za-z]{5}[0-9]{4}[A-Za-z]$/, "Invalid PAN format (e.g. ABCDE1234F)"),
  aadhaarNumber: z.string().regex(/^\d{12}$|^[\d ]{14}$/, "Aadhaar must be 12 digits"),
  aadhaarFrontUrl: z.string().startsWith("/objects/"),
  aadhaarBackUrl: z.string().startsWith("/objects/"),
  panUrl: z.string().startsWith("/objects/"),
});

// ── Games schemas ─────────────────────────────────────────────────────────────

export const quizBodySchema = z.object({
  questionId: z.number().int().min(0),
  answer: z.number().int().min(0),
});

export const guessBodySchema = z.object({
  number: z.number().int().min(1).max(9),
});

export const wordBodySchema = z.object({
  answer: z.string().min(1).max(50),
});

export const mathBodySchema = z.object({
  answer: z.number().int(),
});

export const wordleBodySchema = z.object({
  guess: z.string().length(5),
});

export const holBodySchema = z.object({
  guesses: z.array(z.enum(["higher", "lower"])).min(1).max(10),
});

export const memoryBodySchema = z.object({
  completed: z.boolean(),
});

export const referralApplyBodySchema = z.object({
  code: z.string().min(1).max(30),
});

// ── Social task schemas ───────────────────────────────────────────────────────

const SOCIAL_TASK_TYPES = [
  "whatsapp_share",
  "facebook_share",
  "instagram_share",
  "brand_promo",
] as const;

export const socialTaskClaimBodySchema = z.object({
  taskType: z.enum(SOCIAL_TASK_TYPES),
});

export const adminCreateTaskBodySchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  url: z.string().url(),
  icon: z.string().max(10).optional(),
  rewardTickets: z.number().int().min(1).max(100).optional(),
  isActive: z.boolean().optional(),
  displayOrder: z.number().int().min(0).optional(),
});

export const adminPatchTaskBodySchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(1000).optional(),
  url: z.string().url().optional(),
  icon: z.string().max(10).optional(),
  rewardTickets: z.number().int().min(1).max(100).optional(),
  isActive: z.boolean().optional(),
  displayOrder: z.number().int().min(0).optional(),
});

// ── User profile schema ───────────────────────────────────────────────────────

export const updateProfileBodySchema = z.object({
  name: z.string().min(1).max(200).optional(),
  phone: z.string().regex(/^\+?[0-9]{7,15}$/).optional(),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  city: z.string().min(1).max(100).optional(),
  state: z.string().min(1).max(100).optional(),
  onboardingCompleted: z.boolean().optional(),
});
