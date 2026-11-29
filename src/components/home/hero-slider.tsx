"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  BarChart3,
  BookOpenText,
  BrainCircuit,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Compass,
  Gamepad2,
  GraduationCap,
  Headphones,
  HeartPulse,
  Languages,
  Library,
  type LucideIcon,
  MessagesSquare,
  Mic,
  Pause,
  PenLine,
  Play,
  Puzzle,
  Route,
  ShieldCheck,
  Smile,
  Sparkles,
  Target,
  Timer,
  Users,
} from "lucide-react";

import { cn } from "@/lib/utils";

const SLIDE_DURATION_MS = 7000;

type SlideCta = {
  label: string;
  href: string;
  external?: boolean;
};

type SlideRow = {
  icon: LucideIcon;
  title: string;
  text: string;
};

type Slide = {
  id: string;
  name: string;
  domain: string;
  monogram: string;
  accent: string;
  eyebrow: string;
  titleLead: string;
  titleAccent: string;
  text: string;
  chips: string[];
  rows: SlideRow[];
  primary: SlideCta;
  secondary?: SlideCta;
};

export type HeroSliderProps = {
  /** Formatted starting price of the featured plan, e.g. "₺1.490". */
  startingPrice: string;
  /** Next purchasable live class, if one is scheduled. */
  nextLiveClass: { title: string; when: string } | null;
};

/*
 * Slide copy lives here. Venture texts are short positioning statements —
 * edit freely; layout adapts to length.
 */
function buildSlides({ startingPrice, nextLiveClass }: HeroSliderProps): Slide[] {
  return [
    {
      id: "bilalhocayds",
      name: "bilalhocayds",
      domain: "bilalhocayds.com",
      monogram: "BH",
      accent: "#e9c75a",
      eyebrow: "YDS · YÖKDİL · YDT Hazırlık Sistemi",
      titleLead: "Bilal Hoca ile",
      titleAccent: "güçlü bir YDS hazırlığı",
      text: "Yapay zeka destekli kişisel çalışma planı, günlük kelime, reading ve grammar akışı, deneme sınavları ve haftalık canlı derslerle hazırlığını tek sistemden yönet.",
      chips: ["AI Planlama", "Haftada 4 Saat Canlı Ders", "Deneme Sınavları"],
      rows: [
        {
          icon: ShieldCheck,
          title: `Üyelik ${startingPrice}`,
          text: "AI destekli günlük akış, görev önceliği ve ilerleme düzeni.",
        },
        {
          icon: Timer,
          title: "Haftada 4 saat canlı ders",
          text: "Ritmi koruyan düzenli Zoom programı; tek ders satın alma da açık.",
        },
        {
          icon: CalendarDays,
          title: nextLiveClass ? nextLiveClass.title : "Yeni oturum planlanıyor",
          text: nextLiveClass ? `Sıradaki oturum · ${nextLiveClass.when}` : "Canlı ders takvimi çok yakında güncellenecek.",
        },
      ],
      primary: { label: "Şimdi Başla", href: "/register" },
      secondary: { label: "Seviye Testini Çöz", href: "/#seviye-testi" },
    },
    {
      id: "viasapienza",
      name: "Via Sapienza",
      domain: "viasapienza.com",
      monogram: "VS",
      accent: "#e89474",
      eyebrow: "Akademik Danışmanlık",
      titleLead: "Akademik hedefine giden",
      titleAccent: "yolu birlikte çizelim",
      text: "Hedef belirlemeden başvuru sürecine kadar akademik yolculuğunu planlayan, her adımda yanında olan danışmanlık girişimimiz.",
      chips: ["Yol Haritası", "Başvuru Süreci", "Birebir Rehberlik"],
      rows: [
        { icon: Compass, title: "Hedef ve yön", text: "Profiline uygun akademik hedefi netleştir." },
        { icon: Route, title: "Adım adım plan", text: "Süreci takvime bağlı, izlenebilir adımlara böl." },
        { icon: GraduationCap, title: "Birebir rehberlik", text: "Başvuru boyunca danışman desteği al." },
      ],
      primary: { label: "Via Sapienza'yı Keşfet", href: "https://viasapienza.com", external: true },
    },
    {
      id: "b4skills",
      name: "B4Skills",
      domain: "b4skills.com",
      monogram: "B4",
      accent: "#74aeff",
      eyebrow: "Dil Becerisi Ölçme ve Geliştirme",
      titleLead: "Dört beceri,",
      titleAccent: "tek bir net tablo",
      text: "Okuma, dinleme, yazma ve konuşma becerilerini birlikte ölçen; güçlü ve zayıf yanlarını gösterip gelişimini takip eden beceri platformu.",
      chips: ["Okuma", "Dinleme", "Yazma", "Konuşma"],
      rows: [
        { icon: Target, title: "Beceri bazlı ölçüm", text: "Her beceride nerede olduğunu ayrı ayrı gör." },
        { icon: BarChart3, title: "Gelişim takibi", text: "İlerlemeni zaman içinde karşılaştır." },
        { icon: PenLine, title: "Hedefli çalışma", text: "Eksik kalan beceriye odaklı pratik yap." },
      ],
      primary: { label: "B4Skills'e Git", href: "https://b4skills.com", external: true },
    },
    {
      id: "b4speak",
      name: "B4Speak",
      domain: "b4speak.com",
      monogram: "B4",
      accent: "#55d6c2",
      eyebrow: "İngilizce Konuşma Pratiği",
      titleLead: "Bildiğin İngilizceyi",
      titleAccent: "konuşmaya dönüştür",
      text: "Konuşma pratiğini düzenli bir alışkanlığa çeviren, akıcılık ve özgüven kazandırmaya odaklanan konuşma platformu.",
      chips: ["Düzenli Pratik", "Akıcılık", "Geri Bildirim"],
      rows: [
        { icon: Mic, title: "Konuşarak öğren", text: "Dinlemekle yetinme; her oturumda sen konuş." },
        { icon: AudioLines, title: "Telaffuz ve akıcılık", text: "Nasıl duyulduğunu fark et, adım adım düzelt." },
        { icon: MessagesSquare, title: "Gerçek senaryolar", text: "Günlük ve akademik durumlar üzerinden pratik." },
      ],
      primary: { label: "B4Speak'e Git", href: "https://b4speak.com", external: true },
    },
    {
      id: "b4mentalcoaching",
      name: "B4 Mental",
      domain: "b4mentalcoaching.com",
      monogram: "B4",
      accent: "#b9a2ff",
      eyebrow: "Mental Koçluk",
      titleLead: "Sınava bilgin kadar",
      titleAccent: "zihnin de hazır olsun",
      text: "Sınav kaygısı, odak ve motivasyon üzerine çalışan mental koçluk girişimimiz. Performansını bilginin önüne engel olmaktan çıkar.",
      chips: ["Sınav Kaygısı", "Odak", "Motivasyon"],
      rows: [
        { icon: BrainCircuit, title: "Zihinsel hazırlık", text: "Baskı altında sakin ve net kalmayı çalış." },
        { icon: HeartPulse, title: "Kaygı yönetimi", text: "Sınav stresini tanı, yönetilebilir hale getir." },
        { icon: Sparkles, title: "Sürdürülebilir motivasyon", text: "Uzun hazırlık döneminde ritmini koru." },
      ],
      primary: { label: "B4 Mental Coaching'e Git", href: "https://b4mentalcoaching.com", external: true },
    },
    {
      id: "babilspeak",
      name: "BabilSpeak",
      domain: "babilspeak.com",
      monogram: "BS",
      accent: "#ff9d57",
      eyebrow: "Babil · Konuşma",
      titleLead: "Dil engelini",
      titleAccent: "konuşarak aş",
      text: "Babil ailesinin konuşma odaklı üyesi. İngilizceyi ders gibi değil, gerçek bir iletişim aracı gibi kullanmaya başla.",
      chips: ["Konuşma Odaklı", "Günlük İngilizce", "Özgüven"],
      rows: [
        { icon: Languages, title: "İletişim önce gelir", text: "Kuraldan önce derdini anlatmayı öğren." },
        { icon: Users, title: "Birlikte pratik", text: "Karşılıklı konuşma ile kalıcı ilerleme." },
        { icon: Mic, title: "Her gün biraz", text: "Kısa ve düzenli oturumlarla alışkanlık kur." },
      ],
      primary: { label: "BabilSpeak'e Git", href: "https://babilspeak.com", external: true },
    },
    {
      id: "babilkids",
      name: "BabilKids",
      domain: "babilkids.com",
      monogram: "BK",
      accent: "#ff86b8",
      eyebrow: "Babil · Çocuklar İçin İngilizce",
      titleLead: "İngilizce,",
      titleAccent: "oyunla başlar",
      text: "Çocukların İngilizceyi oyun, hikâye ve etkinliklerle sevdiği; yaşına ve temposuna uygun ilerlediği öğrenme dünyası.",
      chips: ["Oyun Temelli", "Yaşa Uygun", "Ebeveyn Takibi"],
      rows: [
        { icon: Gamepad2, title: "Oynayarak öğrenme", text: "Dersler çocuğun merakını merkeze alır." },
        { icon: Puzzle, title: "Yaşa uygun içerik", text: "Her seviye için ayrı tasarlanmış etkinlikler." },
        { icon: Smile, title: "Sevdiren başlangıç", text: "İngilizceyle ilk tanışma keyifli olsun." },
      ],
      primary: { label: "BabilKids'e Git", href: "https://babilkids.com", external: true },
    },
    {
      id: "babilenglish",
      name: "BabilEnglish",
      domain: "babilenglish.com",
      monogram: "BE",
      accent: "#7fdc8f",
      eyebrow: "Babil · Genel İngilizce",
      titleLead: "Seviyene göre",
      titleAccent: "adım adım İngilizce",
      text: "Temelden ileri seviyeye uzanan, dört beceriyi dengeli geliştiren genel İngilizce programı. Nereden başlarsan başla, yolun belli.",
      chips: ["Her Seviye", "Dört Beceri", "Düzenli Program"],
      rows: [
        { icon: Route, title: "Net bir yol", text: "Seviyeden seviyeye ilerleyen yapılandırılmış program." },
        { icon: Headphones, title: "Dengeli gelişim", text: "Okuma, dinleme, yazma ve konuşma bir arada." },
        { icon: BarChart3, title: "Görünür ilerleme", text: "Ne kadar yol aldığını her adımda gör." },
      ],
      primary: { label: "BabilEnglish'e Git", href: "https://babilenglish.com", external: true },
    },
    {
      id: "babilread",
      name: "BabilRead",
      domain: "babilread.com",
      monogram: "BR",
      accent: "#cfe36a",
      eyebrow: "Babil · Okuma",
      titleLead: "Okudukça",
      titleAccent: "gelişen İngilizce",
      text: "Seviyene uygun metinlerle okuma alışkanlığı kazandıran; kelime bilgisini ve anlama becerisini okuyarak büyüten okuma platformu.",
      chips: ["Seviyeli Metinler", "Kelime Gelişimi", "Okuma Alışkanlığı"],
      rows: [
        { icon: Library, title: "Seviyene uygun metin", text: "Ne çok kolay ne çok zor; tam yerinde." },
        { icon: BookOpenText, title: "Bağlam içinde kelime", text: "Kelimeleri ezberleyerek değil okuyarak öğren." },
        { icon: Target, title: "Anlama odaklı", text: "Okuduğunu gerçekten anladığını sına." },
      ],
      primary: { label: "BabilRead'e Git", href: "https://babilread.com", external: true },
    },
  ];
}

function CtaLink({ cta, variant }: { cta: SlideCta; variant: "primary" | "secondary" }) {
  const className = cn(
    "group inline-flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-base font-semibold transition duration-200 sm:w-auto",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0b0f]",
    variant === "primary"
      ? "bg-[var(--accent)] text-zinc-950 shadow-[0_18px_44px_-14px_var(--accent)] hover:brightness-110"
      : "border border-white/20 bg-white/[0.06] text-white hover:bg-white/[0.12]",
  );
  const Icon = cta.external ? ArrowUpRight : ArrowRight;
  const content = (
    <>
      {cta.label}
      <Icon size={18} className="shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
    </>
  );

  if (cta.external) {
    return (
      <a href={cta.href} target="_blank" rel="noopener noreferrer" className={className}>
        {content}
        <span className="sr-only"> (yeni sekmede açılır)</span>
      </a>
    );
  }

  return (
    <Link href={cta.href} className={className}>
      {content}
    </Link>
  );
}

function SitePreview({ slide }: { slide: Slide }) {
  return (
    <div className="relative hidden lg:block">
      <div className="absolute -inset-6 rounded-[40px] bg-[var(--accent)] opacity-[0.07] blur-3xl" aria-hidden />
      <div className="relative overflow-hidden rounded-[28px] border border-white/12 bg-[#0d1017]/90 shadow-[0_24px_70px_rgba(0,0,0,0.4)]">
        <div className="flex items-center gap-3 border-b border-white/8 bg-white/[0.03] px-4 py-3">
          <div className="flex gap-1.5" aria-hidden>
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          </div>
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-white/8 bg-black/30 px-3 py-1.5 text-xs text-slate-300">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" aria-hidden />
            <span className="truncate">{slide.domain}</span>
          </div>
        </div>

        <div className="p-5">
          <div className="flex items-center gap-4">
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)] text-lg font-black tracking-tight text-zinc-950"
              aria-hidden
            >
              {slide.monogram}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xl font-black text-white">{slide.name}</p>
              <p className="mt-0.5 truncate text-xs text-slate-400">{slide.eyebrow}</p>
            </div>
          </div>

          <ul className="mt-5 space-y-2.5">
            {slide.rows.map((row) => (
              <li key={row.title} className="flex items-start gap-3 rounded-2xl border border-white/8 bg-white/[0.035] p-3.5">
                <div className="rounded-xl border border-white/8 bg-black/30 p-2 text-[var(--accent)]">
                  <row.icon size={16} aria-hidden />
                </div>
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold text-white">{row.title}</p>
                  <p className="mt-0.5 text-xs leading-5 text-slate-400">{row.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export function HeroSlider(props: HeroSliderProps) {
  const slides = buildSlides(props);
  const count = slides.length;

  const [active, setActive] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const railRef = useRef<HTMLDivElement>(null);
  const swipeStartX = useRef<number | null>(null);

  const paused = userPaused || hovering || focusWithin;

  const goTo = useCallback((index: number) => setActive(((index % count) + count) % count), [count]);
  const next = useCallback(() => setActive((current) => (current + 1) % count), [count]);
  const prev = useCallback(() => setActive((current) => (current - 1 + count) % count), [count]);

  // Keep the active tab visible inside the horizontally scrolling rail (mobile)
  // without scrolling the page itself.
  useEffect(() => {
    const rail = railRef.current;
    const tab = rail?.children[active] as HTMLElement | undefined;
    if (!rail || !tab) return;
    const target = tab.offsetLeft - (rail.clientWidth - tab.clientWidth) / 2;
    rail.scrollTo({ left: target, behavior: "smooth" });
  }, [active]);

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      next();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      prev();
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse") return;
    swipeStartX.current = event.clientX;
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    const start = swipeStartX.current;
    swipeStartX.current = null;
    if (start === null) return;
    const delta = event.clientX - start;
    if (Math.abs(delta) < 48) return;
    if (delta < 0) next();
    else prev();
  }

  const activeSlide = slides[active];
  const controlClass =
    "inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/12 bg-white/[0.05] text-white transition hover:bg-white/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70";

  return (
    <section
      className="relative overflow-hidden px-4 pt-10 sm:px-6 md:pt-14"
      aria-roledescription="carousel"
      aria-label="Bilal Hoca girişimleri"
      onKeyDown={handleKeyDown}
    >
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/30 to-transparent" />
      </div>

      <div className="mx-auto max-w-7xl">
        <div
          className="relative overflow-hidden rounded-[32px] border border-white/10 bg-[linear-gradient(135deg,rgba(18,20,28,0.98),rgba(10,11,15,0.96)_55%,rgba(16,17,23,0.95))] shadow-[0_30px_120px_rgba(0,0,0,0.45)] md:rounded-[40px]"
          style={{ "--accent": activeSlide.accent } as CSSProperties}
          onPointerEnter={(event) => event.pointerType === "mouse" && setHovering(true)}
          onPointerLeave={() => setHovering(false)}
          onFocus={() => setFocusWithin(true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocusWithin(false);
          }}
        >
          {/* Ambient glow follows the active venture's accent */}
          <div
            className="pointer-events-none absolute -right-24 -top-32 h-[26rem] w-[26rem] rounded-full bg-[var(--accent)] opacity-[0.10] blur-[110px] transition-colors duration-700"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute -bottom-40 left-1/4 h-72 w-72 rounded-full bg-[var(--accent)] opacity-[0.05] blur-[100px] transition-colors duration-700"
            aria-hidden
          />

          {/* Top bar */}
          <div className="relative flex items-center justify-between gap-4 px-5 pt-5 md:px-10 md:pt-8 xl:px-14">
            <p className="min-w-0 truncate text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400">
              <span className="sm:hidden">Ekosistem</span>
              <span className="hidden sm:inline">Bilal Hoca Ekosistemi</span>
              <span className="hidden text-slate-600 sm:inline"> · {count} girişim, tek vizyon</span>
            </p>
            <div className="flex shrink-0 items-center gap-2">
              <span className="mr-1 text-xs tabular-nums text-slate-400" aria-hidden>
                <span className="font-semibold text-white">{String(active + 1).padStart(2, "0")}</span> / {String(count).padStart(2, "0")}
              </span>
              <button
                type="button"
                className={controlClass}
                onClick={() => setUserPaused((value) => !value)}
                aria-label={userPaused ? "Otomatik geçişi başlat" : "Otomatik geçişi durdur"}
              >
                {userPaused ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}
              </button>
              <button type="button" className={controlClass} onClick={prev} aria-label="Önceki girişim">
                <ChevronLeft size={18} aria-hidden />
              </button>
              <button type="button" className={controlClass} onClick={next} aria-label="Sonraki girişim">
                <ChevronRight size={18} aria-hidden />
              </button>
            </div>
          </div>

          {/* Slides: stacked in one grid cell so the card keeps a stable height */}
          <div
            className="relative grid touch-pan-y px-5 pb-8 pt-7 md:px-10 md:pb-12 md:pt-10 xl:px-14"
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={() => (swipeStartX.current = null)}
          >
            {slides.map((slide, index) => {
              const isActive = index === active;
              const Heading = index === 0 ? "h1" : "h2";
              return (
                <div
                  key={slide.id}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${index + 1} / ${count}: ${slide.name}`}
                  aria-hidden={!isActive}
                  inert={!isActive}
                  style={{ "--accent": slide.accent } as CSSProperties}
                  className={cn(
                    "col-start-1 row-start-1 grid gap-10 transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none lg:grid-cols-[minmax(0,1.1fr)_minmax(0,400px)] lg:items-center",
                    isActive ? "opacity-100" : "pointer-events-none translate-x-4 opacity-0",
                  )}
                >
                  <div className="min-w-0">
                    <div className="inline-flex max-w-full items-center gap-2.5 rounded-full border border-white/12 bg-white/[0.05] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)] sm:text-[11px] sm:tracking-[0.2em]">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]" aria-hidden />
                      <span className="min-w-0">{slide.eyebrow}</span>
                    </div>

                    <Heading className="mt-6 max-w-3xl text-[2.5rem] font-black leading-[1.02] tracking-tight text-white sm:text-5xl md:text-6xl xl:text-7xl">
                      <span className="block">{slide.titleLead}</span>
                      <span className="mt-1 block text-[var(--accent)]">{slide.titleAccent}</span>
                    </Heading>

                    <p className="mt-6 max-w-2xl text-base leading-8 text-slate-300 md:text-lg">{slide.text}</p>

                    <ul className="mt-6 flex flex-wrap gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-slate-300">
                      {slide.chips.map((chip) => (
                        <li key={chip} className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                          {chip}
                        </li>
                      ))}
                    </ul>

                    <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                      <CtaLink cta={slide.primary} variant="primary" />
                      {slide.secondary ? <CtaLink cta={slide.secondary} variant="secondary" /> : null}
                      {slide.primary.external ? (
                        <span className="text-center text-sm text-slate-500 sm:ml-1 sm:text-left">{slide.domain}</span>
                      ) : null}
                    </div>
                  </div>

                  <SitePreview slide={slide} />
                </div>
              );
            })}
          </div>

          {/* Venture rail: navigation + autoplay progress */}
          <div className="relative border-t border-white/8 bg-black/20">
            <div
              ref={railRef}
              className="flex overflow-x-auto [scrollbar-width:none] lg:grid lg:grid-cols-9 lg:overflow-visible [&::-webkit-scrollbar]:hidden"
            >
              {slides.map((slide, index) => {
                const isActive = index === active;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => goTo(index)}
                    aria-current={isActive ? "true" : undefined}
                    aria-label={`${slide.name} slaytına geç`}
                    style={{ "--accent": slide.accent } as CSSProperties}
                    className={cn(
                      "group relative min-w-[8.25rem] shrink-0 px-4 pb-4 pt-5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70 lg:min-w-0",
                      isActive ? "bg-white/[0.04]" : "hover:bg-white/[0.03]",
                    )}
                  >
                    <span className="absolute inset-x-0 top-0 h-[3px] bg-white/[0.06]" aria-hidden>
                      {isActive ? (
                        <span
                          key={active}
                          className="hero-slider-progress block h-full origin-left bg-[var(--accent)]"
                          style={{
                            animationDuration: `${SLIDE_DURATION_MS}ms`,
                            animationPlayState: paused ? "paused" : "running",
                          }}
                          onAnimationEnd={next}
                        />
                      ) : null}
                    </span>
                    <span
                      className={cn(
                        "block text-[10px] font-semibold tabular-nums tracking-[0.2em] transition",
                        isActive ? "text-[var(--accent)]" : "text-slate-600",
                      )}
                      aria-hidden
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span
                      className={cn(
                        "mt-1 block truncate text-sm font-semibold transition",
                        isActive ? "text-white" : "text-slate-400 group-hover:text-slate-200",
                      )}
                    >
                      {slide.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
