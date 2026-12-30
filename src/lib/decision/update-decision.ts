
import { prisma } from "@/lib/prisma";

import { validateCriteriaWeights } from "@/lib/validation/decision";

import { recordDecisionHistory } from "./record-decision-history";
import { syncDecisionItems } from "./sync-decision-items";

export type OptionInput = {
  id: string;
  name: string;
};

export type CriterionInput = {
  id: string;
  name: string;
  weight: number;
};

export type UpdateDecisionInput = {
  title: string;
  options: OptionInput[];
  criteria: CriterionInput[];
};

function validateUpdateInput(data: UpdateDecisionInput) {
  if (
    !data ||
    typeof data !== "object" ||
    typeof data.title !== "string"
  ) {
    throw new Error("Invalid decision data");
  }

  if (!Array.isArray(data.options)) {
    throw new Error("Options must be an array");
  }

  if (!Array.isArray(data.criteria)) {
    throw new Error("Criteria must be an array");
  }

  const title = data.title.trim();

  if (!title) {
    throw new Error("Decision title is required");
  }

  const options = data.options.map((option) => {
    if (
      !option ||
      typeof option.id !== "string" ||
      typeof option.name !== "string"
    ) {
      throw new Error("Invalid option data");
    }

    return {
      id: option.id,
      name: option.name.trim(),
    };
  });

  const criteria = data.criteria.map((criterion) => {
    if (
      !criterion ||
      typeof criterion.id !== "string" ||
      typeof criterion.name !== "string" ||
      typeof criterion.weight !== "number"
    ) {
      throw new Error("Invalid criterion data");
    }

    return {
      id: criterion.id,
      name: criterion.name.trim(),
      weight: criterion.weight,
    };
  });

  if (options.length === 0) {
    throw new Error("At least one option is required");
  }

  if (options.some((option) => !option.name)) {
    throw new Error("Each option must have a name");
  }

  if (criteria.length === 0) {
    throw new Error("At least one criterion is required");
  }

  if (criteria.some((criterion) => !criterion.name)) {
    throw new Error("Each criterion must have a name");
  }

  const optionIds = options.map((option) => option.id);
  const criterionIds = criteria.map((criterion) => criterion.id);

  if (new Set(optionIds).size !== optionIds.length) {
    throw new Error("Duplicate option IDs are not allowed");
  }

  if (new Set(criterionIds).size !== criterionIds.length) {
    throw new Error("Duplicate criterion IDs are not allowed");
  }

  validateCriteriaWeights(criteria);

  return {
    title,
    options,
    criteria,
  };
}

export async function updateDecision(
  decisionId: string,
  userId: string,
  data: UpdateDecisionInput
) {
  const validatedData = validateUpdateInput(data);

  return prisma.$transaction(async (tx) => {
    const existingDecision = await tx.decision.findFirst({
      where: {
        id: decisionId,
        userId,
      },
      include: {
        options: true,
        criteria: true,
      },
    });

    if (!existingDecision) {
      throw new Error("Decision not found");
    }

    const existingOptions = new Map(
      existingDecision.options.map((option) => [
        option.id,
        option,
      ])
    );

    const existingCriteria = new Map(
      existingDecision.criteria.map((criterion) => [
        criterion.id,
        criterion,
      ])
    );

    const incomingOptionIds = new Set(
      validatedData.options
        .filter((option) => existingOptions.has(option.id))
        .map((option) => option.id)
    );

    const incomingCriterionIds = new Set(
      validatedData.criteria
        .filter((criterion) => existingCriteria.has(criterion.id))
        .map((criterion) => criterion.id)
    );

    const titleChanged =
      existingDecision.title !== validatedData.title;

    const optionChanges = {
      added: validatedData.options
        .filter((option) => !existingOptions.has(option.id))
        .map((option) => ({
          name: option.name,
        })),

      removed: existingDecision.options
        .filter((option) => !incomingOptionIds.has(option.id))
        .map((option) => ({
          id: option.id,
          name: option.name,
        })),

      renamed: validatedData.options
        .filter((option) => {
          const existing = existingOptions.get(option.id);

          return existing && existing.name !== option.name;
        })
        .map((option) => ({
          id: option.id,
          from: existingOptions.get(option.id)!.name,
          to: option.name,
        })),
    };

    const criterionChanges = {
      added: validatedData.criteria
        .filter(
          (criterion) => !existingCriteria.has(criterion.id)
        )
        .map((criterion) => ({
          name: criterion.name,
          weight: criterion.weight,
        })),

      removed: existingDecision.criteria
        .filter(
          (criterion) => !incomingCriterionIds.has(criterion.id)
        )
        .map((criterion) => ({
          id: criterion.id,
          name: criterion.name,
          weight: criterion.weight,
        })),

      renamed: validatedData.criteria
        .filter((criterion) => {
          const existing = existingCriteria.get(criterion.id);

          return existing && existing.name !== criterion.name;
        })
        .map((criterion) => ({
          id: criterion.id,
          from: existingCriteria.get(criterion.id)!.name,
          to: criterion.name,
        })),

      weightChanged: validatedData.criteria
        .filter((criterion) => {
          const existing = existingCriteria.get(criterion.id);

          return (
            existing && existing.weight !== criterion.weight
          );
        })
        .map((criterion) => ({
          id: criterion.id,
          name: criterion.name,
          from: existingCriteria.get(criterion.id)!.weight,
          to: criterion.weight,
        })),
    };

    const hasChanges =
      titleChanged ||
      optionChanges.added.length > 0 ||
      optionChanges.removed.length > 0 ||
      optionChanges.renamed.length > 0 ||
      criterionChanges.added.length > 0 ||
      criterionChanges.removed.length > 0 ||
      criterionChanges.renamed.length > 0 ||
      criterionChanges.weightChanged.length > 0;

    const updateResult = await tx.decision.updateMany({
      where: {
        id: decisionId,
        userId,
      },
      data: {
        title: validatedData.title,
      },
    });

    if (updateResult.count !== 1) {
      throw new Error("Decision not found");
    }

    await syncDecisionItems(
      tx,
      decisionId,
      existingDecision,
      validatedData
    );

    if (hasChanges) {
      await recordDecisionHistory(tx, {
        decisionId,
        userId,
        action: "UPDATED",
        description: "Decision details updated.",
        metadata: {
          title: titleChanged
            ? {
                from: existingDecision.title,
                to: validatedData.title,
              }
            : null,
          options: optionChanges,
          criteria: criterionChanges,
        },
      });
    }

    return tx.decision.findFirstOrThrow({
      where: {
        id: decisionId,
        userId,
      },
      include: {
        options: {
          include: {
            scores: true,
          },
        },
        criteria: true,
      },
    });
  });
}
