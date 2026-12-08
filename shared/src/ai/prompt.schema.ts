import { z } from 'zod';

const text = z.string().trim().min(1).max(2000);
export const promptTemplateSchema = z.object({
  schemaVersion: z.literal(1), templateVersion: z.string().regex(/^12a\.\d+$/),
  systemInstructions: z.array(text).min(4).max(20), taskInstructions: z.array(text).min(2).max(20),
  ethicalRestrictions: z.array(text).min(2).max(20), responseRequirements: z.array(text).min(2).max(20),
  languageInstructions: z.object({ ms: text, en: text, zh: text }).strict(),
  sectionDefinitions: z.array(z.object({ id: z.string().regex(/^(0[1-9]|1[0-5])$/), title: text }).strict()).length(15),
}).strict().superRefine((value, context) => {
  if (new Set(value.sectionDefinitions.map((section) => section.id)).size !== 15) context.addIssue({ code: z.ZodIssueCode.custom, message: 'Prompt sections must be unique' });
});
export type PromptTemplate = z.infer<typeof promptTemplateSchema>;
