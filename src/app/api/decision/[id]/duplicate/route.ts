
import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";

import { requireApiSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(
  _request: Request,
  { params }: RouteContext
) {
  try {
    const { session, response } = await requireApiSession();

    if (response) return response;

    const { id } = await params;

    if (!id?.trim()) {
      return NextResponse.json(
        { error: "Decision ID is required." },
        { status: 400 }
      );
    }

    const decision = await prisma.decision.findFirst({
      where: {
        id,
        userId: session.user.id,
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

    if (!decision) {
      return NextResponse.json(
        { error: "Decision not found." },
        { status: 404 }
      );
    }

    const duplicatedDecision = await prisma.$transaction(
      async (tx: Prisma.TransactionClient) => {
        const newDecision = await tx.decision.create({
          data: {
            title: `${decision.title} (Copy)`,
            userId: session.user.id,
          },
        });

        const optionIdMap = new Map<string, string>();
        const criterionIdMap = new Map<string, string>();

        for (const option of decision.options) {
          const newOption = await tx.option.create({
            data: {
              name: option.name,
              decisionId: newDecision.id,
            },
          });

          optionIdMap.set(option.id, newOption.id);
        }

        for (const criterion of decision.criteria) {
          const newCriterion = await tx.criterion.create({
            data: {
              name: criterion.name,
              weight: criterion.weight,
              decisionId: newDecision.id,
            },
          });

          criterionIdMap.set(criterion.id, newCriterion.id);
        }

        const scores = decision.options.flatMap((option) =>
          option.scores.map((score) => {
            const newOptionId = optionIdMap.get(score.optionId);
            const newCriterionId = criterionIdMap.get(
              score.criterionId
            );

            if (!newOptionId || !newCriterionId) {
              throw new Error("Failed to map duplicated score.");
            }

            return {
              value: score.value,
              optionId: newOptionId,
              criterionId: newCriterionId,
            };
          })
        );

        if (scores.length > 0) {
          await tx.score.createMany({
            data: scores,
          });
        }

        return tx.decision.findUniqueOrThrow({
          where: { id: newDecision.id },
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
    );

    return NextResponse.json(
      { decision: duplicatedDecision },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to duplicate decision:", error);

    return NextResponse.json(
      { error: "Failed to duplicate decision." },
      { status: 500 }
    );
  }
}
