import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .min(3, "Email is required.")
  .max(255)
  .email("Enter a valid email address.")
  .transform((v) => v.toLowerCase());

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(100, "Password is too long.");

export const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Please tell us your name (at least 2 characters).")
    .max(100, "Name is too long.")
    .regex(/^[\p{L}\p{M}'\- .]+$/u, "Name contains invalid characters."),
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required."),
});

export const productInputSchema = z.object({
  name: z.string().trim().min(2, "Product name is required.").max(120),
  description: z.string().trim().max(600).default(""),
  price: z.coerce.number().min(0.1, "Price must be greater than 0.").max(10000),
  imageUrl: z.string().trim().max(500).default(""),
  category: z.string().trim().min(2).max(40).default("Specialty"),
  isAvailable: z.boolean().default(true),
});

export const productPatchSchema = productInputSchema.partial();

export const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().uuid("Invalid product."),
        quantity: z.coerce.number().int().min(1).max(50),
      })
    )
    .min(1, "Your cart is empty.")
    .max(30, "Too many distinct items in one order."),
});

export const orderStatusPatchSchema = z.object({
  status: z.enum(["pending", "preparing", "ready", "completed", "cancelled"]),
});

export const trackOrderSchema = z.object({
  reference: z
    .string()
    .trim()
    .min(6, "Enter the tracking reference from your order confirmation.")
    .max(24),
});

export const adminUserPatchSchema = z.object({
  role: z.enum(["customer", "barista", "admin"]).optional(),
  isActive: z.boolean().optional(),
});

/** Formats a ZodError into a single readable message. */
export function firstZodMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid input.";
}

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: passwordSchema,
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    message: "The new password must be different from the current one.",
    path: ["newPassword"],
  });
