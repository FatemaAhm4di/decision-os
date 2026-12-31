
import { NextResponse } from "next/server";

import { requireApiSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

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

    if (!id) {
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
      },
    });

    if (!decision) {
      return NextResponse.json(
        { message: "Decision not found." },
        { status: 404 }
      );
    }

    const history = await prisma.decisionHistory.findMany({
      where: {
        decisionId: decision.id,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 100,
      select: {
        id: true,
        action: true,
        description: true,
        metadata: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return NextResponse.json({
      history,
      total: history.length,
    });
  } catch (error) {
    console.error("Failed to fetch decision history:", error);

    return NextResponse.json(
      { message: "Failed to fetch decision history." },
      { status: 500 }
    );
  }
}
