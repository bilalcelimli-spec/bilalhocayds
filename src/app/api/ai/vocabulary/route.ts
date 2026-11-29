import { DailyContentModule } from "@prisma/client";

import { createWebDailyContentHandler } from "@/src/lib/ai-daily-content-api";

export const dynamic = "force-dynamic";

// Oturum + paket erişimi zorunlu; öğrencinin o güne ait önbellekteki içeriği döner.
export const GET = createWebDailyContentHandler(DailyContentModule.VOCABULARY);
