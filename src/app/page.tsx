import { getServerSession } from "next-auth";
import Link from "next/link";
import { ArrowUpRight, BarChart3, BookOpenText, BrainCircuit, CalendarDays, Sparkles } from "lucide-react";
import { authOptions } from "@/src/auth";
import { Button } from "@/src/components/common/button";
import { ExamMarketplacePurchase } from "@/src/components/payment/exam-marketplace-purchase";
import { prisma } from "@/src/lib/prisma";
import { prisma as db } from "@/lib/prisma";
import { LiveClassSinglePurchase } from "@/src/components/payment/live-class-single-purchase";
import { LeadCaptureSection } from "@/src/components/home/lead-capture-section";
import { HeroSlider } from "@/src/components/home/hero-slider";
import { LevelQuizSection } from "@/src/components/home/level-quiz-section";
import { format } from "date-fns";
import { tr } from "date-fns/locale";

const featureCards = [
  {
    title: "AI Vocabulary Engine",
    text: "Her gün seviyene göre seçilen kelime kartları ve tekrar sistemi.",
  },
  {
    title: "AI Reading Practice",
    text: "Günlük metin, kelime analizi ve anlama odaklı çalışma.",
  },
  {
    title: "AI Grammar Trainer",
    text: "Zayıf olduğun konulara göre akıllı grammar çalışma akışı.",
  },
  {
    title: "Canlı Dersler",
    text: "Bilal Hoca ile haftalık canlı ders, strateji ve soru çözümü.",
  },
];

const systemCards = [
  "Seviyeni ve hedef puanını belirle",
  "AI günlük çalışma planını oluştursun",
  "Vocabulary, reading ve grammar görevlerini tamamla",
  "Canlı derslerle öğrenme sürecini güçlendir",
];

function formatPrice(price: number | null) {
  if (price === null) {
    return "Teklif al";
  }

  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(price);
}

function reorderPopularToMiddle<T extends { slug: string }>(items: T[]): T[] {
  if (items.length !== 3) return items;
  const idx = items.findIndex((p) => p.slug === "premium");
  if (idx === 1 || idx === -1) return items;
  const reordered = [...items];
  const [popular] = reordered.splice(idx, 1);
  reordered.splice(1, 0, popular);
  return reordered;
}

export default async function HomePage() {
  const session = await getServerSession(authOptions);
  const rawPlans = await prisma.plan.findMany({
    where: { isActive: true },
    orderBy: { monthlyPrice: "asc" },
    take: 3,
    select: {
      id: true,
      name: true,
      slug: true,
      monthlyPrice: true,
      includesLiveClass: true,
      includesAIPlanner: true,
      includesReading: true,
      includesGrammar: true,
      includesVocab: true,
      includesExam: true,
      isStandaloneExamProduct: true,
      examModules: {
        select: {
          examModule: {
            select: {
              title: true,
              marketplaceTitle: true,
            },
          },
        },
      },
    },
  } as never) as unknown as Array<{
    id: string;
    name: string;
    slug: string;
    monthlyPrice: number | null;
    includesLiveClass: boolean;
    includesAIPlanner: boolean;
    includesReading: boolean;
    includesGrammar: boolean;
    includesVocab: boolean;
    includesExam: boolean;
    isStandaloneExamProduct: boolean;
    examModules: Array<{ examModule: { title: string; marketplaceTitle: string | null } }>;
  }>;

  const plans = reorderPopularToMiddle(
    rawPlans.map((plan) => ({
      ...plan,
      includedExamTitles: plan.examModules.map(({ examModule }: { examModule: { title: string; marketplaceTitle: string | null } }) => examModule.marketplaceTitle ?? examModule.title),
    })),
  );
  const premiumPlan = plans.find((plan) => plan.slug === "premium") ?? plans[0] ?? null;
  const standaloneExamPlan = plans.find((plan) => plan.isStandaloneExamProduct && plan.includesExam) ?? null;
  let marketplaceExams: Array<{
    id: string;
    title: string;
    examType: string;
    marketplaceTitle: string | null;
    marketplaceDescription: string | null;
    description: string | null;
    coverImageUrl: string | null;
    questionCount: number;
    durationMinutes: number;
    price: number | null;
  }> = [];

  try {
    marketplaceExams = await db.examModule.findMany({
      where: { isActive: true, isPublished: true, isForSale: true },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        examType: true,
        marketplaceTitle: true,
        marketplaceDescription: true,
        description: true,
        coverImageUrl: true,
        questionCount: true,
        durationMinutes: true,
        price: true,
      },
      take: 3,
    });
  } catch (error) {
    console.error("Marketplace exams could not be loaded on homepage", error);
  }

  const nextLiveClass = await prisma.liveClass.findFirst({
    where: {
      scheduledAt: { gt: new Date() },
      singlePrice: { gt: 0 },
    },
    orderBy: { scheduledAt: "asc" },
    select: {
      id: true,
      title: true,
      description: true,
      topicOutline: true,
      scheduledAt: true,
      durationMinutes: true,
      singlePrice: true,
    },
  });

  return (
    <div>
      <HeroSlider
        startingPrice={premiumPlan ? formatPrice(premiumPlan.monthlyPrice) : "Teklif al"}
        nextLiveClass={
          nextLiveClass
            ? {
                title: nextLiveClass.title,
                when: `${format(nextLiveClass.scheduledAt, "d MMMM yyyy · HH:mm", { locale: tr })} · ${nextLiveClass.durationMinutes} dk`,
              }
            : null
        }
      />

      <div id="seviye-testi" className="scroll-mt-28">
        <LevelQuizSection />
      </div>

      <section id="pricing" className="mx-auto max-w-7xl px-6 pb-12 pt-2 md:pt-4">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mx-auto mb-5 h-px w-24 bg-gradient-to-r from-transparent via-amber-400/60 to-transparent" />
          <h2 className="text-4xl font-black text-white md:text-5xl">Sana uygun planı seç</h2>
          <p className="mt-5 text-lg leading-8 text-slate-400">
            Her seviyeye uygun esnek üyelik yapısı ve hızlı ödeme akışı.
          </p>
        </div>

        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {plans.map((plan) => {
            const features = [
              plan.includesVocab && "Günlük vocabulary",
              plan.includesReading && "Reading modülü",
              plan.includesGrammar && "Grammar modülü",
              plan.includesAIPlanner && "AI çalışma planı",
              plan.includesExam && "Sınav modülü",
              plan.includedExamTitles.length > 0 && `${plan.includedExamTitles.length} seçili sınav erişimi`,
              plan.includesLiveClass && "Haftada 4 saat canlı ders erişimi",
            ].filter((item): item is string => Boolean(item));

            const isHighlighted = plan.slug === "premium";

            return (
              <div
                key={plan.id}
                className={`rounded-[28px] p-8 backdrop-blur-xl ${
                  isHighlighted
                    ? "border-2 border-amber-400/70 bg-gradient-to-b from-amber-400/8 to-zinc-900/60 shadow-[0_20px_60px_rgba(212,168,67,0.18)]"
                    : "border border-white/8 bg-zinc-900/50 shadow-[0_20px_60px_rgba(0,0,0,0.25)]"
                }`}
              >
                {isHighlighted && (
                  <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-amber-300">
                    ★ Popüler
                  </div>
                )}
                <h2 className={`text-2xl font-bold ${ isHighlighted ? "text-amber-100" : "text-white" }`}>{plan.name}</h2>
                <p className={`mt-4 text-4xl font-black ${ isHighlighted ? "text-amber-300" : "text-white" }`}>
                  {formatPrice(plan.monthlyPrice)}
                </p>
                <ul className="mt-6 space-y-3 text-sm text-slate-300">
                  {features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2">
                      <span className={isHighlighted ? "text-amber-400" : "text-zinc-500"}>✓</span>
                      {feature}
                    </li>
                  ))}
                </ul>
                {plan.includedExamTitles.length > 0 ? (
                  <div className="mt-5 rounded-2xl border border-emerald-500/15 bg-emerald-500/8 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-300">Öne Çıkan Sınavlar</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {plan.includedExamTitles.slice(0, 2).map((title) => (
                        <span key={title} className="rounded-full border border-emerald-400/20 bg-black/20 px-3 py-1 text-xs text-emerald-100">
                          {title}
                        </span>
                      ))}
                      {plan.includedExamTitles.length > 2 ? (
                        <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-300">
                          +{plan.includedExamTitles.length - 2} sınav
                        </span>
                      ) : null}
                    </div>
                  </div>
                ) : null}
                <p className="mt-4 text-xs leading-5 text-zinc-500">
                  Tek tek canlı ders satın alma seçeneği de ayrıca açıktır.
                </p>
                <div className="mt-8">
                  <Button href="/pricing" className="w-full">
                    Bu Planla Başla
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-10 text-center">
          <Link href="/pricing" className="text-sm font-semibold text-zinc-300 hover:text-white">
            Tüm plan detaylarını gör
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-8 pt-2 md:pt-4">
        <div className="relative overflow-hidden rounded-[36px] border border-emerald-400/18 bg-[radial-gradient(circle_at_top,rgba(110,231,183,0.08),transparent_32%),linear-gradient(135deg,rgba(8,16,14,0.98),rgba(11,14,20,0.95)_40%,rgba(13,37,31,0.95))] px-6 py-8 shadow-[0_30px_100px_rgba(0,0,0,0.32)] md:px-8 md:py-10">
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,transparent,rgba(255,255,255,0.04),transparent)] opacity-30" />
          <div className="pointer-events-none absolute -right-16 top-8 h-44 w-44 rounded-full bg-emerald-400/10 blur-3xl" />
          <div className="pointer-events-none absolute left-10 top-10 h-24 w-24 rounded-full border border-emerald-300/10" />

          <div className="relative mb-8 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.24em] text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Exam Marketplace
              </div>
              <h2 className="mt-5 max-w-4xl text-3xl font-black text-white md:text-5xl">İhtiyacın olan sınavı satın al, seviyeni öğren.</h2>
            </div>
          </div>

          {marketplaceExams.length > 0 ? (
            <div className="grid gap-5 xl:grid-cols-3">
              {marketplaceExams.map((exam) => (
                <ExamMarketplacePurchase
                  key={exam.id}
                  examModuleId={exam.id}
                  title={exam.marketplaceTitle ?? exam.title}
                  examType={exam.examType}
                  description={exam.marketplaceDescription ?? exam.description}
                  coverImageUrl={exam.coverImageUrl}
                  questionCount={exam.questionCount}
                  durationMinutes={exam.durationMinutes}
                  price={exam.price}
                  defaultFullName={session?.user?.name ?? ""}
                  defaultEmail={session?.user?.email ?? ""}
                  compact
                />
              ))}
            </div>
          ) : (
            <div className="rounded-[28px] border border-dashed border-white/12 bg-white/[0.03] px-6 py-10 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-emerald-300">Exam Marketplace Hazır</p>
              <h3 className="mt-3 text-2xl font-black text-white">İlk satışa açık sınav burada görünecek</h3>
              <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-slate-400">
                Admin panelinden bir sınav eklenip fiyat girildiğinde, `Satışta`, `Yayınlı` ve `Aktif` olarak işaretlendiğinde bu alanda otomatik listelenecek.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Button href="/exam" className="rounded-2xl bg-white text-zinc-950 hover:bg-zinc-200">Sınav modülünü aç</Button>
                <Button href="/pricing" variant="secondary" className="rounded-2xl border-white/15 bg-white/5 hover:bg-white/10">Ürün yapısını incele</Button>
              </div>
            </div>
          )}
        </div>
      </section>

      {standaloneExamPlan ? (
        <section className="mx-auto max-w-7xl px-6 pb-6 pt-2">
          <div className="rounded-[34px] border border-emerald-500/20 bg-[linear-gradient(180deg,rgba(13,28,24,0.96),rgba(10,17,15,0.96))] p-8 shadow-[0_24px_70px_rgba(0,0,0,0.24)]">
            <div className="grid gap-6 md:grid-cols-[1.2fr_0.8fr] md:items-center">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-emerald-300">Yeni Ürün</p>
                <h2 className="mt-3 text-3xl font-black text-white">Sınav modülü artık ayrı da satılıyor</h2>
                <p className="mt-4 max-w-2xl text-sm leading-7 text-zinc-300">
                  Paket dışında sadece sınav çözüm akışına ihtiyaç duyan öğrenciler için ayrı satın alınabilen exam access ürünü açıldı. Admin isterse aynı erişimi mevcut paketlere de dahil edebilir.
                </p>
              </div>
              <div className="flex flex-col gap-3 md:items-end">
                <Button href={`/pricing/${standaloneExamPlan.slug}`} className="w-full md:w-auto rounded-2xl bg-white text-zinc-950 hover:bg-zinc-200">
                  Sınav ürününü incele
                </Button>
                <Button href="/exam" variant="secondary" className="w-full md:w-auto rounded-2xl border-white/15 bg-white/5 hover:bg-white/10">
                  Sınav modülünü gör
                </Button>
              </div>
            </div>
          </div>
        </section>
      ) : null}
      {/* Yaklaşan Canlı Ders — Tek Ders Satın Alım */}
      {nextLiveClass ? (
        <section className="mx-auto max-w-7xl px-6 pb-4 pt-10">
          <div className="rounded-[32px] border-2 border-amber-400/40 bg-gradient-to-br from-amber-400/8 via-zinc-900/70 to-zinc-900/50 p-8 shadow-[0_24px_80px_rgba(212,168,67,0.14)] backdrop-blur-xl md:p-10">
            <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex-1">
                <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/10 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-amber-300">
                  <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-amber-400" />
                  Yaklaşan Canlı Ders
                </div>
                <h2 className="mt-4 text-3xl font-black text-white md:text-4xl">
                  {nextLiveClass.title}
                </h2>
                <p className="mt-2 text-lg font-medium text-amber-300">
                  {format(nextLiveClass.scheduledAt, "d MMMM EEEE · HH:mm", { locale: tr })} · {nextLiveClass.durationMinutes} dk
                </p>
                {nextLiveClass.description ? (
                  <p className="mt-3 max-w-xl text-sm leading-7 text-slate-300">{nextLiveClass.description}</p>
                ) : null}
                {nextLiveClass.topicOutline ? (
                  <p className="mt-2 text-sm text-zinc-400">
                    <span className="font-medium text-zinc-300">Konular:</span> {nextLiveClass.topicOutline}
                  </p>
                ) : null}
                <div className="mt-6 flex flex-wrap gap-3">
                  <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-300">
                    <span className="text-amber-400">✓</span> Canlı soru-cevap
                  </div>
                  <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-300">
                    <span className="text-amber-400">✓</span> Ders kaydı erişimi
                  </div>
                  <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-300">
                    <span className="text-amber-400">✓</span> E-posta ile ders linki
                  </div>
                </div>
              </div>
              <div className="w-full shrink-0 lg:w-96">
                <LiveClassSinglePurchase
                  liveClassId={nextLiveClass.id}
                  title={nextLiveClass.title}
                  description={nextLiveClass.description}
                  topicOutline={nextLiveClass.topicOutline}
                  scheduledAt={nextLiveClass.scheduledAt}
                  durationMinutes={nextLiveClass.durationMinutes}
                  singlePrice={nextLiveClass.singlePrice}
                />
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <section id="features" className="mx-auto max-w-7xl px-6 py-20">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mx-auto mb-5 h-px w-24 bg-gradient-to-r from-transparent via-amber-400/60 to-transparent" />
          <h2 className="text-3xl font-black text-white md:text-5xl">Platformun ana yapı taşları</h2>
          <p className="mt-5 text-lg leading-8 text-slate-400">
            Öğrenciyi her gün sistemde aktif tutan AI destekli öğrenme deneyimi.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {featureCards.map((item, index) => {
            const Icon = [BrainCircuit, BookOpenText, BarChart3, CalendarDays][index] ?? Sparkles;
            const eyebrow = ["Vocabulary Intelligence", "Reading Focus", "Grammar Control", "Live Mentoring"][index] ?? "Feature";

            return (
              <div key={item.title} className="group relative overflow-hidden rounded-[30px] border border-white/10 bg-[linear-gradient(180deg,rgba(20,22,30,0.96),rgba(12,14,20,0.92))] p-6 shadow-[0_24px_70px_rgba(0,0,0,0.26)] backdrop-blur-xl">
                <div className="pointer-events-none absolute inset-0 opacity-0 transition duration-300 group-hover:opacity-100">
                  <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/60 to-transparent" />
                  <div className="absolute -top-8 right-0 h-32 w-32 rounded-full bg-amber-400/10 blur-3xl" />
                </div>

                <div className="relative">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-amber-300">{eyebrow}</p>
                      <h3 className="mt-3 break-words text-2xl font-black text-white">{item.title}</h3>
                    </div>
                    <div className="w-fit rounded-2xl border border-amber-400/20 bg-amber-400/10 p-3 text-amber-300">
                      <Icon size={18} />
                    </div>
                  </div>

                  <p className="mt-5 text-sm leading-7 text-slate-400">{item.text}</p>

                  <div className="mt-6 flex flex-col gap-2 rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Etki</span>
                    <span className="text-xs font-semibold text-white">Günlük aktif kullanım</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section id="system" className="mx-auto max-w-7xl px-6 pb-20 pt-4">
        <div className="grid gap-10 md:grid-cols-2 md:items-stretch">
          <div className="relative overflow-hidden rounded-[36px] border border-white/10 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.08),transparent_34%),linear-gradient(135deg,rgba(18,20,28,0.98),rgba(10,11,15,0.95)_45%,rgba(31,24,12,0.92))] p-8 shadow-[0_30px_100px_rgba(0,0,0,0.28)] backdrop-blur-xl">
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,transparent,rgba(255,255,255,0.04),transparent)] opacity-40" />
            <div className="relative">
            <div className="inline-flex max-w-full flex-wrap items-center gap-2.5 rounded-full border border-amber-400/35 bg-amber-400/10 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-300 sm:tracking-[0.24em]">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              Daily Retention Flow
            </div>
            <h2 className="mt-6 text-3xl font-black text-white md:text-4xl">Öğrenciyi her gün sistemde tutan akış</h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-slate-400">
              Her gün ne çalışacağını netleştiren, AI planı ve modül görevlerini canlı ders ritmiyle birleştiren operasyonel bir öğrenme akışı.
            </p>
            <div className="mt-8 flex flex-col gap-4">
              {systemCards.map((item, index) => (
                <div key={item} className="flex items-start gap-4 rounded-[24px] border border-white/10 bg-white/[0.04] p-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-b from-[#fff2b8] to-[#d4a843] text-sm font-black text-zinc-950 shadow-[0_10px_30px_rgba(212,168,67,0.28)]">
                    {index + 1}
                  </div>
                  <div>
                    <p className="pt-1 text-base font-semibold text-white">{item}</p>
                    <p className="mt-1 text-sm leading-6 text-slate-400">
                      {index === 0
                        ? "Süreç hedef puan ve mevcut seviyeye göre kişisel omurga ile başlar."
                        : index === 1
                          ? "Günlük plan, eksiklere göre otomatik önceliklendirme yapar."
                          : index === 2
                            ? "Görevler tamamlandıkça sistem çalışma disiplinini korur."
                            : "Canlı derslerle haftalık temas, ilerlemenin hızını sabit tutar."}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[36px] border border-white/10 bg-[linear-gradient(180deg,rgba(20,22,30,0.96),rgba(12,14,20,0.92))] p-8 shadow-[0_30px_100px_rgba(0,0,0,0.28)] backdrop-blur-xl">
            <div className="pointer-events-none absolute -right-10 top-10 h-40 w-40 rounded-full bg-amber-400/10 blur-3xl" />
            <div className="relative">
            <div className="inline-flex max-w-full flex-wrap items-center gap-2.5 rounded-full border border-amber-400/35 bg-amber-400/10 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-300 sm:tracking-[0.24em]">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              Bilal Hoca + AI Modeli
            </div>
            <h3 className="mt-6 text-3xl font-black text-white">Bilal Hoca + AI modeli</h3>
            <p className="mt-4 leading-8 text-slate-400">
              Otomatik içerik, canlı ders stratejisi ve ölçülebilir takip tek merkezde birleşir. Öğrenciye ne çalışacağını değil, nasıl ilerleyeceğini de gösterir.
            </p>
            <div className="mt-6 space-y-4">
              <div className="flex items-start gap-3 rounded-[24px] border border-white/10 bg-white/[0.04] p-4">
                <div className="rounded-xl border border-amber-400/20 bg-amber-400/10 p-2 text-amber-300">
                  <BrainCircuit size={15} />
                </div>
                <div>
                  <p className="font-semibold text-white">Kişiselleştirilmiş plan</p>
                  <p className="mt-1 text-sm text-slate-400">AI her gün seviyene ve eksiklerine göre çalışma içeriği oluşturur.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-[24px] border border-white/10 bg-white/[0.04] p-4">
                <div className="rounded-xl border border-amber-400/20 bg-amber-400/10 p-2 text-amber-300">
                  <BarChart3 size={15} />
                </div>
                <div>
                  <p className="font-semibold text-white">Anlık ilerleme takibi</p>
                  <p className="mt-1 text-sm text-slate-400">Tamamlanan görevler, zayıf konular ve gelişim grafiği panelden izlenir.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-[24px] border border-white/10 bg-white/[0.04] p-4">
                <div className="rounded-xl border border-amber-400/20 bg-amber-400/10 p-2 text-amber-300">
                  <CalendarDays size={15} />
                </div>
                <div>
                  <p className="font-semibold text-white">Canlı ders entegrasyonu</p>
                  <p className="mt-1 text-sm text-slate-400">Bilal Hoca&apos;nın haftalık canlı dersleri AI planıyla koordineli ilerler.</p>
                </div>
              </div>
            </div>

            <div className="mt-6 rounded-[24px] border border-amber-400/18 bg-[linear-gradient(135deg,rgba(212,168,67,0.14),rgba(255,255,255,0.03))] p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300">Sistem Etkisi</p>
                  <p className="mt-2 break-words text-base font-bold text-white">İçerik, takip ve canlı ders ritmi tek omurgada çalışır.</p>
                </div>
                <div className="w-fit rounded-2xl border border-white/10 bg-white/8 p-3 text-white">
                  <ArrowUpRight size={18} />
                </div>
              </div>
            </div>
            </div>
          </div>
        </div>
      </section>

      <LeadCaptureSection />

    </div>
  );
}
