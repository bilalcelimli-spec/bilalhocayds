import { ExplanationSourceType, type Prisma } from "@prisma/client";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { callAiJson } from "@/src/lib/ai-json";

/**
 * Sınav sonrası soru açıklamaları.
 *
 * Açıklamalar soru başına önbelleğe alınır ve TÜM öğrencilere gösterilir. Bu yüzden
 * saklanan içerik öğrenciden bağımsız olmalıdır. v1 sürümü ilk öğrencinin cevabını
 * ("Seçilen cevap C…", "doğru karar verilmiş") metne gömüyordu ve sonraki öğrenciler
 * başkasının cevabını görüyordu. v2:
 *  - yalnızca doğru cevabın gerekçesini ve her şıkkın kısa analizini saklar,
 *  - öğrenciye özel "senin cevabın" satırını gösterim anında üretir,
 *  - doğru cevap değişirse (admin düzeltmesi) açıklamayı yeniden üretir,
 *  - AI üretilemezse geçici bir açıklama gösterir ama onu saklamaz (sonra tekrar denenir).
 */
const EXAM_EXPLANATION_PROMPT_VERSION = "exam-review-v2";
const OPTION_LETTERS = ["A", "B", "C", "D", "E"] as const;
type OptionLetter = (typeof OPTION_LETTERS)[number];

/** Sonuç sayfası açılırken eşzamanlı üretilecek en fazla açıklama sayısı; kalanlar arka planda üretilir. */
const SYNC_GENERATION_BUDGET = 6;
const GENERATION_CONCURRENCY = 3;

const examExplanationSchema = z.object({
  shortReason: z.string().trim().min(1),
  detailed: z.string().trim().min(1),
  examTip: z.string().trim().min(1),
  optionNotes: z
    .object({
      A: z.string().trim().optional(),
      B: z.string().trim().optional(),
      C: z.string().trim().optional(),
      D: z.string().trim().optional(),
      E: z.string().trim().optional(),
    })
    .partial()
    .optional(),
});

type StoredExplanation = {
  shortReason: string;
  detailed: string;
  examTip: string;
  optionNotes: Partial<Record<OptionLetter, string>>;
  correctAnswer: string;
};

export type ExamExplanationPayload = {
  shortReason: string;
  detailed: string;
  examTip: string;
  /** Bu öğrencinin cevabına özel değerlendirme (saklanmaz, her öğrenci için ayrı üretilir). */
  studentFeedback: string;
  sourceType: "AI" | "HYBRID" | "MANUAL";
};

function normalizeLetter(value: string | null | undefined): OptionLetter | null {
  const upper = value?.trim().toUpperCase();
  return upper && (OPTION_LETTERS as readonly string[]).includes(upper) ? (upper as OptionLetter) : null;
}

function parseStoredExplanation(content: Prisma.JsonValue | null | undefined): StoredExplanation | null {
  if (!content || typeof content !== "object" || Array.isArray(content)) {
    return null;
  }

  const record = content as Record<string, unknown>;
  const shortReason = typeof record.shortReason === "string" ? record.shortReason.trim() : "";
  const detailed = typeof record.detailed === "string" ? record.detailed.trim() : "";
  const examTip = typeof record.examTip === "string" ? record.examTip.trim() : "";
  const correctAnswer = typeof record.correctAnswer === "string" ? record.correctAnswer.trim().toUpperCase() : "";

  if (!shortReason || !detailed || !correctAnswer) {
    return null;
  }

  const optionNotes: Partial<Record<OptionLetter, string>> = {};
  if (record.optionNotes && typeof record.optionNotes === "object" && !Array.isArray(record.optionNotes)) {
    for (const letter of OPTION_LETTERS) {
      const note = (record.optionNotes as Record<string, unknown>)[letter];
      if (typeof note === "string" && note.trim()) {
        optionNotes[letter] = note.trim();
      }
    }
  }

  return {
    shortReason,
    detailed,
    examTip: examTip || "Soru kökünü ve şıkları birlikte analiz et.",
    optionNotes,
    correctAnswer,
  };
}

/** Öğrencinin cevabına göre kişisel satır: saklanmaz, her görüntülemede hesaplanır. */
function buildStudentFeedback(stored: Pick<StoredExplanation, "optionNotes">, correctAnswer: string, selectedAnswer: string | null) {
  const selected = normalizeLetter(selectedAnswer);
  const correct = normalizeLetter(correctAnswer) ?? correctAnswer;

  if (!selected) {
    return `Bu soruyu boş bıraktın. Doğru cevap ${correct}.`;
  }

  if (selected === correct) {
    return `Doğru cevap verdin (${correct}).`;
  }

  const note = stored.optionNotes[selected];
  return note
    ? `Senin cevabın ${selected}, doğru cevap ${correct}. ${selected} şıkkı neden zayıf: ${note}`
    : `Senin cevabın ${selected}, doğru cevap ${correct}.`;
}

function createTemporaryExplanation(input: {
  sectionTitle: string;
  correctAnswer: string;
  manualExplanation: string | null;
}): StoredExplanation {
  const manual = input.manualExplanation?.trim();

  return {
    shortReason: `Doğru cevap ${input.correctAnswer}.`,
    detailed:
      manual ||
      "Bu soru için ayrıntılı açıklama hazırlanıyor. Birkaç dakika sonra bu sayfayı yenileyerek tekrar bakabilirsin.",
    examTip: input.sectionTitle.toLowerCase().includes("reading")
      ? "Reading sorularında tek kelime eşleşmesi yerine paragrafın amacı ve cümleler arası ilişkiyi takip et."
      : "Önce soru kökündeki kuralı netleştir, sonra her şıkkı o kurala göre ele.",
    optionNotes: {},
    correctAnswer: input.correctAnswer,
  };
}

type QuestionForExplanation = {
  id: string;
  examTitle: string;
  sectionTitle: string;
  questionText: string;
  options: string[];
  correctAnswer: string;
  manualExplanation: string | null;
};

async function callAiForExplanation(question: QuestionForExplanation): Promise<StoredExplanation | null> {
  const completion = await callAiJson({
    schema: examExplanationSchema,
    temperature: 0.35,
    systemPrompt:
      "You are an elite YDS exam coach. Return strict JSON with keys shortReason, detailed, examTip, optionNotes. " +
      "Write everything in Turkish. Be concrete, concise, and exam-oriented. " +
      "The explanation is shown to every student who took the exam, so never refer to any particular student's answer.",
    userPrompt: [
      `Exam: ${question.examTitle}`,
      `Section: ${question.sectionTitle}`,
      `Question: ${question.questionText}`,
      `Options: ${question.options.map((option, index) => `${OPTION_LETTERS[index]}) ${option}`).join(" | ")}`,
      `Correct answer: ${question.correctAnswer}`,
      question.manualExplanation ? `Teacher note: ${question.manualExplanation}` : "Teacher note: none",
      "shortReason: one sentence on why the correct option is correct.",
      "detailed: a short paragraph explaining the rule/context that makes the correct option right.",
      "examTip: one short exam technique tip.",
      "optionNotes: an object with keys A-E; for every WRONG option, one sentence on why it is wrong or tempting. Omit the correct option.",
    ].join("\n"),
  });

  if (!completion.data) {
    return null;
  }

  const optionNotes: Partial<Record<OptionLetter, string>> = {};
  for (const letter of OPTION_LETTERS) {
    const note = completion.data.optionNotes?.[letter];
    if (note && letter !== question.correctAnswer) {
      optionNotes[letter] = note;
    }
  }

  return {
    shortReason: completion.data.shortReason,
    detailed: completion.data.detailed,
    examTip: completion.data.examTip,
    optionNotes,
    correctAnswer: question.correctAnswer,
  };
}

// Aynı soru için eşzamanlı (farklı öğrencilerden gelen) üretim isteklerini tekilleştirir.
const inFlightGenerations = new Map<string, Promise<StoredExplanation | null>>();

function generateAndStoreExplanation(question: QuestionForExplanation): Promise<StoredExplanation | null> {
  const key = `${question.id}:${question.correctAnswer}`;
  const pending = inFlightGenerations.get(key);
  if (pending) return pending;

  const task = (async () => {
    const generated = await callAiForExplanation(question);
    if (!generated) {
      return null;
    }

    const sourceType = question.manualExplanation?.trim() ? ExplanationSourceType.HYBRID : ExplanationSourceType.AI;
    const data = {
      contentJson: generated as unknown as Prisma.InputJsonValue,
      sourceType,
      isActive: true,
      generatedAt: new Date(),
    };

    await prisma.examQuestionExplanation.upsert({
      where: {
        examQuestionId_languageCode_promptVersion: {
          examQuestionId: question.id,
          languageCode: "tr",
          promptVersion: EXAM_EXPLANATION_PROMPT_VERSION,
        },
      },
      update: data,
      create: {
        examQuestionId: question.id,
        languageCode: "tr",
        promptVersion: EXAM_EXPLANATION_PROMPT_VERSION,
        ...data,
      },
    });

    return generated;
  })()
    .catch((error) => {
      console.error("[exam-explanations] generation failed", { questionId: question.id, error });
      return null;
    })
    .finally(() => inFlightGenerations.delete(key));

  inFlightGenerations.set(key, task);
  return task;
}

async function runWithConcurrency<T>(items: T[], limit: number, worker: (item: T) => Promise<unknown>) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.min(limit, queue.length) }, async () => {
      while (queue.length > 0) {
        const item = queue.shift();
        if (item !== undefined) await worker(item);
      }
    }),
  );
}

function toSourceType(value: ExplanationSourceType | undefined): ExamExplanationPayload["sourceType"] {
  if (value === ExplanationSourceType.HYBRID) return "HYBRID";
  if (value === ExplanationSourceType.MANUAL) return "MANUAL";
  return "AI";
}

export async function ensureAttemptExplanationsForUser(userId: string, attemptId: string) {
  const attempt = await prisma.examAttempt.findFirst({
    where: {
      id: attemptId,
      studentId: userId,
      status: {
        in: ["SUBMITTED", "AUTO_SUBMITTED"],
      },
    },
    include: {
      examModule: {
        select: {
          title: true,
          aiExplanationEnabled: true,
        },
      },
      answers: {
        orderBy: { question: { displayOrder: "asc" } },
        include: {
          question: {
            include: {
              section: {
                select: {
                  title: true,
                },
              },
              // Yalnızca öğrenciden bağımsız v2 açıklamaları kullanılır; v1 kayıtları
              // ilk öğrencinin cevabını içerdiği için yok sayılır.
              explanations: {
                where: {
                  languageCode: "tr",
                  isActive: true,
                  promptVersion: EXAM_EXPLANATION_PROMPT_VERSION,
                },
                take: 1,
              },
            },
          },
        },
      },
    },
  });

  if (!attempt) {
    throw new Error("ATTEMPT_NOT_FOUND");
  }

  if (!attempt.examModule.aiExplanationEnabled) {
    return new Map<string, ExamExplanationPayload>();
  }

  const resolved = new Map<string, { stored: StoredExplanation; sourceType: ExamExplanationPayload["sourceType"] }>();
  const missing: Array<{ question: QuestionForExplanation; priority: number }> = [];

  for (const answer of attempt.answers) {
    const question = answer.question;
    const correctAnswer = question.correctAnswer.trim().toUpperCase();
    const existing = question.explanations[0];
    const stored = parseStoredExplanation(existing?.contentJson);

    // Doğru cevap sonradan düzeltildiyse eski açıklama geçersizdir.
    if (stored && stored.correctAnswer === correctAnswer) {
      resolved.set(question.id, { stored, sourceType: toSourceType(existing?.sourceType) });
      continue;
    }

    const selected = normalizeLetter(answer.selectedAnswer);
    missing.push({
      question: {
        id: question.id,
        examTitle: attempt.examModule.title,
        sectionTitle: question.section.title,
        questionText: question.questionText,
        options: [question.optionA, question.optionB, question.optionC, question.optionD, question.optionE],
        correctAnswer,
        manualExplanation: question.manualExplanation,
      },
      // Önce yanlış ve boş bırakılan sorular açıklanır.
      priority: selected === correctAnswer ? 1 : 0,
    });
  }

  missing.sort((left, right) => left.priority - right.priority);
  const syncBatch = missing.slice(0, SYNC_GENERATION_BUDGET).map((item) => item.question);
  const backgroundBatch = missing.slice(SYNC_GENERATION_BUDGET).map((item) => item.question);

  await runWithConcurrency(syncBatch, GENERATION_CONCURRENCY, async (question) => {
    const generated = await generateAndStoreExplanation(question);
    if (generated) {
      resolved.set(question.id, {
        stored: generated,
        sourceType: question.manualExplanation?.trim() ? "HYBRID" : "AI",
      });
    }
  });

  // Kalan açıklamalar sayfayı bekletmeden arka planda üretilir; sonraki görüntülemede hazır olur.
  if (backgroundBatch.length > 0) {
    void runWithConcurrency(backgroundBatch, GENERATION_CONCURRENCY, (question) => generateAndStoreExplanation(question));
  }

  const result = new Map<string, ExamExplanationPayload>();
  for (const answer of attempt.answers) {
    const question = answer.question;
    const correctAnswer = question.correctAnswer.trim().toUpperCase();
    const entry = resolved.get(question.id);
    const stored =
      entry?.stored ??
      createTemporaryExplanation({
        sectionTitle: question.section.title,
        correctAnswer,
        manualExplanation: question.manualExplanation,
      });

    result.set(question.id, {
      shortReason: stored.shortReason,
      detailed: stored.detailed,
      examTip: stored.examTip,
      studentFeedback: buildStudentFeedback(stored, correctAnswer, answer.selectedAnswer),
      sourceType: entry?.sourceType ?? (question.manualExplanation?.trim() ? "HYBRID" : "MANUAL"),
    });
  }

  return result;
}
