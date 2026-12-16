
import { Prisma } from "@prisma/client";

type OptionInput = {
  id: string;
  name: string;
};

type CriterionInput = {
  id: string;
  name: string;
  weight: number;
};

type UpdateDecisionInput = {
  title: string;
  options: OptionInput[];
  criteria: CriterionInput[];
};

type ExistingDecision = {
  options: {
    id: string;
    name: string;
  }[];

  criteria: {
    id: string;
    name: string;
    weight: number;
  }[];
};

export async function syncDecisionItems(
  tx: Prisma.TransactionClient,
  decisionId: string,
  existingDecision: ExistingDecision,
  data: UpdateDecisionInput
) {
  const existingOptionIds = new Set(
    existingDecision.options.map((option) => option.id)
  );

  const existingCriterionIds = new Set(
    existingDecision.criteria.map(
      (criterion) => criterion.id
    )
  );

  const incomingOptionIds = new Set<string>();
  const incomingCriterionIds = new Set<string>();

  for (const option of data.options) {
    const name = option.name.trim();

    if (existingOptionIds.has(option.id)) {
      incomingOptionIds.add(option.id);

      const result = await tx.option.updateMany({
        where: {
          id: option.id,
          decisionId,
        },
        data: {
          name,
        },
      });

      if (result.count !== 1) {
        throw new Error("Option not found in this decision");
      }

      continue;
    }

    await tx.option.create({
      data: {
        name,
        decisionId,
      },
    });
  }

  for (const option of existingDecision.options) {
    if (!incomingOptionIds.has(option.id)) {
      await tx.option.deleteMany({
        where: {
          id: option.id,
          decisionId,
        },
      });
    }
  }

  for (const criterion of data.criteria) {
    const name = criterion.name.trim();

    if (existingCriterionIds.has(criterion.id)) {
      incomingCriterionIds.add(criterion.id);

      const result = await tx.criterion.updateMany({
        where: {
          id: criterion.id,
          decisionId,
        },
        data: {
          name,
          weight: criterion.weight,
        },
      });

      if (result.count !== 1) {
        throw new Error("Criterion not found in this decision");
      }

      continue;
    }

    await tx.criterion.create({
      data: {
        name,
        weight: criterion.weight,
        decisionId,
      },
    });
  }

  for (const criterion of existingDecision.criteria) {
    if (!incomingCriterionIds.has(criterion.id)) {
      await tx.criterion.deleteMany({
        where: {
          id: criterion.id,
          decisionId,
        },
      });
    }
  }
}
