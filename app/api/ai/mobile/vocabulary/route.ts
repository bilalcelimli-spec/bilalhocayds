import { DailyContentModule } from "@prisma/client";

import { createMobileDailyContentHandler } from "@/src/lib/ai-daily-content-api";

export const dynamic = "force-dynamic";

// Mobil JWT + paket erişimi zorunlu; öğrencinin o güne ait önbellekteki içeriği döner.
export const GET = createMobileDailyContentHandler(DailyContentModule.VOCABULARY);
