import { NextRequest, NextResponse } from "next/server";
import { getMobileUserId } from "@/src/lib/mobile-auth";
import { prisma } from "@/src/lib/prisma";

export async function GET(req: NextRequest) {
  const userId = await getMobileUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const now = new Date();
    const activeSubscription = await prisma.subscription.findFirst({
      where: {
        userId,
        status: { in: ["ACTIVE", "TRIALING"] },
        startDate: { lte: now },
        OR: [{ endDate: null }, { endDate: { gte: now } }],
      },
      include: { plan: true },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      user,
      activeSubscription: activeSubscription
        ? {
            plan: activeSubscription.plan,
            expiresAt: activeSubscription.endDate?.toISOString() ?? null,
          }
        : null,
      stats: null, // İleride eklenebilir
    });
  } catch (err) {
    console.error("[dashboard] error:", err);
    return NextResponse.json({ error: "Sunucu hatası" }, { status: 500 });
  }
}
