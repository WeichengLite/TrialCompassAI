import { z } from "zod";
import { idSchema } from "@/lib/evidence/record";
import type { Attribute } from "./schema";

/**
 * Declarative conditions shared by expansion rules, stratification rules and
 * modifier caps. "missing" is a real state: a value that was not measured is
 * never treated as low, and never as normal.
 */
export const conditionLevelSchema = z.enum(["low", "intermediate", "high", "missing"]);
export type ConditionLevel = z.infer<typeof conditionLevelSchema>;

const simpleConditionSchema = z.union([
  z.object({ attributeId: idSchema, equals: z.string().min(1) }).strict(),
  z.object({ attributeId: idSchema, levels: z.array(conditionLevelSchema).min(1) }).strict(),
  z.object({ attributeId: idSchema, missing: z.boolean() }).strict(),
]);

export const conditionSchema = z.union([
  simpleConditionSchema,
  z.object({ anyOf: z.array(simpleConditionSchema).min(2) }).strict(),
]);

export type SimpleCondition = z.infer<typeof simpleConditionSchema>;
export type Condition = z.infer<typeof conditionSchema>;

/** Attribute ids that a condition looks at. */
export function conditionAttributeIds(condition: Condition): string[] {
  return "anyOf" in condition
    ? condition.anyOf.map((c) => c.attributeId)
    : [condition.attributeId];
}

export function findConditionIssues(
  attributes: Attribute[],
  where: string,
  condition: Condition,
): string[] {
  if ("anyOf" in condition) {
    return condition.anyOf.flatMap((c) => findConditionIssues(attributes, where, c));
  }
  const attribute = attributes.find((a) => a.id === condition.attributeId);
  if (!attribute) return [`${where} references unknown attribute "${condition.attributeId}"`];
  if ("equals" in condition) {
    if (attribute.kind !== "categorical" || !attribute.options.some((o) => o.value === condition.equals)) {
      return [`${where} has invalid equals condition on "${attribute.id}"`];
    }
  } else if ("levels" in condition && attribute.kind !== "index") {
    return [`${where} uses levels on non-index attribute "${attribute.id}"`];
  }
  return [];
}