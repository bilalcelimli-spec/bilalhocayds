import { readFile } from "node:fs/promises";

import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/src/auth";
import { resolveExamAssetPath } from "@/src/lib/exam-asset-storage";
import { prisma } from "@/src/lib/prisma";

export const dynamic = "force-dynamic";

// Sınav PDF'leri cevap anahtarı içerebilir; yalnızca adminler indirebilir.
export async function GET(_request: Request, context: { params: Promise<{ assetId: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { assetId } = await context.params;
  const asset = await prisma.examAsset.findUnique({
    where: { id: assetId },
    select: { storageKey: true, mimeType: true, originalFileName: true },
  });

  if (!asset) {
    return NextResponse.json({ error: "Bulunamadı" }, { status: 404 });
  }

  try {
    const file = await readFile(resolveExamAssetPath(asset.storageKey));
    const fileName = (asset.originalFileName ?? "exam.pdf").replace(/[^\w.\-]+/g, "_");
    return new NextResponse(new Uint8Array(file), {
      headers: {
        "Content-Type": asset.mimeType ?? "application/pdf",
        "Content-Disposition": `inline; filename="${fileName}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Dosya sunucuda bulunamadı (geçici disk temizlenmiş olabilir)." },
      { status: 404 },
    );
  }
}
