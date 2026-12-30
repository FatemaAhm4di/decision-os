
import { Prisma } from "@prisma/client";

type RecordDecisionHistoryInput = {
  decisionId: string;
  userId: string;
  action: string;
  description: string;
  metadata?: Prisma.InputJsonValue;
};

export async function recordDecisionHistory(
  tx: Prisma.TransactionClient,
  input: RecordDecisionHistoryInput
) {
  return tx.decisionHistory.create({
    data: {
      decisionId: input.decisionId,
      userId: input.userId,
      action: input.action,
      description: input.description,
      ...(input.metadata !== undefined
        ? { metadata: input.metadata }
        : {}),
    },
  });
}
