import type { UserDocument } from "../models/User.js";
import { searchResultCount, trashMatchingMessages } from "./gmail.service.js";

export const cleanupCategoryValues = ["promotions", "social", "updates", "forums", "spam"] as const;
export type CleanupCategory = (typeof cleanupCategoryValues)[number];

export const defaultCleanupCategories: CleanupCategory[] = ["promotions", "social", "updates", "spam"];

const cleanupCategoryTargets = {
  promotions: { label: "Promotions", labelIds: ["CATEGORY_PROMOTIONS"], includeSpamTrash: false },
  social: { label: "Social", labelIds: ["CATEGORY_SOCIAL"], includeSpamTrash: false },
  updates: { label: "Updates", labelIds: ["CATEGORY_UPDATES"], includeSpamTrash: false },
  forums: { label: "Forums", labelIds: ["CATEGORY_FORUMS"], includeSpamTrash: false },
  spam: { label: "Spam", labelIds: ["SPAM"], includeSpamTrash: true }
} satisfies Record<CleanupCategory, { label: string; labelIds: string[]; includeSpamTrash: boolean }>;

export type CategoryCleanupResult = {
  dryRun: boolean;
  categories: Array<{
    category: CleanupCategory;
    label: string;
    matched: number;
    affected: number;
    errors: string[];
  }>;
  candidateCount: number;
  affected: number;
  errors: string[];
};

export async function cleanupCategoryMail(
  user: UserDocument,
  input: { dryRun: boolean; categories?: CleanupCategory[] }
): Promise<CategoryCleanupResult> {
  const categories = [...new Set(input.categories?.length ? input.categories : defaultCleanupCategories)];
  const results: CategoryCleanupResult["categories"] = [];

  for (const category of categories) {
    const target = cleanupCategoryTargets[category];
    const query = "-in:trash";

    if (input.dryRun) {
      const matched = await searchResultCount(user, {
        q: query,
        labelIds: target.labelIds,
        includeSpamTrash: target.includeSpamTrash
      });
      results.push({ category, label: target.label, matched, affected: 0, errors: [] });
      continue;
    }

    const result = await trashMatchingMessages(user, {
      q: query,
      labelIds: target.labelIds,
      includeSpamTrash: target.includeSpamTrash,
      pageSize: 500
    });
    results.push({
      category,
      label: target.label,
      matched: result.requested,
      affected: result.affected,
      errors: result.errors
    });
  }

  return {
    dryRun: input.dryRun,
    categories: results,
    candidateCount: results.reduce((total, item) => total + item.matched, 0),
    affected: results.reduce((total, item) => total + item.affected, 0),
    errors: results.flatMap((item) => item.errors)
  };
}
