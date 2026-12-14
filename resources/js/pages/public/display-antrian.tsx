import { Head, usePage } from '@inertiajs/react';
import {
    Clock,
    Maximize2,
    Minimize2,
    QrCode,
    Sparkles,
    UserCheck,
    Users,
    Volume2,
    VolumeX,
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
                    return;
                }
                const json = (await res.json()) as QueueStatusPayload;
                if (isMounted) {
                    applyUpdatedStatus(json);
                }
            } catch {
                // Network hiccup — next poll cycle retries silently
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
    const secondaryServing = queueData.serving_pst.slice(1);
    const dutyRoster = queueData.duty_roster;
    const pstOfficer1 =
        dutyRoster?.pst_officers.find((o) => o.slot_number === 1) ??
        dutyRoster?.pst_officers[0] ??
        null;
    const pstOfficer2 =
        dutyRoster?.pst_officers.find((o) => o.slot_number === 2) ??
        dutyRoster?.pst_officers[1] ??
        null;

    return (
        <div className="flex min-h-screen flex-col bg-mayura-canvas text-foreground select-none">
            <Head title={`Display Antrian PST — ${satker.name}`} />

            {/* Top Heritage Gradient Strip */}
            <div className="h-2 w-full bg-gradient-to-r from-mayura-navy via-mayura-teal to-mayura-gold" />

            {/* Header Layar TV */}
            <header className="bg-mayura-navy px-6 py-4 text-white shadow-md">
                <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 p-2 shadow-sm">
                            <MayuraLogo
                                variant="inverted"
                                size="md"
                                showWordmark={false}
                                alt={`Logo ${appName}`}
                            />
                        </div>
                        <div>
                            <div className="flex flex-wrap items-center gap-2.5">
                                <h1 className="text-xl font-extrabold tracking-wide uppercase sm:text-2xl">
                                    PELAYANAN STATISTIK TERPADU (PST)
                                </h1>
                                <Badge className="border-mayura-gold/40 bg-mayura-gold/20 font-mono text-xs font-semibold text-amber-200">
                                    BPS {satker.code}
                                </Badge>
                            </div>
                            <p className="mt-0.5 text-sm font-medium text-teal-200 sm:text-base">
                                {satker.name} · Sistem Informasi Antrian Ruang
                                Tunggu
                            </p>
                            <p
                                className="mt-0.5 font-sans text-xs font-medium text-slate-200/95"
                                data-test="tv-mayura-identity"
                            >
                                <span className="font-bold tracking-wide text-amber-200">
                                    {appName}
                                </span>{' '}
                                — {appAcronym}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        <div className="text-right">
                            <div
                                className="flex items-center justify-end gap-2 font-mono text-2xl font-bold tracking-wider text-white sm:text-3xl"
                                data-test="tv-digital-clock"
                            >
                                <Clock className="size-6 text-mayura-gold" />
                                <span>{formattedTime}</span>
                            </div>
                            <div className="text-xs font-medium text-slate-300 sm:text-sm">
                                {formattedDate}
                            </div>
                        </div>

                        <div className="flex items-center gap-2 border-l border-white/20 pl-4">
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
                                className={`size-11 border-white/25 text-white hover:text-white ${
                                    audioUnlocked && !isMuted
                                        ? 'bg-mayura-teal hover:bg-teal-600'
                                        : 'bg-white/10 hover:bg-white/20'
                                }`}
                                data-test="tv-sound-toggle"
                            >
                                {audioUnlocked && !isMuted ? (
                                    <Volume2 className="size-5" />
                                ) : (
                                    <VolumeX className="size-5" />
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
                                className="size-11 border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                                data-test="tv-fullscreen-toggle"
                            >
                                {isFullscreen ? (
                                    <Minimize2 className="size-5" />
                                ) : (
                                    <Maximize2 className="size-5" />
                                )}
                            </Button>
                        </div>
                    </div>
                </div>
            </header>

            {/* Banner Kantor Tutup / Di Luar Jam Layanan */}
            {queueData.office_status && !queueData.office_status.is_open && (
                <div
                    className="border-b border-amber-400/60 bg-amber-100 px-6 py-3 text-amber-950"
                    data-test="tv-office-closed-banner"
                >
                    <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 text-sm font-semibold">
                        <span>
                            {queueData.office_status.is_outside_service_hours
                                ? `${queueData.office_status.reason} — ${queueData.office_status.message}`
                                : `Kantor Tutup (${queueData.office_status.reason}) — Kunjungan langsung hanya dilayani pada hari kerja (Senin–Jumat, di luar hari libur) pukul ${queueData.office_status.service_hours_label ?? '08:00 – 16:00 WITA'}.`}
                        </span>
                        <span className="font-mono text-xs sm:text-sm">
                            Buka kembali:{' '}
                            {queueData.office_status.reopen_label ??
                                queueData.office_status.next_working_day_label}
                        </span>
                    </div>
                </div>
            )}

            {/* Banner Izin Audio Autoplay */}
            {!audioUnlocked && (
                <div className="border-b border-amber-300 bg-amber-50 px-6 py-2.5 text-amber-950">
                    <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 text-sm">
                        <div className="flex items-center gap-2 font-medium">
                            <Volume2 className="size-4 text-mayura-gold" />
                            <span>
                                Klik tombol di samping sekali agar browser
                                mengizinkan pemutaran suara panggilan antrian
                                otomatis.
                            </span>
                        </div>
                        <Button
                            type="button"
                            size="sm"
                            onClick={unlockAudio}
                            className="bg-mayura-gold text-white hover:bg-amber-600"
                            data-test="unlock-audio-banner-btn"
                        >
                            Aktifkan Suara Panggilan
                        </Button>
                    </div>
                </div>
            )}

            {/* Strip Petugas Jaga Hari Ini (1 Resepsionis + 2 Petugas PST) */}
            <section
                className="border-b border-mayura-navy/10 bg-white/95 px-6 py-3 shadow-xs"
                data-test="tv-duty-roster-bar"
            >
                <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-mayura-navy uppercase sm:text-sm">
                        <UserCheck className="size-4 text-mayura-teal" />
                        <span>Petugas Jaga Hari Ini</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                        <div className="flex items-center gap-2 rounded-xl border border-amber-300/80 bg-amber-50/70 px-3 py-1.5 text-xs sm:text-sm">
                            <Badge className="bg-mayura-gold text-[10px] font-bold text-slate-950 uppercase">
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

                        <div className="flex items-center gap-2 rounded-xl border border-mayura-teal/40 bg-teal-50/70 px-3 py-1.5 text-xs sm:text-sm">
                            <Badge className="bg-mayura-teal text-[10px] font-bold text-white uppercase">
                                Petugas PST 1
                            </Badge>
                            <span
                                className="font-bold text-mayura-navy"
                                data-test="tv-duty-pst-1"
                            >
                                {pstOfficer1?.full_name ?? 'Belum dijadwalkan'}
                            </span>
                        </div>

                        <div className="flex items-center gap-2 rounded-xl border border-mayura-navy/25 bg-slate-50 px-3 py-1.5 text-xs sm:text-sm">
                            <Badge className="bg-mayura-navy text-[10px] font-bold text-white uppercase">
                                Petugas PST 2
                            </Badge>
                            <span
                                className="font-bold text-mayura-navy"
                                data-test="tv-duty-pst-2"
                            >
                                {pstOfficer2?.full_name ?? 'Belum dijadwalkan'}
                            </span>
                        </div>
                    </div>
                </div>
            </section>

            {/* Main Widescreen Grid (60% Kiri / 40% Kanan via 5 kolom) */}
            <main className="mx-auto grid w-full max-w-[1600px] flex-1 gap-6 p-6 lg:grid-cols-5">
                {/* KOLOM KIRI (60% -> 3/5): SEDANG DILAYANI */}
                <section
                    className="flex flex-col gap-5 lg:col-span-3"
                    data-test="serving-pst-section"
                >
                    <div className="flex items-center justify-between">
                        <h2 className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-mayura-navy uppercase sm:text-xl">
                            <span className="inline-block size-3 rounded-full bg-mayura-teal" />
                            <span>Sedang Dilayani</span>
                        </h2>
                        <Badge
                            variant="outline"
                            className="border-mayura-teal/40 bg-teal-50 font-mono text-xs font-semibold text-mayura-teal"
                        >
                            {queueData.serving_pst.length} Antrian Aktif
                        </Badge>
                    </div>

                    {primaryServing ? (
                        <div className="flex flex-1 flex-col gap-5">
                            {/* Hero Card Nomor Antrian Dipanggil */}
                            <Card
                                className={`relative flex flex-1 flex-col justify-center overflow-hidden bg-white shadow-lg transition-all duration-300 ${
                                    highlightedIds.includes(primaryServing.id)
                                        ? 'animate-pulse border-4 border-mayura-gold ring-4 ring-mayura-gold/35'
                                        : 'border-2 border-mayura-navy/15'
                                }`}
                                data-test="primary-serving-card"
                            >
                                <div className="h-2.5 w-full bg-gradient-to-r from-mayura-teal via-mayura-navy to-mayura-gold" />

                                <CardContent className="flex flex-col items-center justify-center p-8 text-center sm:p-10">
                                    <div className="flex flex-wrap items-center justify-center gap-2">
                                        <Badge className="bg-mayura-navy px-4 py-1.5 text-xs font-bold tracking-widest text-white uppercase sm:text-sm">
                                            NOMOR ANTRIAN DIPANGGIL
                                        </Badge>
                                        {primaryServing.call_count > 1 && (
                                            <Badge className="bg-mayura-gold px-3 py-1.5 font-mono text-xs font-bold text-white">
                                                Dipanggil{' '}
                                                {primaryServing.call_count}x
                                            </Badge>
                                        )}
                                    </div>

                                    <div
                                        className="my-6 font-mono text-7xl font-extrabold tracking-widest text-mayura-navy sm:text-8xl xl:text-9xl"
                                        data-test="hero-queue-number"
                                    >
                                        {primaryServing.queue_number}
                                    </div>

                                    <div className="w-full max-w-2xl space-y-3 rounded-2xl border border-mayura-teal/25 bg-teal-50/60 p-5">
                                        <div className="text-lg font-bold text-mayura-teal sm:text-2xl">
                                            {primaryServing.service_type
                                                ?.name ??
                                                'Pelayanan Statistik Terpadu'}
                                        </div>

                                        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-medium text-slate-700 sm:text-base">
                                            <span className="flex items-center gap-1.5">
                                                <Users className="size-4 text-mayura-navy" />
                                                <span>
                                                    Tamu:{' '}
                                                    <strong>
                                                        {primaryServing.visitor
                                                            ?.full_name ?? '-'}
                                                    </strong>
                                                </span>
                                            </span>
                                            <span className="flex items-center gap-1.5">
                                                <UserCheck className="size-4 text-mayura-teal" />
                                                <span>
                                                    Dilayani oleh:{' '}
                                                    <strong>
                                                        {primaryServing.handler
                                                            ?.full_name ??
                                                            'Petugas Meja PST'}
                                                    </strong>
                                                </span>
                                            </span>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Grid Antrian Aktif Lainnya (bila > 1 DILAYANI bersamaan) */}
                            {secondaryServing.length > 0 && (
                                <div className="grid gap-4 sm:grid-cols-2">
                                    {secondaryServing.map((item) => (
                                        <Card
                                            key={item.id}
                                            className={`bg-white shadow-sm transition-all ${
                                                highlightedIds.includes(item.id)
                                                    ? 'animate-pulse border-2 border-mayura-gold ring-2 ring-mayura-gold/30'
                                                    : 'border'
                                            }`}
                                        >
                                            <CardContent className="flex items-center justify-between gap-3 p-4">
                                                <div>
                                                    <div className="font-mono text-3xl font-bold text-mayura-navy">
                                                        {item.queue_number}
                                                    </div>
                                                    <div className="text-sm font-semibold text-mayura-teal">
                                                        {item.service_type
                                                            ?.name ?? 'PST'}
                                                    </div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {item.visitor
                                                            ?.full_name ??
                                                            '-'}{' '}
                                                        · Petugas:{' '}
                                                        {item.handler
                                                            ?.full_name ??
                                                            'PST'}
                                                    </div>
                                                </div>
                                                {item.call_count > 1 && (
                                                    <Badge
                                                        variant="outline"
                                                        className="border-mayura-gold font-mono text-xs text-mayura-gold"
                                                    >
                                                        {item.call_count}x
                                                    </Badge>
                                                )}
                                            </CardContent>
                                        </Card>
                                    ))}
                                </div>
                            )}
                        </div>
                    ) : (
                        /* State Siaga Ramah */
                        <Card
                            className="flex flex-1 flex-col justify-center border-2 border-dashed border-mayura-navy/20 bg-white shadow-sm"
                            data-test="standby-serving-card"
                        >
                            <CardContent className="flex flex-col items-center justify-center p-10 text-center">
                                <div className="mb-5 flex size-20 items-center justify-center rounded-3xl bg-teal-50 text-mayura-teal">
                                    <Sparkles className="size-10" />
                                </div>
                                <h3 className="text-2xl font-bold text-mayura-navy sm:text-3xl">
                                    Selamat Datang di Ruang Tunggu PST
                                </h3>
                                <p className="mt-3 max-w-xl text-base text-muted-foreground sm:text-lg">
                                    Silakan Mengambil Nomor Antrian di Meja Buku
                                    Tamu atau Pindai Kode QR di Samping.
                                </p>
                            </CardContent>
                        </Card>
                    )}
                </section>

                {/* KOLOM KANAN (40% -> 2/5): DAFTAR TUNGGU + URUSAN KANTOR + QR MANDIRI */}
                <aside className="flex flex-col gap-5 lg:col-span-2">
                    {/* Daftar Tunggu PST */}
                    <Card
                        className="flex-1 border bg-white shadow-sm"
                        data-test="waiting-pst-card"
                    >
                        <CardHeader className="flex flex-row items-center justify-between border-b pb-3">
                            <CardTitle className="text-base font-bold text-mayura-navy uppercase">
                                Antrean Berikutnya (PST)
                            </CardTitle>
                            <Badge
                                className="bg-mayura-teal font-mono text-xs font-bold text-white"
                                data-test="waiting-pst-count"
                            >
                                {queueData.total_waiting_pst} Menunggu
                            </Badge>
                        </CardHeader>
                        <CardContent className="p-4">
                            {queueData.waiting_pst.length === 0 ? (
                                <div className="py-8 text-center text-sm text-muted-foreground">
                                    Tidak ada antrean PST yang menunggu saat
                                    ini.
                                </div>
                            ) : (
                                <div className="space-y-2.5">
                                    {queueData.waiting_pst.map((item, idx) => (
                                        <div
                                            key={item.id}
                                            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                                                idx === 0
                                                    ? 'border-mayura-teal/50 bg-teal-50/70'
                                                    : 'bg-slate-50/60'
                                            }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <span className="font-mono text-xl font-extrabold text-mayura-navy">
                                                    {item.queue_number}
                                                </span>
                                                <span className="text-sm font-medium text-slate-700">
                                                    {item.service_type?.name ??
                                                        'Layanan PST'}
                                                </span>
                                            </div>
                                            {idx === 0 ? (
                                                <Badge className="bg-mayura-gold text-[11px] font-semibold text-white">
                                                    Berikutnya
                                                </Badge>
                                            ) : (
                                                <span className="font-mono text-xs text-muted-foreground">
                                                    {new Date(
                                                        item.checkin_at,
                                                    ).toLocaleTimeString(
                                                        'id-ID',
                                                        {
                                                            hour: '2-digit',
                                                            minute: '2-digit',
                                                        },
                                                    )}
                                                </span>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Ringkasan Antrian Urusan Kantor */}
                    {(queueData.serving_kantor.length > 0 ||
                        queueData.total_waiting_kantor > 0) && (
                        <Card
                            className="border-mayura-orange/35 bg-orange-50/45 shadow-sm"
                            data-test="kantor-queue-card"
                        >
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardTitle className="text-sm font-bold text-mayura-orange uppercase">
                                    Antrean Urusan Kantor
                                </CardTitle>
                                <Badge
                                    variant="outline"
                                    className="border-mayura-orange font-mono text-xs text-mayura-orange"
                                >
                                    {queueData.total_waiting_kantor} Menunggu
                                </Badge>
                            </CardHeader>
                            <CardContent className="space-y-2 text-xs">
                                {queueData.serving_kantor.map((item) => (
                                    <div
                                        key={item.id}
                                        className="flex items-center justify-between rounded-lg border border-mayura-orange/25 bg-white px-3 py-2"
                                    >
                                        <div>
                                            <span className="font-mono text-sm font-bold text-mayura-orange">
                                                {item.queue_number}
                                            </span>
                                            <span className="ml-2 font-medium text-slate-800">
                                                {item.visitor?.full_name ?? '-'}
                                            </span>
                                        </div>
                                        <span className="text-muted-foreground">
                                            {item.target_employee?.full_name ??
                                                item.target_unit?.name ??
                                                item.service_type?.name ??
                                                'Kantor'}
                                        </span>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    )}

                    {/* Kartu Registrasi Mandiri QR Code */}
                    <Card
                        className="border-mayura-navy/20 bg-white shadow-sm"
                        data-test="self-register-qr-card"
                    >
                        <CardContent className="flex items-center gap-4 p-4">
                            <div className="shrink-0 rounded-xl border bg-white p-1.5 shadow-xs">
                                <img
                                    src={guestbookQrDataUri}
                                    alt={`QR Registrasi Mandiri Buku Tamu ${satker.name}`}
                                    className="size-24 object-contain sm:size-28"
                                />
                            </div>
                            <div className="space-y-1">
                                <div className="flex items-center gap-1.5 text-xs font-bold text-mayura-teal uppercase">
                                    <QrCode className="size-4" />
                                    <span>Registrasi Mandiri</span>
                                </div>
                                <h3 className="text-sm font-bold text-mayura-navy sm:text-base">
                                    Isi Buku Tamu dari Ponsel Anda
                                </h3>
                                <p className="font-sans text-[11px] font-semibold text-mayura-teal">
                                    {appName} — &ldquo;{appSlogan}&rdquo;
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    Pindai QR untuk mengambil nomor antrian atau
                                    membuka:
                                </p>
                                <p className="font-mono text-[11px] font-semibold break-all text-mayura-navy">
                                    {guestbookUrl}
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                </aside>
            </main>

            {/* Footer Running Text */}
            <footer className="overflow-hidden border-t border-white/15 bg-mayura-navy py-3 text-white">
                <div
                    className="animate-mayura-marquee font-sans text-sm font-medium tracking-wide"
                    data-test="tv-running-ticker"
                >
                    {appName} — {appSlogan} · Selamat datang di Pelayanan
                    Statistik Terpadu (PST) {satker.name} · Jam Operasional
                    Pelayanan: Senin–Kamis pukul 08.00–15.30 &amp; Jumat pukul
                    08.00–16.00 · {satker.name} berkomitmen membangun Zona
                    Integritas menuju Wilayah Bebas dari Korupsi (WBK) dan
                    Wilayah Birokrasi Bersih Melayani (WBBM) · Seluruh layanan
                    data dasar tersedia secara gratis, cepat, akurat, dan bebas
                    gratifikasi.
                </div>
            </footer>
        </div>
    );
}
