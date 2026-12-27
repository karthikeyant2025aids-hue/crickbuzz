import { z } from 'zod';

export const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60, 'Name is too long'),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long')
    .regex(/[A-Za-z]/, 'Password must contain a letter')
    .regex(/[0-9]/, 'Password must contain a number'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const predictionBucketSchema = z.enum(['0-5', '6-10', '11+']);

export const createPredictionSchema = z.object({
  innings: z.number().int().min(1).max(4),
  over: z.number().int().min(0).max(50),
  bucket: predictionBucketSchema,
});

export const createChatSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(300, 'Message cannot exceed 300 characters'),
});

export const createReactionSchema = z.object({
  eventId: z.string().trim().min(1).max(120),
  reactionType: z.enum(['six', 'wicket', 'great_shot', 'clap', 'fire', 'heart']),
});

export const askMatchSchema = z.object({
  question: z
    .string()
    .trim()
    .min(2, 'Please enter a question')
    .max(300, 'Question cannot exceed 300 characters'),
});

export const simulateActionSchema = z.object({
  action: z.enum(['start', 'pause', 'resume', 'status']),
  intervalMs: z.number().int().min(500).max(60000).optional(),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  avatar: z.string().trim().max(300).optional(),
  notificationPreferences: z
    .object({
      matchStart: z.boolean().optional(),
      wickets: z.boolean().optional(),
      boundaries: z.boolean().optional(),
      inningsBreak: z.boolean().optional(),
      matchResult: z.boolean().optional(),
      predictions: z.boolean().optional(),
      achievements: z.boolean().optional(),
    })
    .optional(),
});

export const favouriteTeamSchema = z.object({
  teamId: z.string().trim().min(1).max(80),
});

export const adminModerateChatSchema = z.object({
  action: z.enum(['approve', 'remove']),
  reason: z.string().trim().max(200).optional(),
});

export const adminMuteUserSchema = z.object({
  muted: z.boolean(),
  durationMinutes: z.number().int().min(1).max(10080).optional(),
  reason: z.string().trim().max(200).optional(),
});

const httpsUrlSchema = z
  .string()
  .trim()
  .url('Enter a valid URL')
  .refine((value) => {
    try {
      return new URL(value).protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Only https:// URLs are allowed');

export const matchVideoTypeSchema = z.enum(['live', 'full_replay', 'highlights']);

export const createMatchVideoSchema = z
  .object({
    broadcasterName: z.string().trim().min(2).max(80),
    title: z.string().trim().max(120).optional(),
    videoType: matchVideoTypeSchema,
    watchUrl: httpsUrlSchema,
    embedUrl: httpsUrlSchema.nullable().optional(),
    embedAuthorized: z.boolean().default(false),
    regions: z
      .array(
        z
          .string()
          .trim()
          .toUpperCase()
          .regex(/^(GLOBAL|[A-Z]{2})$/, 'Use GLOBAL or 2-letter ISO country code')
      )
      .min(1, 'Specify at least one region')
      .max(50),
    subscriptionRequired: z.boolean().default(false),
    authNote: z.string().trim().max(240).optional(),
    verified: z.boolean().default(true),
  })
  .refine(
    (data) => (data.embedAuthorized ? Boolean(data.embedUrl) : !data.embedUrl),
    {
      message: 'embedUrl is required when embedAuthorized is true and must be omitted otherwise',
      path: ['embedUrl'],
    }
  );

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreatePredictionInput = z.infer<typeof createPredictionSchema>;
export type CreateChatInput = z.infer<typeof createChatSchema>;
export type CreateReactionInput = z.infer<typeof createReactionSchema>;
export type AskMatchInput = z.infer<typeof askMatchSchema>;
export type SimulateActionInput = z.infer<typeof simulateActionSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type CreateMatchVideoInput = z.infer<typeof createMatchVideoSchema>;
