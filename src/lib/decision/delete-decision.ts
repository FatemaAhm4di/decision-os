
import { prisma } from "@/lib/prisma";

export async function deleteDecision(
  decisionId: string,
  userId: string
) {
  return prisma.$transaction(async (tx) => {
    const decision = await tx.decision.findFirst({
      where: {
        id: decisionId,
        userId,
      },
      select: {
        id: true,
      },
    });

    if (!decision) {
      return null;
    }

    return tx.decision.delete({
      where: {
        id: decision.id,
      },
    });
  });
}
