import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import { requireApiSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { recordDecisionHistory } from "@/lib/decision/record-decision-history";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type ScoreInput = {
  optionId: string;
  criterionId: string;
  value: number;
};

function isScoreInput(score: unknown): score is ScoreInput {
  if (typeof score !== "object" || score === null) {
    return false;
  }

  const item = score as Record<string, unknown>;

  return (
    typeof item.optionId === "string" &&
    item.optionId.trim().length > 0 &&
    typeof item.criterionId === "string" &&
    item.criterionId.trim().length > 0 &&
    typeof item.value === "number" &&
    Number.isFinite(item.value) &&
    item.value >= 0 &&
    item.value <= 10
  );
}

class ScoreValidationError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "ScoreValidationError";
  }
}

export async function POST(
  request: Request,
  { params }: RouteContext
) {
  try {
    const { session, response } = await requireApiSession();

    if (response) return response;

    const { id: decisionId } = await params;

    if (!decisionId?.trim()) {
      return NextResponse.json(
        { message: "Decision ID is required." },
        { status: 400 }
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Request body must contain valid JSON." },
        { status: 400 }
      );
    }

    if (!Array.isArray(body)) {
      return NextResponse.json(
        { message: "Scores must be an array." },
        { status: 400 }
      );
    }

    const scores: unknown[] = body;

    if (!scores.every(isScoreInput)) {
      return NextResponse.json(
        {
          message:
            "Each score must include valid optionId, criterionId, and a value between 0 and 10.",
        },
        { status: 400 }
      );
    }

    const changedScoreCount = await prisma.$transaction(
      async (tx) => {
        const decision = await tx.decision.findFirst({
          where: {
            id: decisionId,
            userId: session.user.id,
          },
          select: {
            options: {
              select: { id: true },
            },
            criteria: {
              select: { id: true },
            },
          },
        });

        if (!decision) {
          throw new ScoreValidationError(
            "Decision not found.",
            404
          );
        }

        if (
          decision.options.length === 0 ||
          decision.criteria.length === 0
        ) {
          throw new ScoreValidationError(
            "A decision must have at least one option and one criterion before scores can be saved.",
            400
          );
        }

        const expectedScoreCount =
          decision.options.length * decision.criteria.length;

        if (scores.length !== expectedScoreCount) {
          throw new ScoreValidationError(
            "A score is required for every option and criterion.",
            400
          );
        }

        const optionIds = new Set(
          decision.options.map((option) => option.id)
        );

        const criterionIds = new Set(
          decision.criteria.map((criterion) => criterion.id)
        );

        const uniqueKeys = new Set<string>();

        for (const score of scores) {
          if (
            !optionIds.has(score.optionId) ||
            !criterionIds.has(score.criterionId)
          ) {
            throw new ScoreValidationError(
              "One or more options or criteria do not belong to this decision.",
              400
            );
          }

          const key = JSON.stringify([
            score.optionId,
            score.criterionId,
          ]);

          if (uniqueKeys.has(key)) {
            throw new ScoreValidationError(
              "Duplicate option and criterion combinations are not allowed.",
              400
            );
          }

          uniqueKeys.add(key);
        }

        for (const option of decision.options) {
          for (const criterion of decision.criteria) {
            const key = JSON.stringify([
              option.id,
              criterion.id,
            ]);

            if (!uniqueKeys.has(key)) {
              throw new ScoreValidationError(
                "A score is required for every option and criterion.",
                400
              );
            }
          }
        }

        const existingScores = await tx.score.findMany({
          where: {
            option: {
              decisionId,
              decision: {
                userId: session.user.id,
              },
            },
          },
          select: {
            optionId: true,
            criterionId: true,
            value: true,
          },
        });

        const existingScoreMap = new Map(
          existingScores.map((score) => [
            JSON.stringify([
              score.optionId,
              score.criterionId,
            ]),
            score.value,
          ])
        );

        const changedScores = scores
          .filter((score) => {
            const key = JSON.stringify([
              score.optionId,
              score.criterionId,
            ]);

            return existingScoreMap.get(key) !== score.value;
          })
          .map((score) => ({
            optionId: score.optionId,
            criterionId: score.criterionId,
            from:
              existingScoreMap.get(
                JSON.stringify([
                  score.optionId,
                  score.criterionId,
                ])
              ) ?? null,
            to: score.value,
          }));

        await tx.score.deleteMany({
          where: {
            option: {
              decisionId,
              decision: {
                userId: session.user.id,
              },
            },
          },
        });

        await tx.score.createMany({
          data: scores.map((score) => ({
            value: score.value,
            optionId: score.optionId,
            criterionId: score.criterionId,
          })),
        });

        if (changedScores.length > 0) {
          await recordDecisionHistory(tx, {
            decisionId,
            userId: session.user.id,
            action: "SCORES_UPDATED",
            description: "Decision scores updated.",
            metadata: {
              changedCount: changedScores.length,
              changes: changedScores,
            },
          });
        }

        return changedScores.length;
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    return NextResponse.json(
      {
        message: "Scores saved successfully.",
        changedScoreCount,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof ScoreValidationError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status }
      );
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return NextResponse.json(
        {
          message:
            "The decision changed while scores were being saved. Please try again.",
        },
        { status: 409 }
      );
    }

    console.error("Failed to save scores:", error);

    return NextResponse.json(
      { message: "Failed to save scores." },
      { status: 500 }
    );
  }
}
