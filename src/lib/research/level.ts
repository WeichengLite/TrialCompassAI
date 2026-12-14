import { z } from "zod";

export const levelSchema = z.enum(["low", "intermediate", "high"]);
export type Level = z.infer<typeof levelSchema>;
