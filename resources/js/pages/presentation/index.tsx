import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    BookOpen,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Download,
    Lightbulb,
    Maximize2,
    Minimize2,
    Presentation,
    Sparkles,
    StickyNote,
    UserCheck,
    Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { dashboard, home } from '@/routes';
import { index as guideIndex } from '@/routes/guide';
import {
    pdf as presentationPdf,
    pptx as presentationPptx,
} from '@/routes/presentation';
import type { PublicSatkerInfo } from '@/types';

type SlideItem = {
    number: number;
    audience: 'all' | 'pengunjung' | 'operator';
    audience_label: string;
    layout: 'cover' | 'comparison' | 'grid4' | 'steps' | 'closing';
    eyebrow: string;
    title: string;
    subtitle: string;
    highlights?: string[];
    left_title?: string;
    left_items?: string[];
    right_title?: string;
    right_items?: string[];
    cards?: Array<{ badge: string; title: string; desc: string }>;
    steps?: Array<{ step: string; title: string; desc: string }>;
    callout?: string;
    roles?: Array<{ name: string; desc: string }>;
    links?: string[];
    speaker_note?: string;
};

type PresentationPayload = {
    meta: {
        title: string;
        subtitle: string;
        app_name: string;
        satker_name: string;
        satker_code: string;
        bps_website_url: string;
    };
    slides: SlideItem[];
};

type Props = {
    presentation: PresentationPayload;
    satker?: PublicSatkerInfo | null;
};

type AudienceFilter = 'all' | 'pengunjung' | 'operator';

export default function PresentationIndex({ presentation }: Props) {
    const { auth } = usePage().props;
    const stageRef = useRef<HTMLDivElement | null>(null);

    const [audience, setAudience] = useState<AudienceFilter>('all');
    const [currentIdx, setCurrentIdx] = useState(0);
    const [showNotes, setShowNotes] = useState(true);
    const [isFullscreen, setIsFullscreen] = useState(false);

    const pengunjungCount = useMemo(
        () =>
            presentation.slides.filter(
                (s) => s.audience === 'all' || s.audience === 'pengunjung',
            ).length,
        [presentation.slides],
    );

    const operatorCount = useMemo(
        () =>
            presentation.slides.filter(
                (s) => s.audience === 'all' || s.audience === 'operator',
            ).length,
        [presentation.slides],
    );

    const visibleSlides = useMemo(() => {
        if (audience === 'all') {
            return presentation.slides;
        }
        return presentation.slides.filter(
            (s) => s.audience === 'all' || s.audience === audience,
        );
    }, [presentation.slides, audience]);

    const safeIdx = Math.min(currentIdx, Math.max(0, visibleSlides.length - 1));
    const slide = visibleSlides[safeIdx];

    const goNext = useCallback(() => {
        setCurrentIdx((prev) => Math.min(visibleSlides.length - 1, prev + 1));
    }, [visibleSlides.length]);

    const goPrev = useCallback(() => {
        setCurrentIdx((prev) => Math.max(0, prev - 1));
    }, []);

    const toggleFullscreen = useCallback(async () => {
        if (!document.fullscreenElement) {
            await stageRef.current?.requestFullscreen?.();
        } else {
            await document.exitFullscreen?.();
        }
    }, []);

    useEffect(() => {
        const onFsChange = () => {
            setIsFullscreen(Boolean(document.fullscreenElement));
        };
        document.addEventListener('fullscreenchange', onFsChange);
        return () =>
            document.removeEventListener('fullscreenchange', onFsChange);
    }, []);

    useEffect(() => {
        const handleKey = (e: KeyboardEvent) => {
            if (
                e.target instanceof HTMLInputElement ||
                e.target instanceof HTMLTextAreaElement
            ) {
                return;
            }
            if (e.key === 'ArrowRight' || e.key === ' ') {
                e.preventDefault();
                goNext();
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                goPrev();
            } else if (e.key === 'f' || e.key === 'F') {
                e.preventDefault();
                void toggleFullscreen();
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [goNext, goPrev, toggleFullscreen]);

    const handleChangeAudience = (next: AudienceFilter) => {
        setAudience(next);
        setCurrentIdx(0);
    };

    const progressPercent =
        visibleSlides.length > 0
            ? Math.round(((safeIdx + 1) / visibleSlides.length) * 100)
            : 0;

    return (
        <>
            <Head title={presentation.meta.title} />

            <div className="flex min-h-screen flex-col bg-slate-100 text-foreground dark:bg-slate-950">
                <div className="h-1.5 w-full bg-gradient-to-r from-mayura-navy via-mayura-teal to-mayura-gold" />

                {/* Top Toolbar */}
                <header className="border-b bg-mayura-navy text-white shadow-sm">
                    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
                        <div className="flex items-center gap-3">
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
                                <Presentation className="size-5" />
                            </div>
                            <div>
                                <div className="text-sm font-bold tracking-tight sm:text-base">
                                    {presentation.meta.title}
                                </div>
                                <div className="text-xs text-teal-200">
                                    {presentation.meta.satker_name} (
                                    {presentation.meta.satker_code}) · Slide{' '}
                                    {safeIdx + 1} / {visibleSlides.length}
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                size="sm"
                                variant="ghost"
                                className="text-slate-100 hover:bg-white/10 hover:text-white"
                                asChild
                            >
                                <Link href={auth.user ? dashboard() : home()}>
                                    <ArrowLeft className="mr-1.5 size-3.5" />
                                    {auth.user ? 'Dashboard' : 'Beranda'}
                                </Link>
                            </Button>
                            <Button
                                size="sm"
                                variant="outline"
                                className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                                asChild
                            >
                                <Link href={guideIndex()}>
                                    <BookOpen className="mr-1.5 size-3.5 text-teal-300" />
                                    Pedoman Lengkap
                                </Link>
                            </Button>
                            <Button
                                size="sm"
                                className="bg-amber-500 text-slate-950 hover:bg-amber-400"
                                asChild
                            >
                                <a
                                    href={presentationPptx.url({
                                        query: { audience },
                                    })}
                                    data-test="download-presentation-pptx"
                                >
                                    <Download className="mr-1.5 size-3.5" />
                                    Unduh PPTX
                                </a>
                            </Button>
                            <Button
                                size="sm"
                                className="bg-mayura-teal text-white hover:bg-teal-600"
                                asChild
                            >
                                <a
                                    href={presentationPdf.url({
                                        query: { audience, download: 1 },
                                    })}
                                    data-test="download-presentation-pdf"
                                >
                                    <Download className="mr-1.5 size-3.5" />
                                    Unduh PDF Slide
                                </a>
                            </Button>
                        </div>
                    </div>
                </header>

                <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
                    {/* Audience Filter & View Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                type="button"
                                size="sm"
                                variant={
                                    audience === 'all' ? 'default' : 'outline'
                                }
                                className={
                                    audience === 'all'
                                        ? 'bg-mayura-navy text-white'
                                        : 'bg-card'
                                }
                                onClick={() => handleChangeAudience('all')}
                                data-test="audience-all"
                            >
                                <Sparkles className="mr-1.5 size-3.5" />
                                Semua Slide ({presentation.slides.length})
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={
                                    audience === 'pengunjung'
                                        ? 'default'
                                        : 'outline'
                                }
                                className={
                                    audience === 'pengunjung'
                                        ? 'bg-mayura-orange text-white hover:bg-orange-600'
                                        : 'bg-card'
                                }
                                onClick={() =>
                                    handleChangeAudience('pengunjung')
                                }
                                data-test="audience-pengunjung"
                            >
                                <Users className="mr-1.5 size-3.5" />
                                Fokus Pengunjung ({pengunjungCount})
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={
                                    audience === 'operator'
                                        ? 'default'
                                        : 'outline'
                                }
                                className={
                                    audience === 'operator'
                                        ? 'bg-mayura-teal text-white hover:bg-teal-600'
                                        : 'bg-card'
                                }
                                onClick={() => handleChangeAudience('operator')}
                                data-test="audience-operator"
                            >
                                <UserCheck className="mr-1.5 size-3.5" />
                                Fokus Operator ({operatorCount})
                            </Button>
                        </div>

                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="bg-card"
                                onClick={() => setShowNotes((v) => !v)}
                            >
                                <StickyNote className="mr-1.5 size-3.5" />
                                {showNotes
                                    ? 'Sembunyikan Catatan'
                                    : 'Catatan Presenter'}
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="bg-card"
                                onClick={() => void toggleFullscreen()}
                            >
                                {isFullscreen ? (
                                    <Minimize2 className="mr-1.5 size-3.5" />
                                ) : (
                                    <Maximize2 className="mr-1.5 size-3.5" />
                                )}
                                {isFullscreen ? 'Keluar' : 'Layar Penuh (F)'}
                            </Button>
                        </div>
                    </div>

                    {/* Interactive Slide Canvas */}
                    {slide && (
                        <div
                            ref={stageRef}
                            className={`relative flex flex-col justify-between overflow-hidden rounded-2xl border shadow-lg ${
                                slide.layout === 'cover'
                                    ? 'bg-gradient-to-br from-mayura-navy via-slate-900 to-teal-950 text-white'
                                    : 'bg-card text-foreground'
                            } ${isFullscreen ? 'h-screen w-screen rounded-none border-0' : 'min-h-[480px] sm:min-h-[540px]'}`}
                            data-test="presentation-slide-stage"
                        >
                            {/* Top Progress Bar */}
                            <div className="h-1.5 w-full bg-muted/30">
                                <div
                                    className="h-full bg-gradient-to-r from-mayura-teal to-amber-400 transition-all duration-300"
                                    style={{ width: `${progressPercent}%` }}
                                />
                            </div>

                            {/* Slide Body */}
                            <div className="flex flex-1 flex-col justify-center p-6 sm:p-10 md:p-12">
                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                    <span
                                        className={`text-xs font-bold tracking-widest uppercase ${
                                            slide.layout === 'cover'
                                                ? 'text-teal-300'
                                                : 'text-mayura-teal'
                                        }`}
                                    >
                                        {slide.eyebrow}
                                    </span>
                                    <Badge
                                        className={
                                            slide.layout === 'cover'
                                                ? 'bg-white/15 text-amber-200'
                                                : slide.audience ===
                                                    'pengunjung'
                                                  ? 'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-200'
                                                  : slide.audience ===
                                                      'operator'
                                                    ? 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200'
                                                    : 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200'
                                        }
                                    >
                                        {slide.audience_label}
                                    </Badge>
                                </div>

                                <h1
                                    className={`font-extrabold tracking-tight ${
                                        slide.layout === 'cover'
                                            ? 'text-3xl text-white sm:text-5xl'
                                            : 'text-2xl text-mayura-navy sm:text-4xl dark:text-white'
                                    }`}
                                >
                                    {slide.title}
                                </h1>
                                <p
                                    className={`mt-2 max-w-3xl text-sm leading-relaxed sm:text-base ${
                                        slide.layout === 'cover'
                                            ? 'text-slate-200'
                                            : 'text-muted-foreground'
                                    }`}
                                >
                                    {slide.subtitle}
                                </p>

                                {/* Layout: Cover */}
                                {slide.layout === 'cover' &&
                                    slide.highlights && (
                                        <div className="mt-8 grid gap-3 sm:max-w-2xl">
                                            {slide.highlights.map((item, i) => (
                                                <div
                                                    key={i}
                                                    className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm font-medium text-white backdrop-blur-xs sm:text-base"
                                                >
                                                    <CheckCircle2 className="size-5 shrink-0 text-amber-300" />
                                                    <span>{item}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                {/* Layout: Comparison */}
                                {slide.layout === 'comparison' && (
                                    <div className="mt-7 grid gap-5 md:grid-cols-2">
                                        <div className="rounded-xl border-2 border-orange-300/60 bg-orange-50/40 p-5 dark:border-orange-900 dark:bg-orange-950/20">
                                            <h2 className="text-base font-bold text-mayura-navy dark:text-orange-200">
                                                {slide.left_title}
                                            </h2>
                                            <ul className="mt-3 space-y-2.5 text-sm text-foreground">
                                                {slide.left_items?.map(
                                                    (item, i) => (
                                                        <li
                                                            key={i}
                                                            className="flex items-start gap-2.5"
                                                        >
                                                            <span className="mt-1.5 size-2 shrink-0 rounded-full bg-mayura-orange" />
                                                            <span>{item}</span>
                                                        </li>
                                                    ),
                                                )}
                                            </ul>
                                        </div>

                                        <div className="rounded-xl border-2 border-mayura-teal/50 bg-teal-50/40 p-5 dark:border-teal-900 dark:bg-teal-950/25">
                                            <h2 className="text-base font-bold text-mayura-navy dark:text-teal-200">
                                                {slide.right_title}
                                            </h2>
                                            <ul className="mt-3 space-y-2.5 text-sm text-foreground">
                                                {slide.right_items?.map(
                                                    (item, i) => (
                                                        <li
                                                            key={i}
                                                            className="flex items-start gap-2.5"
                                                        >
                                                            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-mayura-teal" />
                                                            <span>{item}</span>
                                                        </li>
                                                    ),
                                                )}
                                            </ul>
                                        </div>
                                    </div>
                                )}

                                {/* Layout: Grid 4 */}
                                {slide.layout === 'grid4' && slide.cards && (
                                    <div className="mt-7 grid gap-4 sm:grid-cols-2">
                                        {slide.cards.map((card, i) => {
                                            const accentBorders = [
                                                'border-t-mayura-teal',
                                                'border-t-mayura-navy dark:border-t-blue-400',
                                                'border-t-amber-500',
                                                'border-t-mayura-orange',
                                            ];
                                            return (
                                                <div
                                                    key={i}
                                                    className={`rounded-xl border border-t-4 bg-muted/20 p-5 shadow-xs ${accentBorders[i % accentBorders.length]}`}
                                                >
                                                    <Badge
                                                        variant="secondary"
                                                        className="mb-2 font-mono text-[11px]"
                                                    >
                                                        {card.badge}
                                                    </Badge>
                                                    <h2 className="text-base font-bold text-mayura-navy dark:text-white">
                                                        {card.title}
                                                    </h2>
                                                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                                                        {card.desc}
                                                    </p>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}

                                {/* Layout: 3 Steps */}
                                {slide.layout === 'steps' && slide.steps && (
                                    <div className="mt-7 space-y-4">
                                        <div className="grid gap-4 md:grid-cols-3">
                                            {slide.steps.map((step, i) => {
                                                const stepBorders = [
                                                    'border-t-mayura-navy dark:border-t-blue-400',
                                                    'border-t-mayura-teal',
                                                    'border-t-amber-500',
                                                ];
                                                return (
                                                    <div
                                                        key={i}
                                                        className={`flex flex-col rounded-xl border border-t-4 bg-muted/20 p-5 shadow-xs ${stepBorders[i % stepBorders.length]}`}
                                                    >
                                                        <Badge className="mb-2.5 w-fit bg-mayura-teal text-white">
                                                            {step.step}
                                                        </Badge>
                                                        <h2 className="text-base font-bold text-mayura-navy dark:text-white">
                                                            {step.title}
                                                        </h2>
                                                        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                                                            {step.desc}
                                                        </p>
                                                    </div>
                                                );
                                            })}
                                        </div>

                                        {slide.callout && (
                                            <div className="flex items-start gap-2.5 rounded-xl border border-amber-300/70 bg-amber-50/70 px-4 py-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                                                <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-600" />
                                                <span>{slide.callout}</span>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Layout: Closing */}
                                {slide.layout === 'closing' && (
                                    <div className="mt-7 space-y-5">
                                        <div className="grid gap-4 md:grid-cols-3">
                                            {slide.roles?.map((role, i) => (
                                                <div
                                                    key={i}
                                                    className="rounded-xl border border-t-4 border-t-mayura-gold bg-muted/20 p-5"
                                                >
                                                    <Badge
                                                        variant="outline"
                                                        className="mb-2 font-mono text-xs"
                                                    >
                                                        Peran {role.name}
                                                    </Badge>
                                                    <h2 className="text-base font-bold text-mayura-navy dark:text-white">
                                                        {role.name}
                                                    </h2>
                                                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                                                        {role.desc}
                                                    </p>
                                                </div>
                                            ))}
                                        </div>
                                        {slide.links && (
                                            <div className="flex flex-wrap gap-2 rounded-xl bg-mayura-navy p-4 text-xs text-white">
                                                {slide.links.map((lnk, i) => (
                                                    <span
                                                        key={i}
                                                        className="rounded-lg bg-white/10 px-2.5 py-1 font-mono"
                                                    >
                                                        {lnk}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Slide Controls Bar */}
                            <div
                                className={`flex items-center justify-between border-t px-6 py-3 text-xs ${
                                    slide.layout === 'cover'
                                        ? 'border-white/15 bg-black/20 text-slate-300'
                                        : 'bg-muted/30 text-muted-foreground'
                                }`}
                            >
                                <div className="flex flex-wrap items-center gap-3">
                                    <span>
                                        {presentation.meta.app_name} ·{' '}
                                        {presentation.meta.satker_name}
                                    </span>
                                    <span className="hidden opacity-75 sm:inline">
                                        · Navigasi: ← / → · Layar Penuh: F
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={
                                            slide.layout === 'cover'
                                                ? 'secondary'
                                                : 'outline'
                                        }
                                        disabled={safeIdx === 0}
                                        onClick={goPrev}
                                        data-test="prev-slide-btn"
                                    >
                                        <ChevronLeft className="mr-1 size-4" />
                                        Sebelumnya
                                    </Button>
                                    <span className="px-2 font-mono font-semibold">
                                        {safeIdx + 1} / {visibleSlides.length}
                                    </span>
                                    <Button
                                        type="button"
                                        size="sm"
                                        className="bg-mayura-teal text-white hover:bg-teal-600"
                                        disabled={
                                            safeIdx >= visibleSlides.length - 1
                                        }
                                        onClick={goNext}
                                        data-test="next-slide-btn"
                                    >
                                        Berikutnya
                                        <ChevronRight className="ml-1 size-4" />
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Speaker Notes */}
                    {showNotes && slide?.speaker_note && (
                        <div className="flex items-start gap-3 rounded-xl border bg-card p-4 text-sm shadow-xs">
                            <StickyNote className="mt-0.5 size-4 shrink-0 text-amber-600" />
                            <div>
                                <div className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                    Catatan Presenter (Slide {safeIdx + 1})
                                </div>
                                <p className="mt-1 text-muted-foreground">
                                    {slide.speaker_note}
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Slide Quick Strip */}
                    <div className="flex gap-2 overflow-x-auto pb-2">
                        {visibleSlides.map((item, idx) => (
                            <button
                                key={item.number}
                                type="button"
                                onClick={() => setCurrentIdx(idx)}
                                className={`flex min-w-[165px] shrink-0 flex-col rounded-xl border p-2.5 text-left transition ${
                                    idx === safeIdx
                                        ? 'border-mayura-teal bg-teal-50/70 ring-2 ring-mayura-teal/30 dark:bg-teal-950/40'
                                        : 'bg-card hover:border-mayura-teal/40'
                                }`}
                            >
                                <div className="flex items-center justify-between text-[10px] font-bold text-muted-foreground uppercase">
                                    <span>Slide {idx + 1}</span>
                                    <span>{item.audience_label}</span>
                                </div>
                                <div className="mt-1 line-clamp-2 text-xs font-semibold text-foreground">
                                    {item.title}
                                </div>
                            </button>
                        ))}
                    </div>
                </main>
            </div>
        </>
    );
}
