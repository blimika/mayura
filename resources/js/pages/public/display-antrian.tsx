import { Head, usePage } from '@inertiajs/react';
import {
    Activity,
    ArrowRight,
    Building2,
    CalendarDays,
    CheckCircle2,
    Clock,
    MapPin,
    Maximize2,
    Minimize2,
    QrCode,
    Radio,
    Sparkles,
    Timer,
    UserCheck,
    Users,
    Volume2,
    VolumeX,
    WifiOff,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MayuraLogo } from '@/components/MayuraLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { status as queueStatusRoute } from '@/routes/public/queue-display';
import type {
    PublicSatkerInfo,
    QueueServingPstItem,
    QueueStatusPayload,
} from '@/types';

type Props = {
    satker: PublicSatkerInfo;
    initialQueueStatus: QueueStatusPayload;
    guestbookUrl: string;
    guestbookQrDataUri: string;
};

const DIGIT_WORDS: Record<string, string> = {
    '0': 'kosong',
    '1': 'satu',
    '2': 'dua',
    '3': 'tiga',
    '4': 'empat',
    '5': 'lima',
    '6': 'enam',
    '7': 'tujuh',
    '8': 'delapan',
    '9': 'sembilan',
};

function formatQueueAnnouncement(queueNumber: string): string {
    const clean = queueNumber.trim().toUpperCase();
    const parts = clean.split('-');

    if (parts.length === 2) {
        const prefixSpelled = parts[0].split('').join(' ');
        const digitsSpelled = parts[1]
            .split('')
            .map((ch) => DIGIT_WORDS[ch] ?? ch)
            .join(' ');
        return `Nomor antrian, ${prefixSpelled}, ${digitsSpelled}, silakan menuju meja pelayanan.`;
    }

    const spokenChars = clean
        .split('')
        .map((ch) => DIGIT_WORDS[ch] ?? ch)
        .join(' ');
    return `Nomor antrian, ${spokenChars}, silakan menuju meja pelayanan.`;
}

function playTwoToneChime(audioCtx: AudioContext | null): void {
    if (!audioCtx) {
        return;
    }

    try {
        if (audioCtx.state === 'suspended') {
            void audioCtx.resume();
        }

        const now = audioCtx.currentTime;
        const notes = [
            { freq: 783.99, start: 0, duration: 0.25 },
            { freq: 1046.5, start: 0.22, duration: 0.42 },
        ];

        for (const note of notes) {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(note.freq, now + note.start);

            gain.gain.setValueAtTime(0.0001, now + note.start);
            gain.gain.exponentialRampToValueAtTime(
                0.18,
                now + note.start + 0.03,
            );
            gain.gain.exponentialRampToValueAtTime(
                0.0001,
                now + note.start + note.duration,
            );

            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(now + note.start);
            osc.stop(now + note.start + note.duration + 0.02);
        }
    } catch {
        // Ignore audio hardware restrictions silently
    }
}

function formatClockHHMM(iso: string | null | undefined): string | null {
    if (!iso) {
        return null;
    }

    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) {
        return null;
    }

    return parsed.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    });
}

function formatWaitingDuration(
    checkinIso: string,
    nowDate: Date,
): string | null {
    const start = new Date(checkinIso).getTime();
    if (Number.isNaN(start)) {
        return null;
    }
    const mins = Math.max(0, Math.floor((nowDate.getTime() - start) / 60000));
    if (mins < 1) {
        return 'Baru masuk';
    }
    if (mins < 60) {
        return `${mins} mnt`;
    }
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    return rem > 0 ? `${hrs}j ${rem}m` : `${hrs} jam`;
}

export default function DisplayAntrian({
    satker,
    initialQueueStatus,
    guestbookUrl,
    guestbookQrDataUri,
}: Props) {
    const { mayura } = usePage().props;
    const appName = mayura?.name || 'MAYURA';
    const appAcronym =
        mayura?.acronym ||
        'Manajemen Akses Yang Unggul, Ramah, dan Akuntabel';
    const appSlogan =
        mayura?.slogan || 'Satu Pintu untuk Semua Layanan dan Kunjungan';

    const [queueData, setQueueData] =
        useState<QueueStatusPayload>(initialQueueStatus);
    const [clockNow, setClockNow] = useState<Date>(() => new Date());
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isMuted, setIsMuted] = useState(false);
    const [audioUnlocked, setAudioUnlocked] = useState(false);
    const [isConnected, setIsConnected] = useState(true);
    const [highlightedIds, setHighlightedIds] = useState<number[]>([]);

    const audioCtxRef = useRef<AudioContext | null>(null);
    const speechTimeoutRef = useRef<number | null>(null);
    const highlightTimersRef = useRef<Map<number, number>>(new Map());
    const lastSnapshotRef = useRef<
        Map<number, { call_count: number; called_at: string | null }>
    >(
        new Map(
            initialQueueStatus.serving_pst.map((item) => [
                item.id,
                { call_count: item.call_count, called_at: item.called_at },
            ]),
        ),
    );

    const isMutedRef = useRef(isMuted);
    const audioUnlockedRef = useRef(audioUnlocked);
    useEffect(() => {
        isMutedRef.current = isMuted;
        audioUnlockedRef.current = audioUnlocked;
    }, [isMuted, audioUnlocked]);

    // Real-time Indonesian digital clock (1s)
    useEffect(() => {
        const timer = window.setInterval(() => {
            setClockNow(new Date());
        }, 1000);
        return () => window.clearInterval(timer);
    }, []);

    // Track browser fullscreen state
    useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(Boolean(document.fullscreenElement));
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => {
            document.removeEventListener(
                'fullscreenchange',
                handleFullscreenChange,
            );
        };
    }, []);

    const unlockAudio = useCallback(() => {
        try {
            const Ctx =
                window.AudioContext ||
                (
                    window as unknown as {
                        webkitAudioContext?: typeof AudioContext;
                    }
                ).webkitAudioContext;
            if (Ctx && !audioCtxRef.current) {
                audioCtxRef.current = new Ctx();
            }
            if (audioCtxRef.current?.state === 'suspended') {
                void audioCtxRef.current.resume();
            }
            setAudioUnlocked(true);
            setIsMuted(false);
            playTwoToneChime(audioCtxRef.current);
        } catch {
            setAudioUnlocked(true);
        }
    }, []);

    const announceCall = useCallback((item: QueueServingPstItem) => {
        if (isMutedRef.current || !audioUnlockedRef.current) {
            return;
        }

        playTwoToneChime(audioCtxRef.current);

        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            if (speechTimeoutRef.current !== null) {
                window.clearTimeout(speechTimeoutRef.current);
            }
            speechTimeoutRef.current = window.setTimeout(() => {
                try {
                    window.speechSynthesis.cancel();
                    const utterance = new SpeechSynthesisUtterance(
                        formatQueueAnnouncement(item.queue_number),
                    );
                    utterance.lang = 'id-ID';
                    utterance.rate = 0.95;
                    utterance.pitch = 1.0;
                    window.speechSynthesis.speak(utterance);
                } catch {
                    // Ignore TTS failures silently
                }
            }, 650);
        }
    }, []);

    const triggerHighlight = useCallback((ids: number[]) => {
        if (ids.length === 0) {
            return;
        }

        setHighlightedIds((prev) => Array.from(new Set([...prev, ...ids])));

        for (const id of ids) {
            const existingTimer = highlightTimersRef.current.get(id);
            if (existingTimer !== undefined) {
                window.clearTimeout(existingTimer);
            }
            const timerId = window.setTimeout(() => {
                setHighlightedIds((prev) =>
                    prev.filter((itemId) => itemId !== id),
                );
                highlightTimersRef.current.delete(id);
            }, 6000);
            highlightTimersRef.current.set(id, timerId);
        }
    }, []);

    const applyUpdatedStatus = useCallback(
        (nextData: QueueStatusPayload) => {
            const prevMap = lastSnapshotRef.current;
            const changedItems: QueueServingPstItem[] = [];

            for (const item of nextData.serving_pst) {
                const prev = prevMap.get(item.id);
                if (
                    !prev ||
                    item.call_count > prev.call_count ||
                    item.called_at !== prev.called_at
                ) {
                    changedItems.push(item);
                }
            }

            lastSnapshotRef.current = new Map(
                nextData.serving_pst.map((item) => [
                    item.id,
                    { call_count: item.call_count, called_at: item.called_at },
                ]),
            );

            setQueueData(nextData);

            if (changedItems.length > 0) {
                triggerHighlight(changedItems.map((i) => i.id));
                announceCall(changedItems[0]);
            }
        },
        [announceCall, triggerHighlight],
    );

    // Smart 4-second polling (pauses automatically when tab is hidden)
    useEffect(() => {
        let isMounted = true;
        let inFlight = false;
        let intervalId: number | null = null;
        const pollUrl = queueStatusRoute.url(satker.slug);

        const fetchQueueStatus = async () => {
            if (!isMounted || document.hidden || inFlight) {
                return;
            }
            inFlight = true;
            try {
                const res = await fetch(pollUrl, {
                    headers: { Accept: 'application/json' },
                    cache: 'no-store',
                });
                if (!res.ok || !isMounted) {
                    if (isMounted) setIsConnected(false);
                    return;
                }
                const json = (await res.json()) as QueueStatusPayload;
                if (isMounted) {
                    setIsConnected(true);
                    applyUpdatedStatus(json);
                }
            } catch {
                if (isMounted) setIsConnected(false);
            } finally {
                inFlight = false;
            }
        };

        const startPolling = () => {
            if (intervalId !== null) {
                window.clearInterval(intervalId);
            }
            if (!document.hidden) {
                intervalId = window.setInterval(() => {
                    void fetchQueueStatus();
                }, 4000);
            }
        };

        const handleVisibilityChange = () => {
            if (document.hidden) {
                if (intervalId !== null) {
                    window.clearInterval(intervalId);
                    intervalId = null;
                }
            } else {
                void fetchQueueStatus();
                startPolling();
            }
        };

        startPolling();
        document.addEventListener('visibilitychange', handleVisibilityChange);

        const timersMap = highlightTimersRef.current;

        return () => {
            isMounted = false;
            if (intervalId !== null) {
                window.clearInterval(intervalId);
            }
            document.removeEventListener(
                'visibilitychange',
                handleVisibilityChange,
            );
            if (speechTimeoutRef.current !== null) {
                window.clearTimeout(speechTimeoutRef.current);
            }
            for (const timer of timersMap.values()) {
                window.clearTimeout(timer);
            }
            timersMap.clear();
            if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
            }
        };
    }, [applyUpdatedStatus, satker.slug]);

    const toggleFullscreen = async () => {
        try {
            if (!document.fullscreenElement) {
                await document.documentElement.requestFullscreen();
            } else {
                await document.exitFullscreen();
            }
        } catch {
            // Fullscreen rejected by browser policy
        }
    };

    const toggleAudio = () => {
        if (!audioUnlocked) {
            unlockAudio();
            return;
        }
        setIsMuted((prev) => !prev);
    };

    const formattedDate = clockNow.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });

    const formattedTime = clockNow.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
    });

    const primaryServing = queueData.serving_pst[0] ?? null;
    const secondaryServing = queueData.serving_pst.slice(1, 3);
    const extraServingCount = Math.max(0, queueData.serving_pst.length - 3);
    const dutyRoster = queueData.duty_roster;
    const pstOfficer1 =
        dutyRoster?.pst_officers.find((o) => o.slot_number === 1) ??
        dutyRoster?.pst_officers[0] ??
        null;
    const pstOfficer2 =
        dutyRoster?.pst_officers.find((o) => o.slot_number === 2) ??
        dutyRoster?.pst_officers[1] ??
        null;

    const officeOpen = queueData.office_status?.is_open ?? true;
    const serviceHoursLabel =
        queueData.office_status?.service_hours_label ?? '08:00 – 16:00 WITA';
    const summary = queueData.summary;
    const todayEvents = queueData.today_events ?? [];
    const hasKantorSection =
        queueData.serving_kantor.length > 0 ||
        queueData.total_waiting_kantor > 0;
    const maxVisibleWaiting = hasKantorSection ? 4 : 6;
    const visibleWaitingPst = queueData.waiting_pst.slice(0, maxVisibleWaiting);
    const remainingWaitingCount = Math.max(
        0,
        queueData.total_waiting_pst - visibleWaitingPst.length,
    );
    const visibleServingKantor = queueData.serving_kantor.slice(0, 2);
    const isPrimaryHighlighted =
        primaryServing !== null && highlightedIds.includes(primaryServing.id);

    return (
        <div className="flex min-h-screen flex-col bg-gradient-to-br from-slate-100 via-slate-50 to-teal-50/40 text-foreground select-none lg:h-screen lg:overflow-hidden">
            <Head title={`Display Antrian PST — ${satker.name}`} />

            {/* Top Heritage Gradient Strip */}
            <div className="h-1 w-full shrink-0 bg-gradient-to-r from-mayura-navy via-mayura-teal to-mayura-gold" />

            {/* Header Layar TV (Compact Single-Screen) */}
            <header className="relative shrink-0 overflow-hidden bg-gradient-to-r from-[#0a1d37] via-mayura-navy to-[#123760] px-5 py-2.5 text-white shadow-md">
                <div className="pointer-events-none absolute -top-16 -left-12 size-48 rounded-full bg-mayura-teal/20 blur-3xl" />
                <div className="pointer-events-none absolute -right-10 -bottom-20 size-48 rounded-full bg-mayura-gold/15 blur-3xl" />

                <div className="relative mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 p-1.5 shadow-inner backdrop-blur-sm">
                            <MayuraLogo
                                variant="inverted"
                                size="sm"
                                showWordmark={false}
                                alt={`Logo ${appName}`}
                            />
                        </div>
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-base font-extrabold tracking-wide uppercase sm:text-xl">
                                    PELAYANAN STATISTIK TERPADU (PST)
                                </h1>
                                <Badge className="border-mayura-gold/40 bg-mayura-gold/20 px-2 py-0 font-mono text-[11px] font-semibold text-amber-200">
                                    BPS {satker.code}
                                </Badge>
                                <span
                                    className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                                        isConnected
                                            ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                                            : 'border-amber-400/40 bg-amber-500/20 text-amber-200'
                                    }`}
                                >
                                    {isConnected ? (
                                        <>
                                            <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
                                            <span>Live</span>
                                        </>
                                    ) : (
                                        <>
                                            <WifiOff className="size-3" />
                                            <span>Menyambungkan</span>
                                        </>
                                    )}
                                </span>
                            </div>
                            <p
                                className="mt-0.5 truncate text-xs font-medium text-teal-200/95 sm:text-sm"
                                data-test="tv-mayura-identity"
                            >
                                {satker.name} ·{' '}
                                <span className="font-bold text-amber-200">
                                    {appName}
                                </span>{' '}
                                <span className="hidden text-slate-300 xl:inline">
                                    — {appAcronym}
                                </span>
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        {!audioUnlocked && (
                            <Button
                                type="button"
                                size="sm"
                                onClick={unlockAudio}
                                className="h-9 rounded-xl bg-mayura-gold px-3 text-xs font-bold text-slate-950 shadow-sm hover:bg-amber-500"
                                data-test="unlock-audio-banner-btn"
                            >
                                <Volume2 className="mr-1.5 size-4" />
                                Aktifkan Suara
                            </Button>
                        )}

                        <div className="rounded-xl border border-white/15 bg-white/[0.07] px-3.5 py-1.5 text-right backdrop-blur-xs">
                            <div
                                className="flex items-center justify-end gap-1.5 font-mono text-xl font-extrabold tracking-wider text-white sm:text-2xl"
                                data-test="tv-digital-clock"
                            >
                                <Clock className="size-4 text-mayura-gold sm:size-5" />
                                <span>{formattedTime}</span>
                                <span className="rounded bg-white/10 px-1 py-0.5 text-[9px] font-semibold tracking-widest text-teal-200">
                                    WITA
                                </span>
                            </div>
                            <div className="text-[11px] font-medium text-slate-300">
                                {formattedDate}
                            </div>
                        </div>

                        <div className="flex items-center gap-1.5 border-l border-white/15 pl-3">
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                onClick={toggleAudio}
                                title={
                                    isMuted || !audioUnlocked
                                        ? 'Aktifkan Suara Panggilan'
                                        : 'Bisukan Suara Panggilan'
                                }
                                className={`size-9 rounded-xl border-white/25 text-white hover:text-white ${
                                    audioUnlocked && !isMuted
                                        ? 'bg-mayura-teal shadow-sm hover:bg-teal-600'
                                        : 'bg-white/10 hover:bg-white/20'
                                }`}
                                data-test="tv-sound-toggle"
                            >
                                {audioUnlocked && !isMuted ? (
                                    <Volume2 className="size-4" />
                                ) : (
                                    <VolumeX className="size-4" />
                                )}
                            </Button>

                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                onClick={() => void toggleFullscreen()}
                                title={
                                    isFullscreen
                                        ? 'Keluar Layar Penuh'
                                        : 'Layar Penuh (Fullscreen)'
                                }
                                className="size-9 rounded-xl border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                                data-test="tv-fullscreen-toggle"
                            >
                                {isFullscreen ? (
                                    <Minimize2 className="size-4" />
                                ) : (
                                    <Maximize2 className="size-4" />
                                )}
                            </Button>
                        </div>
                    </div>
                </div>
            </header>

            {/* Banner Kantor Tutup / Di Luar Jam Layanan (Slim) */}
            {queueData.office_status && !queueData.office_status.is_open && (
                <div
                    className="shrink-0 border-b border-amber-400/60 bg-gradient-to-r from-amber-100 via-amber-50 to-amber-100 px-5 py-1.5 text-amber-950"
                    data-test="tv-office-closed-banner"
                >
                    <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                        <span className="truncate">
                            {queueData.office_status.is_outside_service_hours
                                ? `${queueData.office_status.reason} — ${queueData.office_status.message}`
                                : `Kantor Tutup (${queueData.office_status.reason}) — Kunjungan langsung dilayani hari kerja pukul ${serviceHoursLabel}.`}
                        </span>
                        <span className="shrink-0 rounded bg-amber-200/70 px-2 py-0.5 font-mono text-[11px] font-bold">
                            Buka kembali:{' '}
                            {queueData.office_status.reopen_label ??
                                queueData.office_status.next_working_day_label}
                        </span>
                    </div>
                </div>
            )}

            {/* Strip Petugas Jaga + Ringkasan Layanan Hari Ini (Compact) */}
            <section
                className="shrink-0 border-b border-slate-200/90 bg-white/90 px-5 py-2 shadow-2xs backdrop-blur-xs"
                data-test="tv-duty-roster-bar"
            >
                <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1.5 pr-1 text-[11px] font-extrabold tracking-wider text-mayura-navy uppercase">
                            <UserCheck className="size-3.5 text-mayura-teal" />
                            <span>Petugas Jaga</span>
                        </div>

                        <div className="flex items-center gap-1.5 rounded-lg border border-amber-300/80 bg-amber-50/70 px-2.5 py-1 text-xs">
                            <Badge className="h-4 bg-mayura-gold px-1.5 text-[9px] font-bold text-slate-950 uppercase">
                                Resepsionis
                            </Badge>
                            <span
                                className="font-bold text-mayura-navy"
                                data-test="tv-duty-receptionist"
                            >
                                {dutyRoster?.receptionist?.full_name ??
                                    'Belum dijadwalkan'}
                            </span>
                        </div>

                        <div className="flex items-center gap-1.5 rounded-lg border border-mayura-teal/40 bg-teal-50/70 px-2.5 py-1 text-xs">
                            <Badge className="h-4 bg-mayura-teal px-1.5 text-[9px] font-bold text-white uppercase">
                                PST 1
                            </Badge>
                            <span
                                className="font-bold text-mayura-navy"
                                data-test="tv-duty-pst-1"
                            >
                                {pstOfficer1?.full_name ?? 'Belum dijadwalkan'}
                            </span>
                        </div>

                        <div className="flex items-center gap-1.5 rounded-lg border border-mayura-navy/20 bg-slate-50 px-2.5 py-1 text-xs">
                            <Badge className="h-4 bg-mayura-navy px-1.5 text-[9px] font-bold text-white uppercase">
                                PST 2
                            </Badge>
                            <span
                                className="font-bold text-mayura-navy"
                                data-test="tv-duty-pst-2"
                            >
                                {pstOfficer2?.full_name ?? 'Belum dijadwalkan'}
                            </span>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <div
                            className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 font-semibold ${
                                officeOpen
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                    : 'border-amber-200 bg-amber-50 text-amber-900'
                            }`}
                        >
                            <span
                                className={`size-1.5 rounded-full ${
                                    officeOpen
                                        ? 'bg-emerald-500'
                                        : 'bg-amber-500'
                                }`}
                            />
                            <span>
                                {officeOpen ? 'Buka' : 'Tutup'} ·{' '}
                                {serviceHoursLabel}
                            </span>
                        </div>

                        {summary && (
                            <>
                                <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-medium text-slate-700">
                                    <Activity className="size-3 text-mayura-navy" />
                                    <span>Hari Ini:</span>
                                    <strong className="font-mono text-mayura-navy">
                                        {summary.total_today}
                                    </strong>
                                </div>
                                <div className="flex items-center gap-1 rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-2 py-1 font-medium text-emerald-800">
                                    <CheckCircle2 className="size-3 text-emerald-600" />
                                    <span>Selesai:</span>
                                    <strong className="font-mono">
                                        {summary.completed_today}
                                    </strong>
                                </div>
                                {summary.avg_service_minutes !== null && (
                                    <div className="flex items-center gap-1 rounded-lg border border-teal-200/80 bg-teal-50/70 px-2 py-1 font-medium text-teal-900">
                                        <Timer className="size-3 text-mayura-teal" />
                                        <span>Rata-rata:</span>
                                        <strong className="font-mono">
                                            ~{summary.avg_service_minutes} mnt
                                        </strong>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </section>

            {/* Main Single-Screen Grid (No Vertical Scroll on Desktop/TV) */}
            <main className="mx-auto grid min-h-0 w-full max-w-[1680px] flex-1 gap-4 px-5 py-3.5 lg:grid-cols-12 lg:overflow-hidden">
                {/* KOLOM KIRI (7/12): SEDANG DILAYANI + AGENDA HARI INI */}
                <section
                    className="flex min-h-0 flex-col gap-3 lg:col-span-7"
                    data-test="serving-pst-section"
                >
                    <div className="flex shrink-0 items-center justify-between">
                        <h2 className="flex items-center gap-2 text-sm font-extrabold tracking-tight text-mayura-navy uppercase sm:text-base">
                            <span className="relative flex size-2.5">
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mayura-teal opacity-75" />
                                <span className="relative inline-flex size-2.5 rounded-full bg-mayura-teal" />
                            </span>
                            <span>Sedang Dilayani</span>
                        </h2>
                        <Badge
                            variant="outline"
                            className="border-mayura-teal/40 bg-teal-50 font-mono text-[11px] font-bold text-mayura-teal"
                        >
                            {queueData.serving_pst.length} Antrian Aktif
                        </Badge>
                    </div>

                    {primaryServing ? (
                        <div className="flex min-h-0 flex-1 flex-col gap-3">
                            {/* Hero Card Nomor Antrian Dipanggil */}
                            <Card
                                className={`relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden border-0 bg-gradient-to-br from-[#0a1d37] via-mayura-navy to-[#0e4259] text-white shadow-xl transition-all duration-300 ${
                                    isPrimaryHighlighted
                                        ? 'animate-mayura-call-glow ring-4 ring-mayura-gold'
                                        : 'ring-1 ring-white/10'
                                }`}
                                data-test="primary-serving-card"
                            >
                                <div className="h-1.5 w-full shrink-0 bg-gradient-to-r from-mayura-teal via-emerald-400 to-mayura-gold" />

                                <div className="pointer-events-none absolute -top-20 right-0 size-64 rounded-full bg-mayura-teal/20 blur-3xl" />
                                <div className="pointer-events-none absolute bottom-0 -left-14 size-56 rounded-full bg-mayura-gold/15 blur-3xl" />

                                <CardContent className="relative flex min-h-0 flex-1 flex-col items-center justify-center p-5 text-center xl:p-7">
                                    <div className="flex flex-wrap items-center justify-center gap-2">
                                        <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-300/35 bg-teal-400/15 px-3.5 py-1 text-xs font-bold tracking-widest text-teal-100 uppercase">
                                            <Radio className="size-3.5 animate-pulse text-emerald-300" />
                                            <span>Nomor Antrian Dipanggil</span>
                                        </span>
                                        {primaryServing.call_count > 1 && (
                                            <Badge className="bg-mayura-gold px-3 py-1 font-mono text-xs font-extrabold text-slate-950 shadow-sm">
                                                Panggilan ke-
                                                {primaryServing.call_count}
                                            </Badge>
                                        )}
                                        {formatClockHHMM(
                                            primaryServing.called_at,
                                        ) && (
                                            <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 font-mono text-xs font-medium text-slate-200">
                                                Pukul{' '}
                                                {formatClockHHMM(
                                                    primaryServing.called_at,
                                                )}
                                            </span>
                                        )}
                                    </div>

                                    <div
                                        className="my-4 font-mono text-6xl leading-none font-black tracking-widest text-white drop-shadow-[0_6px_24px_rgba(20,184,166,0.35)] sm:text-7xl xl:my-6 xl:text-[7.5rem] 2xl:text-[8.5rem]"
                                        data-test="hero-queue-number"
                                    >
                                        {primaryServing.queue_number}
                                    </div>

                                    <div className="w-full max-w-2xl space-y-2.5 rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-md xl:p-4">
                                        <div className="truncate text-base font-extrabold tracking-tight text-amber-200 sm:text-xl">
                                            {primaryServing.service_type
                                                ?.name ??
                                                'Pelayanan Statistik Terpadu'}
                                        </div>

                                        <div className="grid gap-2.5 text-left sm:grid-cols-2">
                                            <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-black/20 px-3 py-2">
                                                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-teal-200">
                                                    <Users className="size-4" />
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="text-[10px] font-medium tracking-wider text-slate-300 uppercase">
                                                        Pengunjung
                                                    </div>
                                                    <div className="truncate text-sm font-bold text-white">
                                                        {primaryServing.visitor
                                                            ?.full_name ?? '-'}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-black/20 px-3 py-2">
                                                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-mayura-teal/30 text-teal-200">
                                                    <UserCheck className="size-4" />
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="text-[10px] font-medium tracking-wider text-slate-300 uppercase">
                                                        Petugas Melayani
                                                    </div>
                                                    <div className="truncate text-sm font-bold text-white">
                                                        {primaryServing.handler
                                                            ?.full_name ??
                                                            'Petugas Meja PST'}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-teal-100">
                                            <span>
                                                Silakan menuju Meja Pelayanan
                                                Statistik Terpadu
                                            </span>
                                            <ArrowRight className="size-3.5 text-mayura-gold" />
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Grid Antrian Aktif Lainnya (bila > 1 DILAYANI bersamaan) */}
                            {secondaryServing.length > 0 && (
                                <div className="grid shrink-0 gap-2.5 sm:grid-cols-2">
                                    {secondaryServing.map((item) => (
                                        <Card
                                            key={item.id}
                                            className={`overflow-hidden bg-white shadow-sm transition-all ${
                                                highlightedIds.includes(item.id)
                                                    ? 'animate-mayura-call-glow border-2 border-mayura-gold'
                                                    : 'border border-slate-200/90'
                                            }`}
                                        >
                                            <div className="flex h-full">
                                                <div className="w-1.5 shrink-0 bg-gradient-to-b from-mayura-teal to-mayura-navy" />
                                                <CardContent className="flex flex-1 items-center justify-between gap-2 px-3 py-2.5">
                                                    <div className="min-w-0">
                                                        <div className="flex items-baseline gap-2">
                                                            <span className="font-mono text-2xl font-extrabold text-mayura-navy">
                                                                {
                                                                    item.queue_number
                                                                }
                                                            </span>
                                                            <span className="truncate text-xs font-bold text-mayura-teal">
                                                                {item
                                                                    .service_type
                                                                    ?.name ??
                                                                    'PST'}
                                                            </span>
                                                        </div>
                                                        <div className="truncate text-[11px] text-muted-foreground">
                                                            {item.visitor
                                                                ?.full_name ??
                                                                '-'}{' '}
                                                            ·{' '}
                                                            {item.handler
                                                                ?.full_name ??
                                                                'Petugas PST'}
                                                        </div>
                                                    </div>
                                                    {item.call_count > 1 && (
                                                        <Badge className="shrink-0 bg-mayura-gold px-1.5 py-0 font-mono text-[10px] font-bold text-slate-950">
                                                            {item.call_count}x
                                                        </Badge>
                                                    )}
                                                </CardContent>
                                            </div>
                                        </Card>
                                    ))}
                                    {extraServingCount > 0 && (
                                        <div className="col-span-full text-center font-mono text-[11px] font-semibold text-muted-foreground">
                                            +{extraServingCount} antrian aktif
                                            lainnya sedang dilayani
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    ) : (
                        /* State Siaga Ramah & Compact */
                        <Card
                            className="relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden border border-mayura-navy/15 bg-gradient-to-br from-white via-white to-teal-50/70 shadow-md"
                            data-test="standby-serving-card"
                        >
                            <div className="h-1.5 w-full shrink-0 bg-gradient-to-r from-mayura-navy via-mayura-teal to-mayura-gold" />
                            <div className="pointer-events-none absolute -right-16 -bottom-16 size-64 rounded-full bg-mayura-teal/10 blur-3xl" />

                            <CardContent className="relative flex min-h-0 flex-1 flex-col items-center justify-center p-6 text-center xl:p-8">
                                <div className="mb-3 flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-mayura-navy to-mayura-teal text-white shadow-lg xl:size-16">
                                    <Sparkles className="size-7 xl:size-8" />
                                </div>
                                <Badge className="mb-2 border-teal-200 bg-teal-50 px-3 py-0.5 text-[11px] font-bold tracking-wider text-mayura-teal uppercase">
                                    Ruang Tunggu Pelayanan Statistik Terpadu
                                </Badge>
                                <h3 className="text-xl font-extrabold tracking-tight text-mayura-navy sm:text-2xl xl:text-3xl">
                                    Selamat Datang di {satker.name}
                                </h3>
                                <p className="mt-1.5 max-w-xl text-xs text-muted-foreground sm:text-sm">
                                    Silakan mengambil nomor antrian di meja buku
                                    tamu atau pindai kode QR di sebelah kanan
                                    untuk registrasi mandiri melalui ponsel
                                    Anda.
                                </p>

                                {/* Alur Layanan Singkat 3 Langkah */}
                                <div className="mt-5 grid w-full max-w-2xl gap-2.5 text-left sm:grid-cols-3">
                                    <div className="rounded-xl border border-slate-200/80 bg-white/90 p-3 shadow-2xs">
                                        <div className="mb-1 flex items-center gap-2">
                                            <span className="flex size-5 items-center justify-center rounded-full bg-mayura-navy font-mono text-[11px] font-bold text-white">
                                                1
                                            </span>
                                            <span className="text-[11px] font-bold text-mayura-navy uppercase">
                                                Isi Buku Tamu
                                            </span>
                                        </div>
                                        <p className="text-[11px] leading-snug text-muted-foreground">
                                            Pindai QR atau daftar di meja
                                            resepsionis.
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-slate-200/80 bg-white/90 p-3 shadow-2xs">
                                        <div className="mb-1 flex items-center gap-2">
                                            <span className="flex size-5 items-center justify-center rounded-full bg-mayura-teal font-mono text-[11px] font-bold text-white">
                                                2
                                            </span>
                                            <span className="text-[11px] font-bold text-mayura-navy uppercase">
                                                Nomor Antrian
                                            </span>
                                        </div>
                                        <p className="text-[11px] leading-snug text-muted-foreground">
                                            Terima kode antrian &amp; pantau
                                            layar TV ini.
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-slate-200/80 bg-white/90 p-3 shadow-2xs">
                                        <div className="mb-1 flex items-center gap-2">
                                            <span className="flex size-5 items-center justify-center rounded-full bg-mayura-gold font-mono text-[11px] font-bold text-white">
                                                3
                                            </span>
                                            <span className="text-[11px] font-bold text-mayura-navy uppercase">
                                                Menuju Meja PST
                                            </span>
                                        </div>
                                        <p className="text-[11px] leading-snug text-muted-foreground">
                                            Petugas melayani kebutuhan data
                                            Anda.
                                        </p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {/* Agenda Kegiatan Hari Ini (Compact Strip) */}
                    {todayEvents.length > 0 && (
                        <Card
                            className="shrink-0 border-amber-200/90 bg-gradient-to-r from-amber-50/80 via-white to-white shadow-xs"
                            data-test="tv-today-events-card"
                        >
                            <CardContent className="px-3.5 py-2.5">
                                <div className="mb-1.5 flex items-center justify-between">
                                    <div className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider text-mayura-navy uppercase">
                                        <CalendarDays className="size-3.5 text-mayura-gold" />
                                        <span>Agenda Kegiatan Hari Ini</span>
                                    </div>
                                    <Badge
                                        variant="outline"
                                        className="border-amber-300 bg-amber-50 px-1.5 py-0 font-mono text-[10px] font-bold text-amber-800"
                                    >
                                        {todayEvents.length} Kegiatan
                                    </Badge>
                                </div>
                                <div className="grid gap-2 sm:grid-cols-3">
                                    {todayEvents.map((ev) => (
                                        <div
                                            key={ev.id}
                                            className="rounded-lg border border-amber-200/70 bg-white px-2.5 py-1.5 shadow-2xs"
                                        >
                                            <div className="flex items-center justify-between gap-1">
                                                <span className="font-mono text-[10px] font-bold text-mayura-gold">
                                                    {ev.start_time}
                                                    {ev.end_time
                                                        ? `–${ev.end_time}`
                                                        : ''}
                                                </span>
                                                <span className="flex min-w-0 items-center gap-0.5 truncate text-[10px] text-muted-foreground">
                                                    <MapPin className="size-2.5 shrink-0 text-mayura-teal" />
                                                    <span className="truncate">
                                                        {ev.location}
                                                    </span>
                                                </span>
                                            </div>
                                            <div className="mt-0.5 truncate text-xs font-bold text-mayura-navy">
                                                {ev.title}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </section>

                {/* KOLOM KANAN (5/12): DAFTAR TUNGGU + URUSAN KANTOR + QR MANDIRI */}
                <aside className="flex min-h-0 flex-col gap-3 lg:col-span-5">
                    {/* Daftar Tunggu PST */}
                    <Card
                        className="flex min-h-0 flex-1 flex-col overflow-hidden border border-slate-200/90 bg-white shadow-md"
                        data-test="waiting-pst-card"
                    >
                        <CardHeader className="flex shrink-0 flex-row items-center justify-between border-b bg-slate-50/80 px-4 py-2.5">
                            <CardTitle className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-mayura-navy uppercase sm:text-sm">
                                <Users className="size-4 text-mayura-teal" />
                                <span>Antrean Berikutnya (PST)</span>
                            </CardTitle>
                            <Badge
                                className="bg-mayura-teal px-2 py-0.5 font-mono text-[11px] font-bold text-white"
                                data-test="waiting-pst-count"
                            >
                                {queueData.total_waiting_pst} Menunggu
                            </Badge>
                        </CardHeader>
                        <CardContent className="flex min-h-0 flex-1 flex-col justify-between overflow-hidden p-3">
                            {visibleWaitingPst.length === 0 ? (
                                <div className="flex flex-1 flex-col items-center justify-center py-4 text-center">
                                    <div className="mb-1.5 flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                                        <CheckCircle2 className="size-5" />
                                    </div>
                                    <p className="text-xs font-semibold text-slate-600 sm:text-sm">
                                        Tidak ada antrean PST yang menunggu
                                    </p>
                                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                                        Meja pelayanan siap menerima pengunjung
                                        berikutnya.
                                    </p>
                                </div>
                            ) : (
                                <div className="flex min-h-0 flex-1 flex-col justify-between gap-2">
                                    <div className="space-y-1.5 overflow-hidden">
                                        {visibleWaitingPst.map((item, idx) => {
                                            const waitLabel =
                                                formatWaitingDuration(
                                                    item.checkin_at,
                                                    clockNow,
                                                );
                                            const isNext = idx === 0;

                                            return (
                                                <div
                                                    key={item.id}
                                                    className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2 transition-colors ${
                                                        isNext
                                                            ? 'border-mayura-teal/50 bg-gradient-to-r from-teal-50 via-teal-50/60 to-amber-50/40 shadow-2xs'
                                                            : 'border-slate-200/80 bg-slate-50/50'
                                                    }`}
                                                >
                                                    <div className="flex min-w-0 items-center gap-2.5">
                                                        <span
                                                            className={`flex size-6 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-bold ${
                                                                isNext
                                                                    ? 'bg-mayura-teal text-white'
                                                                    : 'bg-slate-200/80 text-slate-600'
                                                            }`}
                                                        >
                                                            {idx + 1}
                                                        </span>
                                                        <span
                                                            className={`shrink-0 font-mono font-extrabold tracking-wide text-mayura-navy ${
                                                                isNext
                                                                    ? 'text-xl'
                                                                    : 'text-lg'
                                                            }`}
                                                        >
                                                            {item.queue_number}
                                                        </span>
                                                        <span className="truncate text-xs font-semibold text-slate-700 sm:text-sm">
                                                            {item.service_type
                                                                ?.name ??
                                                                'Layanan PST'}
                                                        </span>
                                                    </div>
                                                    <div className="shrink-0 text-right">
                                                        {isNext ? (
                                                            <div className="flex items-center gap-1.5">
                                                                {waitLabel && (
                                                                    <span className="font-mono text-[10px] text-teal-800">
                                                                        {
                                                                            waitLabel
                                                                        }
                                                                    </span>
                                                                )}
                                                                <Badge className="bg-mayura-gold px-2 py-0 text-[10px] font-bold text-slate-950">
                                                                    Berikutnya
                                                                </Badge>
                                                            </div>
                                                        ) : (
                                                            <span className="font-mono text-[11px] font-semibold text-slate-500">
                                                                {formatClockHHMM(
                                                                    item.checkin_at,
                                                                )}
                                                                {waitLabel
                                                                    ? ` · ${waitLabel}`
                                                                    : ''}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {remainingWaitingCount > 0 && (
                                        <div className="shrink-0 rounded-lg bg-slate-100 py-1 text-center font-mono text-[11px] font-semibold text-slate-600">
                                            +{remainingWaitingCount} antrean PST
                                            lainnya sedang menunggu
                                        </div>
                                    )}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Ringkasan Antrian Urusan Kantor (Compact) */}
                    {hasKantorSection && (
                        <Card
                            className="shrink-0 overflow-hidden border-mayura-orange/35 bg-gradient-to-br from-orange-50/80 via-amber-50/40 to-white shadow-xs"
                            data-test="kantor-queue-card"
                        >
                            <CardHeader className="flex flex-row items-center justify-between border-b border-mayura-orange/20 px-4 py-2">
                                <CardTitle className="flex items-center gap-1.5 text-xs font-extrabold text-mayura-orange uppercase">
                                    <Building2 className="size-3.5" />
                                    <span>Antrean Urusan Kantor</span>
                                </CardTitle>
                                <Badge
                                    variant="outline"
                                    className="border-mayura-orange bg-white px-2 py-0 font-mono text-[11px] font-bold text-mayura-orange"
                                >
                                    {queueData.total_waiting_kantor} Menunggu
                                </Badge>
                            </CardHeader>
                            <CardContent className="space-y-1.5 p-2.5 text-xs">
                                {visibleServingKantor.length === 0 ? (
                                    <div className="py-0.5 text-center text-[11px] text-muted-foreground">
                                        {queueData.total_waiting_kantor} tamu
                                        urusan kantor sedang menunggu di
                                        resepsionis.
                                    </div>
                                ) : (
                                    visibleServingKantor.map((item) => (
                                        <div
                                            key={item.id}
                                            className="flex items-center justify-between gap-2 rounded-lg border border-mayura-orange/25 bg-white px-3 py-1.5"
                                        >
                                            <div className="min-w-0 truncate">
                                                <span className="font-mono text-xs font-extrabold text-mayura-orange">
                                                    {item.queue_number}
                                                </span>
                                                <span className="ml-2 font-semibold text-slate-800">
                                                    {item.visitor?.full_name ??
                                                        '-'}
                                                </span>
                                            </div>
                                            <span className="shrink-0 truncate text-[11px] text-muted-foreground">
                                                {item.target_employee
                                                    ?.full_name ??
                                                    item.target_unit?.name ??
                                                    item.service_type?.name ??
                                                    'Kantor'}
                                            </span>
                                        </div>
                                    ))
                                )}
                            </CardContent>
                        </Card>
                    )}

                    {/* Kartu Registrasi Mandiri QR Code (Compact) */}
                    <Card
                        className="relative shrink-0 overflow-hidden border-0 bg-gradient-to-br from-mayura-navy via-[#13365e] to-[#0e5a63] text-white shadow-md"
                        data-test="self-register-qr-card"
                    >
                        <div className="pointer-events-none absolute -top-10 -right-10 size-32 rounded-full bg-mayura-gold/20 blur-2xl" />
                        <CardContent className="relative flex items-center gap-3.5 p-3 sm:p-3.5">
                            <div className="shrink-0 rounded-xl border-2 border-white/80 bg-white p-1.5 shadow-sm">
                                <img
                                    src={guestbookQrDataUri}
                                    alt={`QR Registrasi Mandiri Buku Tamu ${satker.name}`}
                                    className="size-20 object-contain"
                                />
                            </div>
                            <div className="min-w-0 space-y-0.5">
                                <div className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold tracking-wider text-amber-200 uppercase">
                                    <QrCode className="size-3" />
                                    <span>Registrasi Mandiri</span>
                                </div>
                                <h3 className="truncate text-sm font-extrabold text-white">
                                    Isi Buku Tamu dari Ponsel Anda
                                </h3>
                                <p className="truncate font-sans text-[11px] font-semibold text-teal-200">
                                    {appName} — &ldquo;{appSlogan}&rdquo;
                                </p>
                                <p className="truncate rounded bg-black/25 px-2 py-0.5 font-mono text-[10px] font-semibold text-teal-100">
                                    {guestbookUrl}
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                </aside>
            </main>

            {/* Footer Running Text (Compact) */}
            <footer className="flex shrink-0 items-center overflow-hidden border-t border-white/15 bg-gradient-to-r from-[#0a1d37] via-mayura-navy to-[#0a1d37] text-white">
                <div className="z-10 flex shrink-0 items-center gap-1.5 bg-mayura-gold px-3.5 py-2 text-[11px] font-extrabold tracking-widest text-slate-950 uppercase shadow-md">
                    <Sparkles className="size-3" />
                    <span>Info PST</span>
                </div>
                <div className="flex-1 overflow-hidden py-2">
                    <div
                        className="animate-mayura-marquee font-sans text-xs font-medium tracking-wide sm:text-sm"
                        data-test="tv-running-ticker"
                    >
                        {appName} — {appSlogan} · Selamat datang di Pelayanan
                        Statistik Terpadu (PST) {satker.name} · Jam Operasional
                        Pelayanan: Hari Kerja pukul {serviceHoursLabel} ·{' '}
                        {satker.name} berkomitmen membangun Zona Integritas
                        menuju Wilayah Bebas dari Korupsi (WBK) dan Wilayah
                        Birokrasi Bersih Melayani (WBBM) · Seluruh layanan data
                        dasar tersedia secara gratis, cepat, akurat, dan bebas
                        gratifikasi.
                    </div>
                </div>
            </footer>
        </div>
    );
}
