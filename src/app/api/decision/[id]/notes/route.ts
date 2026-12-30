
import { NextResponse } from "next/server";

import { requireApiSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { recordDecisionHistory } from "@/lib/decision/record-decision-history";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(
  _request: Request,
  { params }: RouteContext
) {
  try {
    const { session, response } = await requireApiSession();

    if (response) return response;

    const { id } = await params;

    if (!id?.trim()) {
      return NextResponse.json(
        { message: "Decision ID is required." },
        { status: 400 }
      );
    }

    const decision = await prisma.decision.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
      select: {
        id: true,
        notes: true,
      },
    });

    if (!decision) {
      return NextResponse.json(
        { message: "Decision not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      notes: decision.notes,
    });
  } catch (error) {
    console.error("Failed to fetch decision notes:", error);

    return NextResponse.json(
      { message: "Failed to fetch decision notes." },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: RouteContext
) {
  try {
    const { session, response } = await requireApiSession();

    if (response) return response;

    const { id } = await params;

    if (!id?.trim()) {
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

    if (
      typeof body !== "object" ||
      body === null ||
      !("notes" in body) ||
      typeof body.notes !== "string"
    ) {
      return NextResponse.json(
        { message: "Notes must be a valid string." },
        { status: 400 }
      );
    }

    if (body.notes.length > 10000) {
      return NextResponse.json(
        {
          message: "Notes cannot exceed 10,000 characters.",
        },
        { status: 400 }
      );
    }

    const decision = await prisma.$transaction(async (tx) => {
      const existingDecision = await tx.decision.findFirst({
        where: {
          id,
          userId: session.user.id,
        },
        select: {
          id: true,
          notes: true,
        },
      });

      if (!existingDecision) {
        return null;
      }

      if (existingDecision.notes !== body.notes) {
        const updateResult = await tx.decision.updateMany({
          where: {
            id,
            userId: session.user.id,
          },
          data: {
            notes: body.notes as string,
          },
        });

        if (updateResult.count !== 1) {
          return null;
        }

        await recordDecisionHistory(tx, {
          decisionId: id,
          userId: session.user.id,
          action: "NOTES_UPDATED",
          description: "Decision notes updated.",
          metadata: {
            changed: true,
          },
        });
      }

      return tx.decision.findFirst({
        where: {
          id,
          userId: session.user.id,
        },
        select: {
          id: true,
          notes: true,
          updatedAt: true,
        },
      });
    });

    if (!decision) {
      return NextResponse.json(
        { message: "Decision not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(decision);
  } catch (error) {
    console.error("Failed to save decision notes:", error);

    return NextResponse.json(
      { message: "Failed to save decision notes." },
      { status: 500 }
    );
  }
}

