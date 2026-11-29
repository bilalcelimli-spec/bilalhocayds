import { prisma } from "@/lib/prisma";

export type PublishExamVersionResult =
  | { ok: true; questionCount: number }
  | { ok: false; message: string };

/**
 * PDF'ten içe aktarılan taslak sürümü yayına alır.
 *
 * İçe aktarma artık sürümü otomatik olarak öğrencilere açmıyor. Admin soruları
 * inceledikten sonra bu adım çalışır: cevap anahtarı eksik soru varsa reddedilir;
 * aksi halde sorular "doğrulandı" olarak işaretlenir ve sürüm aktif sürüm yapılır.
 */
export async function publishExamVersion(examId: string, versionId: string): Promise<PublishExamVersionResult> {
  const version = await prisma.examVersion.findFirst({
    where: { id: versionId, examModuleId: examId },
    select: {
      id: true,
      label: true,
      questions: { select: { id: true, correctAnswer: true } },
    },
  });

  if (!version || version.label?.startsWith("Adaptive session")) {
    return { ok: false, message: "Sürüm bulunamadı." };
  }

  if (version.questions.length === 0) {
    return { ok: false, message: "Bu sürümde soru yok; yayına alınamaz." };
  }

  const missing = version.questions.filter((question) => !/^[A-E]$/.test(question.correctAnswer.trim().toUpperCase()));
  if (missing.length > 0) {
    return {
      ok: false,
      message: `${missing.length} sorunun doğru cevabı eksik. Soru düzenleyicide cevapları tamamlayıp tekrar dene.`,
    };
  }

  const exam = await prisma.examModule.findUnique({ where: { id: examId }, select: { isPublished: true } });

  await prisma.$transaction([
    prisma.examQuestion.updateMany({
      where: { examVersionId: version.id },
      data: { status: "VERIFIED", isVerified: true },
    }),
    prisma.examVersion.updateMany({
      where: { examModuleId: examId, id: { not: version.id }, isActive: true },
      data: { isActive: false },
    }),
    prisma.examVersion.update({ where: { id: version.id }, data: { isActive: true } }),
    prisma.examModule.update({
      where: { id: examId },
      data: {
        activeVersionId: version.id,
        publicationStatus: exam?.isPublished ? "PUBLISHED" : "READY",
      },
    }),
  ]);

  return { ok: true, questionCount: version.questions.length };
}
