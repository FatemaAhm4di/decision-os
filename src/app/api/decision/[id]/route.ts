
import { NextResponse } from "next/server";

import { requireApiSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

import { deleteDecision } from "@/lib/decision/delete-decision";
import { getDecision } from "@/lib/decision/get-decision";
import { recordDecisionHistory } from "@/lib/decision/record-decision-history";
import {
  updateDecision,
  type UpdateDecisionInput,
} from "@/lib/decision/update-decision";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type DecisionStatus =
  | "DRAFT"
  | "IN_PROGRESS"
  | "COMPLETED";

function isClientValidationError(message: string) {
  return [
    "Invalid decision data",
    "Options must be an array",
    "Criteria must be an array",
    "Decision title is required",
    "At least one option is required",
    "Each option must have a name",
    "At least one criterion is required",
    "Each criterion must have a name",
    "Duplicate option IDs are not allowed",
    "Duplicate criterion IDs are not allowed",
    "Criteria weights must",
    "Each criterion weight",
  ].some((prefix) => message.startsWith(prefix));
}

function isDecisionStatus(value: unknown): value is DecisionStatus {
  return (
    value === "DRAFT" ||
    value === "IN_PROGRESS" ||
    value === "COMPLETED"
  );
}

export async function GET(
  _request: Request,
  { params }: RouteContext
) {
  try {
    const { session, response } = await requireApiSession();

    if (response) return response;

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { message: "Decision ID is required" },
        { status: 400 }
      );
    }

    const decision = await getDecision(id, session.user.id);

    if (!decision) {
      return NextResponse.json(
        { message: "Decision not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(decision);
  } catch (error) {
    console.error("Failed to fetch decision:", error);

    return NextResponse.json(
      { message: "Failed to fetch decision" },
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

    if (!id) {
      return NextResponse.json(
        { message: "Decision ID is required" },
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

    const decision = await updateDecision(
      id,
      session.user.id,
      body as UpdateDecisionInput
    );

    return NextResponse.json(decision);
  } catch (error) {
    console.error("Failed to update decision:", error);

    if (!(error instanceof Error)) {
      return NextResponse.json(
        { message: "Failed to update decision" },
        { status: 500 }
      );
    }

    if (error.message === "Decision not found") {
      return NextResponse.json(
        { message: "Decision not found" },
        { status: 404 }
      );
    }

    if (isClientValidationError(error.message)) {
      return NextResponse.json(
        { message: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { message: "Failed to update decision" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: RouteContext
) {
  try {
    const { session, response } = await requireApiSession();

    if (response) return response;

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { message: "Decision ID is required" },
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

    if (typeof body !== "object" || body === null) {
      return NextResponse.json(
        { message: "A valid status is required." },
        { status: 400 }
      );
    }

    if (!("status" in body) || !isDecisionStatus(body.status)) {
      return NextResponse.json(
        {
          message:
            "Status must be DRAFT, IN_PROGRESS, or COMPLETED.",
        },
        { status: 400 }
      );
    }

    const newStatus = body.status;

    const updated = await prisma.$transaction(async (tx) => {
      const existingDecision = await tx.decision.findFirst({
        where: {
          id,
          userId: session.user.id,
        },
        select: {
          id: true,
          status: true,
        },
      });

      if (!existingDecision) {
        return false;
      }

      if (existingDecision.status !== newStatus) {
        await tx.decision.update({
          where: {
            id: existingDecision.id,
          },
          data: {
            status: newStatus,
            isCompleted: newStatus === "COMPLETED",
          },
        });

        await recordDecisionHistory(tx, {
          decisionId: id,
          userId: session.user.id,
          action: "STATUS_CHANGED",
          description: `Decision status changed from ${existingDecision.status} to ${newStatus}.`,
          metadata: {
            from: existingDecision.status,
            to: newStatus,
          },
        });
      }

      return true;
    });

    if (!updated) {
      return NextResponse.json(
        { message: "Decision not found" },
        { status: 404 }
      );
    }

    const decision = await getDecision(id, session.user.id);

    if (!decision) {
      return NextResponse.json(
        { message: "Decision not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(decision);
  } catch (error) {
    console.error("Failed to update decision status:", error);

    return NextResponse.json(
      { message: "Failed to update decision status" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: RouteContext
) {
  try {
    const { session, response } = await requireApiSession();

    if (response) return response;

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { message: "Decision ID is required" },
        { status: 400 }
      );
    }

    const deletedDecision = await deleteDecision(
      id,
      session.user.id
    );

    if (!deletedDecision) {
      return NextResponse.json(
        { message: "Decision not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Decision deleted successfully",
    });
  } catch (error) {
    console.error("Failed to delete decision:", error);

    return NextResponse.json(
      { message: "Failed to delete decision" },
      { status: 500 }
    );
  }
}
