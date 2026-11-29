import { DailyContentModule, type Prisma } from "@prisma/client";

import {
  createAiProfileOverridesFromStudentContext,
  getDailyGrammarModule,
  getDailyReadingModule,
  getDailyVocabulary,
  type GrammarModuleResponse,
  type ReadingModuleResponse,
  type VocabularyResponse,
} from "@/src/lib/ai-content";
import { prisma } from "@/src/lib/prisma";

const ISTANBUL_TIME_ZONE = "Europe/Istanbul";
const TURKISH_CHARACTER_PATTERN = /[çğıöşüÇĞİÖŞÜ]/;
const MOJIBAKE_PATTERN = /(?:Ã.|â€|â€“|â€”|â€˜|â€™|â€œ|â€�|Â|�)/;

type StudentDailyContentMap = {
  [DailyContentModule.VOCABULARY]: VocabularyResponse;
  [DailyContentModule.READING]: ReadingModuleResponse;
  [DailyContentModule.GRAMMAR]: GrammarModuleResponse;
};

type StudentFeatureAccessState = {
  hasVocabAccess?: boolean;
  hasReadingAccess?: boolean;
  hasGrammarAccess?: boolean;
  hasExamAccess?: boolean;
  hasLiveClassesAccess?: boolean;
  hasLiveRecordingsAccess?: boolean;
  hasContentLibraryAccess?: boolean;
  hasAIPlannerAccess?: boolean;
  accessibleExamIds?: string[];
};

function isCorruptedText(text: string) {
  return TURKISH_CHARACTER_PATTERN.test(text) || MOJIBAKE_PATTERN.test(text);
}

function getWordCount(text: string) {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

function isReadingContentValid(content: ReadingModuleResponse) {
  if (!Array.isArray(content.passages) || content.passages.length !== 3) {
    return false;
  }

  return content.passages.every((passage) => {
    const wordCount = getWordCount(passage.passage);

    if (wordCount < 200 || wordCount > 300) {
      return false;
    }

    if (
      isCorruptedText(passage.title) ||
      isCorruptedText(passage.passage) ||
      isCorruptedText(passage.summary)
    ) {
      return false;
    }

    if (!Array.isArray(passage.questions) || passage.questions.length === 0) {
      return false;
    }

    return passage.questions.every((question) => {
      if (
        isCorruptedText(question.question) ||
        isCorruptedText(question.answer) ||
        isCorruptedText(question.explanation) ||
        isCorruptedText(question.skillMeasured) ||
        question.whyOthersWrong.some((item) => isCorruptedText(item))
      ) {
        return false;
      }

      if (!Array.isArray(question.options) || question.options.length !== 4) {
        return false;
      }

      if (question.options.some((option) => isCorruptedText(option))) {
        return false;
      }

      return question.options.includes(question.answer);
    });
  });
}

function isVocabularyContentValid(content: VocabularyResponse) {
  if (!Array.isArray(content.items) || content.items.length < 5) {
    return false;
  }

  if (content.reading) {
    if (isCorruptedText(content.reading.title) || isCorruptedText(content.reading.passage)) {
      return false;
    }
  }

  if (!Array.isArray(content.activities) || content.activities.length < 4) {
    return false;
  }

  return content.activities.every((activity) => {
    if (isCorruptedText(activity.title) || isCorruptedText(activity.prompt) || isCorruptedText(activity.answer)) {
      return false;
    }

    if (activity.options?.some((option) => isCorruptedText(option))) {
      return false;
    }

    return true;
  });
}

function isStoredContentStillValid<M extends DailyContentModule>(
  moduleKey: M,
  content: StudentDailyContentMap[M],
) {
  if (moduleKey === DailyContentModule.READING) {
    return isReadingContentValid(content as ReadingModuleResponse);
  }

  if (moduleKey === DailyContentModule.VOCABULARY) {
    return isVocabularyContentValid(content as VocabularyResponse);
  }

  return true;
}

function getIstanbulDayKey(date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: ISTANBUL_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  return formatter.format(date);
}

async function getStudentProfileContext(userId: string) {
  const profile = await prisma.studentProfile.findUnique({
    where: { userId },
    select: {
      interestTags: true,
      targetExam: true,
      targetScore: true,
      currentLevel: true,
      dailyGoalMinutes: true,
    },
  });

  return {
    profile,
    vocabularyProfile: createAiProfileOverridesFromStudentContext({
      targetExam: profile?.targetExam,
      currentLevel: profile?.currentLevel,
      targetScore: profile?.targetScore,
      dailyGoalMinutes: profile?.dailyGoalMinutes,
      interestTags: profile?.interestTags,
      focusSkill: "vocabulary",
    }),
    readingProfile: createAiProfileOverridesFromStudentContext({
      targetExam: profile?.targetExam,
      currentLevel: profile?.currentLevel,
      targetScore: profile?.targetScore,
      dailyGoalMinutes: profile?.dailyGoalMinutes,
      interestTags: profile?.interestTags,
      focusSkill: "reading",
    }),
    grammarProfile: createAiProfileOverridesFromStudentContext({
      targetExam: profile?.targetExam,
      currentLevel: profile?.currentLevel,
      targetScore: profile?.targetScore,
      dailyGoalMinutes: profile?.dailyGoalMinutes,
      interestTags: profile?.interestTags,
    }),
  };
}

async function generateStudentDailyContent<M extends DailyContentModule>(
  userId: string,
  moduleKey: M,
  date: Date,
): Promise<StudentDailyContentMap[M]> {
  const context = await getStudentProfileContext(userId);

  if (moduleKey === DailyContentModule.VOCABULARY) {
    return getDailyVocabulary({
      date,
      profile: context.vocabularyProfile,
    }) as Promise<StudentDailyContentMap[M]>;
  }

  if (moduleKey === DailyContentModule.READING) {
    return getDailyReadingModule({
      date,
      interestTags: context.profile?.interestTags ?? [],
      profile: context.readingProfile,
    }) as Promise<StudentDailyContentMap[M]>;
  }

  return getDailyGrammarModule({
    date,
    profile: context.grammarProfile,
  }) as Promise<StudentDailyContentMap[M]>;
}

// Aynı kullanıcı/gün/modül için eşzamanlı istekler (ör. dashboard + sayfa + API)
// içeriği tek bir kez üretsin diye süreç içi tekilleştirme.
const inFlightDailyContent = new Map<string, Promise<unknown>>();

export async function getOrCreateStudentDailyContent<M extends DailyContentModule>(
  userId: string,
  moduleKey: M,
  date = new Date(),
): Promise<StudentDailyContentMap[M]> {
  const inFlightKey = `${userId}:${getIstanbulDayKey(date)}:${moduleKey}`;
  const pending = inFlightDailyContent.get(inFlightKey);
  if (pending) {
    return pending as Promise<StudentDailyContentMap[M]>;
  }

  const task = loadOrCreateStudentDailyContent(userId, moduleKey, date).finally(() => {
    inFlightDailyContent.delete(inFlightKey);
  });
  inFlightDailyContent.set(inFlightKey, task);
  return task;
}

async function loadOrCreateStudentDailyContent<M extends DailyContentModule>(
  userId: string,
  moduleKey: M,
  date: Date,
): Promise<StudentDailyContentMap[M]> {
  const dayKey = getIstanbulDayKey(date);
  const existing = await prisma.studentDailyContent.findUnique({
    where: {
      userId_dayKey_moduleKey: {
        userId,
        dayKey,
        moduleKey,
      },
    },
    select: {
      contentJson: true,
    },
  });

  if (existing) {
    const storedContent = existing.contentJson as StudentDailyContentMap[M];

    if (isStoredContentStillValid(moduleKey, storedContent)) {
      return storedContent;
    }
  }

  const generated = await generateStudentDailyContent(userId, moduleKey, date);

  await prisma.studentDailyContent.upsert({
    where: {
      userId_dayKey_moduleKey: {
        userId,
        dayKey,
        moduleKey,
      },
    },
    update: {
      contentJson: generated as unknown as Prisma.InputJsonValue,
      generatedAt: new Date(generated.generatedAt),
    },
    create: {
      userId,
      dayKey,
      moduleKey,
      contentJson: generated as unknown as Prisma.InputJsonValue,
      generatedAt: new Date(generated.generatedAt),
    },
  });

  return generated;
}

export const MAX_MANUAL_REGENERATIONS_PER_DAY = 3;

/**
 * Öğrencinin "Yenile" butonu için: modül başına günde en fazla
 * MAX_MANUAL_REGENERATIONS_PER_DAY kez yeniden üretim yapılır.
 * Sınır aşıldıysa mevcut içerik korunur ve `limited: true` döner.
 */
export async function regenerateStudentDailyContentManually(
  userId: string,
  moduleKey: DailyContentModule,
  date = new Date(),
): Promise<{ limited: boolean }> {
  const dayKey = getIstanbulDayKey(date);
  const existing = await prisma.studentDailyContent.findUnique({
    where: { userId_dayKey_moduleKey: { userId, dayKey, moduleKey } },
    select: { manualRegenerationCount: true },
  });

  if ((existing?.manualRegenerationCount ?? 0) >= MAX_MANUAL_REGENERATIONS_PER_DAY) {
    return { limited: true };
  }

  await regenerateStudentDailyContent(userId, moduleKey, date);
  await prisma.studentDailyContent.update({
    where: { userId_dayKey_moduleKey: { userId, dayKey, moduleKey } },
    data: { manualRegenerationCount: { increment: 1 } },
  });

  return { limited: false };
}

export function hasDailyContentModuleAccess(access: StudentFeatureAccessState, moduleKey: DailyContentModule) {
  if (moduleKey === DailyContentModule.READING) return access.hasReadingAccess;
  if (moduleKey === DailyContentModule.VOCABULARY) return access.hasVocabAccess;
  return access.hasGrammarAccess;
}

/** Öğretmen ve admin her modüle erişir; öğrenciler paket/manuel erişime göre. */
export async function canAccessDailyContentModule(userId: string, role: string | null | undefined, moduleKey: DailyContentModule) {
  if (role === "ADMIN" || role === "TEACHER") {
    return true;
  }

  return hasDailyContentModuleAccess(await getEffectiveStudentAccess(userId), moduleKey);
}

export async function regenerateStudentDailyContent<M extends DailyContentModule>(
  userId: string,
  moduleKey: M,
  date = new Date(),
): Promise<StudentDailyContentMap[M]> {
  const dayKey = getIstanbulDayKey(date);
  const generated = await generateStudentDailyContent(userId, moduleKey, date);

  await prisma.studentDailyContent.upsert({
    where: {
      userId_dayKey_moduleKey: {
        userId,
        dayKey,
        moduleKey,
      },
    },
    update: {
      contentJson: generated as unknown as Prisma.InputJsonValue,
      generatedAt: new Date(generated.generatedAt),
    },
    create: {
      userId,
      dayKey,
      moduleKey,
      contentJson: generated as unknown as Prisma.InputJsonValue,
      generatedAt: new Date(generated.generatedAt),
    },
  });

  return generated;
}

export async function ensureTodayStudentDailyContent(
  userId: string,
  accessState: StudentFeatureAccessState,
  date = new Date(),
) {
  const tasks: Array<Promise<[DailyContentModule, StudentDailyContentMap[DailyContentModule]]>> = [];

  if (accessState.hasVocabAccess) {
    tasks.push(
      getOrCreateStudentDailyContent(userId, DailyContentModule.VOCABULARY, date).then((content) => [
        DailyContentModule.VOCABULARY,
        content,
      ]),
    );
  }

  if (accessState.hasReadingAccess) {
    tasks.push(
      getOrCreateStudentDailyContent(userId, DailyContentModule.READING, date).then((content) => [
        DailyContentModule.READING,
        content,
      ]),
    );
  }

  if (accessState.hasGrammarAccess) {
    tasks.push(
      getOrCreateStudentDailyContent(userId, DailyContentModule.GRAMMAR, date).then((content) => [
        DailyContentModule.GRAMMAR,
        content,
      ]),
    );
  }

  const entries = await Promise.all(tasks);

  return entries.reduce<{
    vocabulary?: VocabularyResponse;
    reading?: ReadingModuleResponse;
    grammar?: GrammarModuleResponse;
  }>((accumulator, [moduleKey, content]) => {
    if (moduleKey === DailyContentModule.VOCABULARY) {
      accumulator.vocabulary = content as VocabularyResponse;
    }

    if (moduleKey === DailyContentModule.READING) {
      accumulator.reading = content as ReadingModuleResponse;
    }

    if (moduleKey === DailyContentModule.GRAMMAR) {
      accumulator.grammar = content as GrammarModuleResponse;
    }

    return accumulator;
  }, {});
}

export async function getTodayStudentDailyContentSnapshot(
  userId: string,
  accessState: StudentFeatureAccessState,
  date = new Date(),
) {
  const moduleKeys: DailyContentModule[] = [];

  if (accessState.hasVocabAccess) {
    moduleKeys.push(DailyContentModule.VOCABULARY);
  }

  if (accessState.hasReadingAccess) {
    moduleKeys.push(DailyContentModule.READING);
  }

  if (accessState.hasGrammarAccess) {
    moduleKeys.push(DailyContentModule.GRAMMAR);
  }

  if (moduleKeys.length === 0) {
    return {};
  }

  const dayKey = getIstanbulDayKey(date);
  const rows = await prisma.studentDailyContent.findMany({
    where: {
      userId,
      dayKey,
      moduleKey: { in: moduleKeys },
    },
    select: {
      moduleKey: true,
      contentJson: true,
    },
  });

  return rows.reduce<{
    vocabulary?: VocabularyResponse;
    reading?: ReadingModuleResponse;
    grammar?: GrammarModuleResponse;
  }>((accumulator, row) => {
    if (row.moduleKey === DailyContentModule.VOCABULARY) {
      const content = row.contentJson as VocabularyResponse;
      if (isVocabularyContentValid(content)) {
        accumulator.vocabulary = content;
      }
    }

    if (row.moduleKey === DailyContentModule.READING) {
      const content = row.contentJson as ReadingModuleResponse;
      if (isReadingContentValid(content)) {
        accumulator.reading = content;
      }
    }

    if (row.moduleKey === DailyContentModule.GRAMMAR) {
      accumulator.grammar = row.contentJson as GrammarModuleResponse;
    }

    return accumulator;
  }, {});
}

export async function getEffectiveStudentAccess(userId: string): Promise<StudentFeatureAccessState> {
  const now = new Date();
  const [activeSubscription, manualFeatureAccess, manualExamAccesses] = await Promise.all([
    prisma.subscription.findFirst({
      where: {
        userId,
        status: { in: ["ACTIVE", "TRIALING"] },
        startDate: { lte: now },
        OR: [{ endDate: null }, { endDate: { gte: now } }],
      },
      orderBy: { createdAt: "desc" },
      select: {
        plan: {
          select: {
            includesReading: true,
            includesGrammar: true,
            includesVocab: true,
            includesExam: true,
            includesLiveClass: true,
            includesAIPlanner: true,
            examModules: {
              select: {
                examModuleId: true,
              },
            },
          },
        },
      },
    }),
    prisma.studentFeatureAccess.findUnique({
      where: { userId },
      select: {
        hasReadingAccess: true,
        hasGrammarAccess: true,
        hasVocabAccess: true,
        hasExamAccess: true,
        hasLiveClassesAccess: true,
        hasLiveRecordingsAccess: true,
        hasContentLibraryAccess: true,
        hasAIPlannerAccess: true,
      },
    }),
    prisma.studentFeatureExamAccess.findMany({
      where: { userId },
      select: { examModuleId: true },
    }),
  ]);

  if (manualFeatureAccess) {
    return {
      hasReadingAccess: manualFeatureAccess.hasReadingAccess,
      hasGrammarAccess: manualFeatureAccess.hasGrammarAccess,
      hasVocabAccess: manualFeatureAccess.hasVocabAccess,
      hasExamAccess: manualFeatureAccess.hasExamAccess,
      hasLiveClassesAccess: manualFeatureAccess.hasLiveClassesAccess,
      hasLiveRecordingsAccess: manualFeatureAccess.hasLiveRecordingsAccess,
      hasContentLibraryAccess: manualFeatureAccess.hasContentLibraryAccess,
      hasAIPlannerAccess: manualFeatureAccess.hasAIPlannerAccess,
      accessibleExamIds: manualExamAccesses.map((item) => item.examModuleId),
    };
  }

  return {
    hasReadingAccess: Boolean(activeSubscription?.plan.includesReading),
    hasGrammarAccess: Boolean(activeSubscription?.plan.includesGrammar),
    hasVocabAccess: Boolean(activeSubscription?.plan.includesVocab),
    hasExamAccess: Boolean(activeSubscription?.plan.includesExam),
    hasLiveClassesAccess: Boolean(activeSubscription?.plan.includesLiveClass),
    hasLiveRecordingsAccess: Boolean(activeSubscription?.plan.includesLiveClass),
    hasContentLibraryAccess: Boolean(activeSubscription),
    hasAIPlannerAccess: Boolean(activeSubscription?.plan.includesAIPlanner),
    accessibleExamIds: activeSubscription?.plan.examModules.map((item) => item.examModuleId) ?? [],
  };
}

export async function generateDailyContentForEligibleStudents(date = new Date()) {
  const students = await prisma.user.findMany({
    where: { role: "STUDENT" },
    select: { id: true, email: true },
  });

  const results = await Promise.all(
    students.map(async (student) => {
      const accessState = await getEffectiveStudentAccess(student.id);
      const hasAnyDailyModuleAccess = Boolean(
        accessState.hasVocabAccess || accessState.hasReadingAccess || accessState.hasGrammarAccess,
      );

      if (!hasAnyDailyModuleAccess) {
        return {
          userId: student.id,
          email: student.email,
          generated: [],
        };
      }

      const generated = await ensureTodayStudentDailyContent(student.id, accessState, date);

      return {
        userId: student.id,
        email: student.email,
        generated: [
          generated.vocabulary ? DailyContentModule.VOCABULARY : null,
          generated.reading ? DailyContentModule.READING : null,
          generated.grammar ? DailyContentModule.GRAMMAR : null,
        ].filter((value): value is DailyContentModule => value !== null),
      };
    }),
  );

  return {
    dayKey: getIstanbulDayKey(date),
    totalStudents: students.length,
    generatedStudents: results.filter((result) => result.generated.length > 0).length,
    results,
  };
}

// ---------------------------------------------------------------------------
// Morning cron worker: force-regenerate fresh content for all eligible students
// Processes students in batches to stay within AI provider rate limits.
// ---------------------------------------------------------------------------
const CRON_BATCH_SIZE = 3; // max concurrent students

export async function regenerateDailyContentForEligibleStudents(date = new Date()) {
  const dayKey = getIstanbulDayKey(date);

  const students = await prisma.user.findMany({
    where: { role: "STUDENT" },
    select: { id: true, email: true },
  });

  const results: Array<{
    userId: string;
    email: string;
    generated: DailyContentModule[];
    errors: Partial<Record<DailyContentModule, string>>;
  }> = [];

  for (let i = 0; i < students.length; i += CRON_BATCH_SIZE) {
    const batch = students.slice(i, i + CRON_BATCH_SIZE);

    const batchResults = await Promise.all(
      batch.map(async (student) => {
        const accessState = await getEffectiveStudentAccess(student.id);
        const modules: DailyContentModule[] = [];
        if (accessState.hasVocabAccess) modules.push(DailyContentModule.VOCABULARY);
        if (accessState.hasReadingAccess) modules.push(DailyContentModule.READING);
        if (accessState.hasGrammarAccess) modules.push(DailyContentModule.GRAMMAR);

        if (modules.length === 0) {
          return { userId: student.id, email: student.email, generated: [], errors: {} };
        }

        const generated: DailyContentModule[] = [];
        const errors: Partial<Record<DailyContentModule, string>> = {};

        await Promise.all(
          modules.map(async (mod) => {
            try {
              await regenerateStudentDailyContent(student.id, mod, date);
              generated.push(mod);
            } catch (err) {
              const msg = err instanceof Error ? err.message : String(err);
              errors[mod] = msg;
              console.error(`[cron/daily-content] failed for user=${student.id} module=${mod}: ${msg}`);
            }
          }),
        );

        return { userId: student.id, email: student.email, generated, errors };
      }),
    );

    results.push(...batchResults);
    console.log(`[cron/daily-content] batch ${Math.floor(i / CRON_BATCH_SIZE) + 1}/${Math.ceil(students.length / CRON_BATCH_SIZE)} done`);
  }

  const errorCount = results.reduce((sum, r) => sum + Object.keys(r.errors).length, 0);

  return {
    dayKey,
    totalStudents: students.length,
    generatedStudents: results.filter((r) => r.generated.length > 0).length,
    errorCount,
    results,
  };
}

export { getIstanbulDayKey };