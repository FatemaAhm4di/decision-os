
import { prisma } from "@/lib/prisma";

export async function getDecision(
  decisionId: string,
  userId: string
) {
  return prisma.decision.findFirst({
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
}
