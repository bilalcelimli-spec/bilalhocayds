import { DailyContentModule } from "@prisma/client";
import { jwtVerify } from "jose";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/src/auth";
import { buildAiApiResponse, inferFallbackReasonFromModel } from "@/src/lib/ai-api-response";
import {
  assessGrammarModuleQuality,
  assessReadingModuleQuality,
  assessVocabularyModuleQuality,
} from "@/src/lib/ai-quality";
import { prisma } from "@/src/lib/prisma";
import { isRateLimited } from "@/src/lib/rate-limit";
import { canAccessDailyContentModule, getOrCreateStudentDailyContent } from "@/src/lib/student-daily-content";

/**
 * Günlük AI içerik uç noktaları (web + mobil) için ortak katman.
 *
 * - Kimlik doğrulama zorunlu; kullanıcı her istekte veritabanından doğrulanır
 *   (silinmiş kullanıcının token'ı çalışmaz).
 * - Paket/manuel erişimi olmayan öğrenciler 403 alır.
 * - Kullanıcı başına hız sınırı uygulanır.
 * - Her istekte AI çağrılmaz: öğrencinin o güne ait, veritabanında saklanan
 *   içeriği döner (gün içinde yalnızca ilk istek üretim yapar).
 */

const REQUESTS_PER_MINUTE = 20;

type AiUser = { id: string; role: string };

function getMobileJwtSecret() {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET is not set");
  return new TextEncoder().encode(secret);
}

async function loadUser(userId: string | null | undefined): Promise<AiUser | null> {
  if (!userId) return null;
  return prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true } });
}

export async function resolveWebAiUser() {
  const session = await getServerSession(authOptions);
  return loadUser(session?.user?.id);
}

export async function resolveMobileAiUser(request: Request) {
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return null;

  try {
    const { payload } = await jwtVerify(auth.slice(7), getMobileJwtSecret());
    return loadUser(typeof payload.sub === "string" ? payload.sub : null);
  } catch {
    return null;
  }
}

async function loadDailyContentForUser(user: AiUser | null, moduleKey: DailyContentModule) {
  if (!user) {
    return { response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) } as const;
  }

  if (isRateLimited(`ai-daily:${user.id}`, REQUESTS_PER_MINUTE, 60_000)) {
    return {
      response: NextResponse.json(
        { error: "Çok fazla istek. Lütfen bir dakika sonra tekrar deneyin." },
        { status: 429 },
      ),
    } as const;
  }

  if (!(await canAccessDailyContentModule(user.id, user.role, moduleKey))) {
    return {
      response: NextResponse.json({ error: "Bu içerik için paket erişimin bulunmuyor." }, { status: 403 }),
    } as const;
  }

  const data = await getOrCreateStudentDailyContent(user.id, moduleKey);
  return { data } as const;
}

function assessQuality(moduleKey: DailyContentModule, data: unknown) {
  if (moduleKey === DailyContentModule.READING) {
    return assessReadingModuleQuality(data as Parameters<typeof assessReadingModuleQuality>[0]);
  }
  if (moduleKey === DailyContentModule.VOCABULARY) {
    return assessVocabularyModuleQuality(data as Parameters<typeof assessVocabularyModuleQuality>[0]);
  }
  return assessGrammarModuleQuality(data as Parameters<typeof assessGrammarModuleQuality>[0]);
}

/** Web uç noktaları: mevcut `buildAiApiResponse` zarfıyla döner. */
export function createWebDailyContentHandler(moduleKey: DailyContentModule) {
  return async function GET() {
    try {
      const result = await loadDailyContentForUser(await resolveWebAiUser(), moduleKey);
      if ("response" in result) return result.response;

      const data = result.data;
      const model = String((data as { model?: unknown }).model ?? "");
      const quality = assessQuality(moduleKey, data);
      const modelFallback = model.includes("local");

      return NextResponse.json(
        buildAiApiResponse({
          data,
          ai: {
            model,
            providerAvailable: !modelFallback,
            traceId: null,
            latencyMs: null,
            attempts: null,
            usedFallback: modelFallback || !quality.passed,
            fallbackReason: modelFallback
              ? inferFallbackReasonFromModel(model)
              : !quality.passed
                ? "quality_threshold_not_met"
                : null,
            errorType: null,
            qualityScore: quality.qualityScore,
            qualityChecks: quality.qualityChecks,
          },
        }),
      );
    } catch (error) {
      console.error(`[api/ai/${moduleKey.toLowerCase()}] error`, error);
      return NextResponse.json({ error: "Sunucu hatası" }, { status: 500 });
    }
  };
}

/** Mobil uç noktalar: içeriği doğrudan döner (mevcut mobil sözleşmesi). */
export function createMobileDailyContentHandler(moduleKey: DailyContentModule) {
  return async function GET(request: Request) {
    try {
      const result = await loadDailyContentForUser(await resolveMobileAiUser(request), moduleKey);
      if ("response" in result) return result.response;
      return NextResponse.json(result.data);
    } catch (error) {
      console.error(`[api/ai/mobile/${moduleKey.toLowerCase()}] error`, error);
      return NextResponse.json({ error: "Sunucu hatası" }, { status: 500 });
    }
  };
}
