import "server-only";
import { z } from "zod";

const trimmedString = (max: number) => z.string().trim().min(1).max(max);
const optionalTrimmedString = (max: number) => z.string().trim().max(max).optional().default("");

export const contactMessageSchema = z.object({
  name: trimmedString(80),
  email: z.string().trim().email().max(120).optional().or(z.literal("")).default(""),
  phone: z.string().trim().regex(/^[0-9+\-\s()]{7,20}$/).optional().or(z.literal("")).default(""),
  orderNo: optionalTrimmedString(60),
  message: trimmedString(2000),
}).refine((value) => Boolean(value.email || value.phone), {
  message: "Either email or phone is required.",
  path: ["email"],
});

export const checkoutVerificationSendSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(120),
  phone: z.string().trim().transform((value) => value.replace(/\D/g, "")),
});

export const checkoutVerificationVerifySchema = z.object({
  challengeToken: trimmedString(2048),
  otp: z.string().trim().regex(/^\d{6}$/),
});

const checkoutAddressSchema = z.object({
  line1: trimmedString(180),
  line2: z.string().trim().max(180).optional().default(""),
  city: trimmedString(80),
  state: trimmedString(80),
  pincode: z.string().trim().regex(/^[1-9]\d{5}$/),
  country: z.string().trim().max(80).optional().default("India"),
});

const checkoutItemSchema = z.object({
  id: trimmedString(120),
  name: trimmedString(200),
  quantity: z.coerce.number().int().positive().max(20),
  price: z.coerce.number().nonnegative().max(1000000),
  selectedSize: z.string().trim().max(40).optional(),
  imageUrl: z.string().trim().max(1000).optional().or(z.literal("")),
  images: z.array(z.string().trim().max(1000)).max(12).optional(),
  stock: z.coerce.number().int().nonnegative().optional(),
  sizeStock: z.record(z.string(), z.coerce.number().int().nonnegative()).optional(),
  category: z.string().trim().max(80).optional(),
  kidsGender: z.enum(["boys", "girls"]).optional(),
  material: z.string().trim().max(80).optional(),
  color: z.string().trim().max(80).optional(),
  fit: z.string().trim().max(80).optional(),
  occasion: z.string().trim().max(80).optional(),
  weight_kg: z.coerce.number().positive().max(50).optional(),
  weightKg: z.coerce.number().positive().max(50).optional(),
  weight_grams: z.coerce.number().positive().max(50000).optional(),
  weightGrams: z.coerce.number().positive().max(50000).optional(),
});

export const checkoutOrderSchema = z.object({
  customerName: trimmedString(120),
  customerEmail: z.string().trim().toLowerCase().email().max(120),
  customerPhone: z.string().trim().regex(/^[6-9]\d{9}$/),
  address: z.string().trim().max(500).optional(),
  shippingAddress: checkoutAddressSchema,
  paymentMethod: z.enum(["prepaid", "cod"]),
  payment: z.unknown().optional(),
  checkoutVerificationToken: trimmedString(2048),
  items: z.array(checkoutItemSchema).min(1).max(50),
  total: z.coerce.number().nonnegative().max(10000000),
});

export const createRazorpayOrderSchema = z.object({
  amount: z.coerce.number().int().min(100).max(100000000),
  currency: z.string().trim().toUpperCase().length(3).default("INR"),
  receipt: z.string().trim().max(80).optional(),
  order: checkoutOrderSchema,
});

export const verifyRazorpayPaymentSchema = z.object({
  razorpay_order_id: trimmedString(120),
  razorpay_payment_id: trimmedString(120),
  razorpay_signature: z.string().trim().regex(/^[a-f0-9]{64}$/i),
  order: checkoutOrderSchema.optional(),
});

export function validationErrorResponse(error: z.ZodError) {
  return {
    error: "Invalid request body.",
    issues: error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    })),
  };
}
