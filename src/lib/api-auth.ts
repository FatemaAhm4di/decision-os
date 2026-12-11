
import { NextResponse } from "next/server";

import { getSession } from "@/lib/auth-server";

export async function requireApiSession() {
  const session = await getSession();

  if (!session) {
    return {
      session: null,
      response: NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 }
      ),
    };
  }

  return {
    session,
    response: null,
  };
}
