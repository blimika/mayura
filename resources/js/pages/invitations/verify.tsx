import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    CalendarDays,
    Camera,
    CheckCircle2,
    KeyRound,
    PenTool,
    QrCode,
    ScanBarcode,
    Sparkles,
    Users,
    XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { QrScannerModal } from '@/components/QrScannerModal';
import {
    SignaturePadModal,
    type SignatureTargetInvitation,
} from '@/components/SignaturePadModal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { dashboard } from '@/routes';
import { show as showEvent } from '@/routes/events';
import { verify as verifyRoute } from '@/routes/invitations';
import { store as verifyStore } from '@/routes/invitations/verify';
import type { RecentCheckInItem, VerificationResult } from '@/types';

type ActiveEventSummary = {
    id: number;
    event_code: string;
    title: string;
    event_date: string;
    location: string;
    invitations_count: number;
    attended_count: number;
};

type Props = {
    activeEvents: ActiveEventSummary[];
    recentCheckIns: RecentCheckInItem[];
    verificationResult?: VerificationResult | null;
};

export default function VerifyInvitations({
    activeEvents,
    recentCheckIns,
    verificationResult,
}: Props) {
    const [activeFocus, setActiveFocus] = useState<'qr' | 'manual'>('qr');
    const [scannerOpen, setScannerOpen] = useState(false);
    const [qrInput, setQrInput] = useState('');
    const [manualCode, setManualCode] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [result, setResult] = useState<VerificationResult | null>(
        verificationResult ?? null,
    );
    const [signingInvitation, setSigningInvitation] =
        useState<SignatureTargetInvitation | null>(null);

    const qrInputRef = useRef<HTMLInputElement>(null);
    const manualInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (verificationResult !== undefined) {
            setResult(verificationResult ?? null);
            if (
                verificationResult?.outcome === 'VERIFIED' &&
                verificationResult.invitation &&
                verificationResult.invitation.event?.requires_signature !==
                    false &&
                !verificationResult.invitation.has_signature
            ) {
                setSigningInvitation({
                    id: verificationResult.invitation.id,
                    invitee_name: verificationResult.invitation.invitee_name,
                    invitee_institution:
                        verificationResult.invitation.invitee_institution,
                    invitee_position:
                        verificationResult.invitation.invitee_position,
                    invite_code: verificationResult.invitation.invite_code,
                });
            }
        }
    }, [verificationResult]);

    const focusMode = (mode: 'qr' | 'manual') => {
        setActiveFocus(mode);
        if (mode === 'qr') {
            qrInputRef.current?.focus();
        } else {
            manualInputRef.current?.focus();
        }
    };

    const submitVerification = useCallback(
        (code: string, confirmDifferentDate = false) => {
            const trimmed = code.trim();
            if (!trimmed) {
                return;
            }

            setSubmitting(true);
            router.post(
                verifyStore.url(),
                {
                    code: trimmed,
                    confirm_different_date: confirmDifferentDate,
                },
                {
                    preserveScroll: true,
                    preserveState: true,
                    onSuccess: () => {
                        setQrInput('');
                        setManualCode('');
                    },
                    onFinish: () => setSubmitting(false),
                },
            );
        },
        [],
    );

    const handleQrScanDetected = useCallback(
        (decodedText: string) => {
            setQrInput(decodedText);
            submitVerification(decodedText, false);
        },
        [submitVerification],
    );

    const totalInvitations = activeEvents.reduce(
        (sum, ev) => sum + ev.invitations_count,
        0,
    );
    const totalAttended = activeEvents.reduce(
        (sum, ev) => sum + ev.attended_count,
        0,
    );
    const attendancePercent =
        totalInvitations > 0
            ? Math.round((totalAttended / totalInvitations) * 100)
            : 0;

    return (
        <>
            <Head title="Verifikasi Undangan" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <div className="flex items-center gap-2">
                            <Badge className="bg-mayura-gold/15 text-mayura-gold hover:bg-mayura-gold/20">
                                Resepsionis &amp; Check-In Undangan
                            </Badge>
                        </div>
                        <h1 className="mt-1 flex items-center gap-2.5 text-2xl font-bold tracking-tight text-mayura-navy dark:text-white">
                            <QrCode className="size-6 text-mayura-gold" />
                            <span>Meja Verifikasi Undangan</span>
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Pindai QR Code kamera / handheld atau masukkan kode
                            pendek WhatsApp tamu untuk check-in otomatis ke buku
                            tamu.
                        </p>
                    </div>

                    <div className="flex gap-2">
                        <Button
                            type="button"
                            variant={
                                activeFocus === 'qr' ? 'default' : 'outline'
                            }
                            size="sm"
                            onClick={() => focusMode('qr')}
                            data-test="tab-qr-scan"
                        >
                            <Camera className="mr-1.5 size-4" />
                            Fokus Scan QR
                        </Button>
                        <Button
                            type="button"
                            variant={
                                activeFocus === 'manual' ? 'default' : 'outline'
                            }
                            size="sm"
                            onClick={() => focusMode('manual')}
                            data-test="tab-manual-code"
                        >
                            <KeyRound className="mr-1.5 size-4" />
                            Fokus Kode WA
                        </Button>
                    </div>
                </div>

                {/* Split-Screen Grid */}
                <div className="grid gap-6 lg:grid-cols-12">
                    {/* SISI KIRI: Kamera html5-qrcode + Bingkai Sudut Emas + Kode Manual WA */}
                    <div className="space-y-6 lg:col-span-6 xl:col-span-7">
                        <Card
                            className={`overflow-hidden border-2 transition ${
                                activeFocus === 'qr'
                                    ? 'border-mayura-gold/70 shadow-md'
                                    : 'border-border shadow-xs'
                            }`}
                        >
                            <div className="h-1.5 w-full bg-mayura-gold" />
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-lg">
                                    <Camera className="size-5 text-mayura-gold" />
                                    <span>
                                        Scanner Kamera QR &amp; Barcode USB
                                    </span>
                                </CardTitle>
                                <CardDescription>
                                    Gunakan kamera perangkat untuk membaca QR
                                    Code tamu atau arahkan scanner barcode USB.
                                </CardDescription>
                            </CardHeader>

                            <CardContent className="space-y-5">
                                {/* Viewfinder Frame Emas */}
                                <div className="relative flex flex-col items-center justify-center rounded-2xl border border-mayura-gold/40 bg-gradient-to-br from-slate-900 via-mayura-navy to-slate-900 p-6 text-center text-white shadow-inner">
                                    <div className="pointer-events-none absolute top-3 left-3 size-6 rounded-tl-md border-t-4 border-l-4 border-mayura-gold" />
                                    <div className="pointer-events-none absolute top-3 right-3 size-6 rounded-tr-md border-t-4 border-r-4 border-mayura-gold" />
                                    <div className="pointer-events-none absolute bottom-3 left-3 size-6 rounded-bl-md border-b-4 border-l-4 border-mayura-gold" />
                                    <div className="pointer-events-none absolute right-3 bottom-3 size-6 rounded-br-md border-r-4 border-b-4 border-mayura-gold" />

                                    <div className="mb-3 flex size-14 items-center justify-center rounded-2xl bg-mayura-gold/20 text-amber-300 ring-1 ring-mayura-gold/50">
                                        <QrCode className="size-8" />
                                    </div>
                                    <p className="text-sm font-medium text-slate-200">
                                        Kamera QR Siap Digunakan (
                                        <code className="font-mono text-amber-300">
                                            html5-qrcode
                                        </code>
                                        )
                                    </p>
                                    <Button
                                        type="button"
                                        size="lg"
                                        className="mt-4 min-h-[52px] w-full max-w-sm bg-mayura-gold font-semibold text-white hover:bg-amber-600"
                                        onClick={() => setScannerOpen(true)}
                                        data-test="open-qr-scanner-btn"
                                    >
                                        <Camera className="mr-2 size-5" />
                                        Buka Kamera Scan QR
                                    </Button>
                                </div>

                                {/* Scanner USB / Token QR Input */}
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        submitVerification(qrInput, false);
                                    }}
                                    className="space-y-2.5 rounded-xl border bg-muted/35 p-4"
                                >
                                    <Label
                                        htmlFor="handheld-qr-input"
                                        className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                                    >
                                        <ScanBarcode className="size-4 text-mayura-navy dark:text-teal-300" />
                                        <span>
                                            Scanner USB / Tempel Token QR (40
                                            karakter)
                                        </span>
                                    </Label>
                                    <div className="flex flex-col gap-2 sm:flex-row">
                                        <Input
                                            ref={qrInputRef}
                                            id="handheld-qr-input"
                                            value={qrInput}
                                            onFocus={() => setActiveFocus('qr')}
                                            onChange={(e) =>
                                                setQrInput(e.target.value)
                                            }
                                            placeholder="Scan barcode atau tempel qr_token..."
                                            className="min-h-12 flex-1 bg-card font-mono text-sm"
                                            data-test="qr-token-input"
                                        />
                                        <Button
                                            type="submit"
                                            className="min-h-12 bg-mayura-navy px-6 text-white hover:bg-mayura-navy/90"
                                            disabled={
                                                submitting ||
                                                qrInput.trim() === ''
                                            }
                                            data-test="qr-token-submit"
                                        >
                                            {submitting
                                                ? 'Memeriksa...'
                                                : 'Verifikasi QR'}
                                        </Button>
                                    </div>
                                </form>
                            </CardContent>
                        </Card>

                        {/* Input Kode Manual WA Kapital Besar */}
                        <Card
                            className={`border-2 transition ${
                                activeFocus === 'manual'
                                    ? 'border-mayura-navy shadow-md dark:border-mayura-teal'
                                    : 'border-border shadow-xs'
                            }`}
                        >
                            <CardHeader className="pb-3">
                                <CardTitle className="flex items-center gap-2 text-lg">
                                    <KeyRound className="size-5 text-mayura-navy dark:text-mayura-gold" />
                                    <span>Input Manual Kode WhatsApp</span>
                                </CardTitle>
                                <CardDescription>
                                    Ketik kode undangan singkat dari pesan WA
                                    tamu (contoh:{' '}
                                    <span className="font-mono font-semibold">
                                        MAT-8K49
                                    </span>
                                    ).
                                </CardDescription>
                            </CardHeader>

                            <CardContent>
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        submitVerification(manualCode, false);
                                    }}
                                    className="space-y-4"
                                >
                                    <div className="grid gap-2">
                                        <Label
                                            htmlFor="manual-invite-code"
                                            className="sr-only"
                                        >
                                            Kode Undangan WA
                                        </Label>
                                        <Input
                                            ref={manualInputRef}
                                            id="manual-invite-code"
                                            value={manualCode}
                                            onFocus={() =>
                                                setActiveFocus('manual')
                                            }
                                            onChange={(e) =>
                                                setManualCode(
                                                    e.target.value.toUpperCase(),
                                                )
                                            }
                                            placeholder="MAT-8K49"
                                            className="h-16 border-2 text-center font-mono text-2xl font-bold tracking-[0.25em] uppercase sm:text-3xl"
                                            data-test="manual-invite-code-input"
                                        />
                                    </div>
                                    <Button
                                        type="submit"
                                        size="lg"
                                        className="min-h-[52px] w-full bg-mayura-navy text-base font-semibold text-white hover:bg-mayura-navy/90"
                                        disabled={
                                            submitting ||
                                            manualCode.trim() === ''
                                        }
                                        data-test="manual-invite-submit"
                                    >
                                        {submitting
                                            ? 'Memverifikasi Kehadiran...'
                                            : 'Verifikasi Kode Undangan'}
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>
                    </div>

                    {/* SISI KANAN: Kartu Hasil Verifikasi 3 State Kontras Tinggi + Statistik */}
                    <div className="space-y-6 lg:col-span-6 xl:col-span-5">
                        {/* Instant Verification Result Card */}
                        {result ? (
                            <div data-test="verification-result-banner">
                                {/* STATE 1: VALID / HIJAU */}
                                {result.outcome === 'VERIFIED' && (
                                    <Card className="overflow-hidden border-2 border-emerald-500 bg-emerald-50/70 shadow-md dark:border-emerald-600 dark:bg-emerald-950/35">
                                        <div className="flex items-center justify-between bg-emerald-600 px-5 py-3 text-white">
                                            <div className="flex items-center gap-2 font-bold tracking-wide">
                                                <CheckCircle2 className="size-5" />
                                                <span>
                                                    VALID — CHECK-IN SUKSES
                                                </span>
                                            </div>
                                            <Badge className="bg-white/20 font-mono text-white">
                                                HADIR
                                            </Badge>
                                        </div>
                                        <CardContent className="space-y-4 p-5">
                                            <p className="text-sm font-medium text-emerald-950 dark:text-emerald-100">
                                                {result.message}
                                            </p>
                                            {result.invitation && (
                                                <dl className="grid gap-2.5 rounded-xl border border-emerald-300/70 bg-white/80 p-4 text-sm dark:border-emerald-800 dark:bg-slate-900/60">
                                                    <div>
                                                        <dt className="text-xs text-muted-foreground">
                                                            Nama Tamu &amp;
                                                            Instansi
                                                        </dt>
                                                        <dd className="font-bold text-foreground">
                                                            {
                                                                result
                                                                    .invitation
                                                                    .invitee_name
                                                            }
                                                            {result.invitation
                                                                .invitee_institution
                                                                ? ` · ${result.invitation.invitee_institution}`
                                                                : ''}
                                                        </dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-xs text-muted-foreground">
                                                            Kegiatan
                                                        </dt>
                                                        <dd className="font-medium">
                                                            {
                                                                result
                                                                    .invitation
                                                                    .event.title
                                                            }
                                                        </dd>
                                                    </div>
                                                    {result.visit && (
                                                        <div>
                                                            <dt className="text-xs text-muted-foreground">
                                                                Kode Buku Tamu
                                                            </dt>
                                                            <dd className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                                                                {
                                                                    result.visit
                                                                        .visit_code
                                                                }
                                                            </dd>
                                                        </div>
                                                    )}
                                                </dl>
                                            )}
                                            {result.invitation &&
                                                result.invitation.event
                                                    ?.requires_signature !==
                                                    false && (
                                                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300/70 bg-white/90 px-3.5 py-2.5 dark:border-emerald-800 dark:bg-slate-900/70">
                                                    {result.invitation
                                                        .has_signature ? (
                                                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                                                            <CheckCircle2 className="size-4" />
                                                            Tanda tangan hadir
                                                            sudah tersimpan
                                                        </span>
                                                    ) : (
                                                        <span className="text-xs font-medium text-amber-800 dark:text-amber-200">
                                                            Peserta wajib
                                                            membubuhkan tanda
                                                            tangan daftar hadir.
                                                        </span>
                                                    )}
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant={
                                                            result.invitation
                                                                .has_signature
                                                                ? 'outline'
                                                                : 'default'
                                                        }
                                                        className={
                                                            result.invitation
                                                                .has_signature
                                                                ? ''
                                                                : 'bg-mayura-navy text-white hover:bg-mayura-navy/90'
                                                        }
                                                        onClick={() => {
                                                            if (
                                                                !result.invitation
                                                            ) {
                                                                return;
                                                            }
                                                            setSigningInvitation(
                                                                {
                                                                    id: result
                                                                        .invitation
                                                                        .id,
                                                                    invitee_name:
                                                                        result
                                                                            .invitation
                                                                            .invitee_name,
                                                                    invitee_institution:
                                                                        result
                                                                            .invitation
                                                                            .invitee_institution,
                                                                    invitee_position:
                                                                        result
                                                                            .invitation
                                                                            .invitee_position,
                                                                    invite_code:
                                                                        result
                                                                            .invitation
                                                                            .invite_code,
                                                                },
                                                            );
                                                        }}
                                                        data-test="verify-open-signature-btn"
                                                    >
                                                        <PenTool className="mr-1.5 size-3.5" />
                                                        {result.invitation
                                                            .has_signature
                                                            ? 'Ubah TTD'
                                                            : 'Bubuhkan Tanda Tangan (TTD)'}
                                                    </Button>
                                                </div>
                                            )}
                                        </CardContent>
                                    </Card>
                                )}

                                {/* STATE 2: SUDAH CHECK-IN / PERINGATAN TANGGAL -> KUNING AMBER */}
                                {(result.outcome === 'ALREADY_CHECKED_IN' ||
                                    result.outcome === 'DATE_WARNING') && (
                                    <Card className="overflow-hidden border-2 border-amber-500 bg-amber-50/85 shadow-md dark:border-amber-600 dark:bg-amber-950/35">
                                        <div className="flex items-center justify-between bg-amber-500 px-5 py-3 text-slate-950">
                                            <div className="flex items-center gap-2 font-bold tracking-wide">
                                                <AlertTriangle className="size-5" />
                                                <span>
                                                    {result.outcome ===
                                                    'ALREADY_CHECKED_IN'
                                                        ? 'SUDAH CHECK-IN SEBELUMNYA'
                                                        : 'PERINGATAN TANGGAL KEGIATAN'}
                                                </span>
                                            </div>
                                            <Badge className="bg-black/15 font-mono text-slate-950">
                                                {result.outcome ===
                                                'ALREADY_CHECKED_IN'
                                                    ? 'DUPLIKAT'
                                                    : 'KONFIRMASI'}
                                            </Badge>
                                        </div>
                                        <CardContent className="space-y-4 p-5 text-sm text-amber-950 dark:text-amber-100">
                                            <p className="font-medium">
                                                {result.message}
                                            </p>

                                            {result.previous_checkin && (
                                                <div className="rounded-xl border border-amber-300 bg-white/80 p-3.5 text-xs dark:border-amber-800 dark:bg-slate-900/60">
                                                    <div>
                                                        Waktu Check-In
                                                        Sebelumnya:{' '}
                                                        <strong className="font-mono">
                                                            {result
                                                                .previous_checkin
                                                                .checkin_at
                                                                ? new Date(
                                                                      result
                                                                          .previous_checkin
                                                                          .checkin_at,
                                                                  ).toLocaleString(
                                                                      'id-ID',
                                                                  )
                                                                : '-'}
                                                        </strong>
                                                    </div>
                                                    <div className="mt-1">
                                                        Petugas Verifikator:{' '}
                                                        <strong>
                                                            {result
                                                                .previous_checkin
                                                                .verified_by ??
                                                                '-'}
                                                        </strong>
                                                    </div>
                                                </div>
                                            )}

                                            {result.outcome ===
                                                'ALREADY_CHECKED_IN' &&
                                                result.invitation &&
                                                result.invitation.event
                                                    ?.requires_signature !==
                                                    false &&
                                                !result.invitation
                                                    .has_signature && (
                                                    <div className="pt-1">
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            className="min-h-10 bg-mayura-navy text-white hover:bg-mayura-navy/90"
                                                            onClick={() => {
                                                                if (
                                                                    !result.invitation
                                                                ) {
                                                                    return;
                                                                }
                                                                setSigningInvitation(
                                                                    {
                                                                        id: result
                                                                            .invitation
                                                                            .id,
                                                                        invitee_name:
                                                                            result
                                                                                .invitation
                                                                                .invitee_name,
                                                                        invitee_institution:
                                                                            result
                                                                                .invitation
                                                                                .invitee_institution,
                                                                        invitee_position:
                                                                            result
                                                                                .invitation
                                                                                .invitee_position,
                                                                        invite_code:
                                                                            result
                                                                                .invitation
                                                                                .invite_code,
                                                                    },
                                                                );
                                                            }}
                                                        >
                                                            <PenTool className="mr-1.5 size-4" />
                                                            Lengkapi Tanda Tangan
                                                            (TTD)
                                                        </Button>
                                                    </div>
                                                )}

                                            {result.outcome ===
                                                'DATE_WARNING' && (
                                                <div className="flex flex-wrap gap-2 pt-1">
                                                    <Button
                                                        size="sm"
                                                        className="min-h-10 bg-mayura-navy text-white hover:bg-mayura-navy/90"
                                                        disabled={submitting}
                                                        onClick={() =>
                                                            submitVerification(
                                                                result.submitted_code ??
                                                                    result
                                                                        .invitation
                                                                        ?.invite_code ??
                                                                    '',
                                                                true,
                                                            )
                                                        }
                                                        data-test="confirm-different-date-btn"
                                                    >
                                                        Tetap Lanjutkan Check-In
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        className="min-h-10 bg-white dark:bg-slate-900"
                                                        onClick={() =>
                                                            setResult(null)
                                                        }
                                                    >
                                                        Tolak / Batalkan
                                                    </Button>
                                                </div>
                                            )}
                                        </CardContent>
                                    </Card>
                                )}

                                {/* STATE 3: TIDAK VALID / MERAH ROSE */}
                                {result.outcome !== 'VERIFIED' &&
                                    result.outcome !== 'ALREADY_CHECKED_IN' &&
                                    result.outcome !== 'DATE_WARNING' && (
                                        <Card className="overflow-hidden border-2 border-rose-500 bg-rose-50/85 shadow-md dark:border-rose-600 dark:bg-rose-950/35">
                                            <div className="flex items-center justify-between bg-rose-600 px-5 py-3 text-white">
                                                <div className="flex items-center gap-2 font-bold tracking-wide">
                                                    <XCircle className="size-5" />
                                                    <span>
                                                        TIDAK VALID / DITOLAK
                                                    </span>
                                                </div>
                                                <Badge className="bg-white/20 font-mono text-white">
                                                    INVALID
                                                </Badge>
                                            </div>
                                            <CardContent className="p-5 text-sm font-medium text-rose-950 dark:text-rose-100">
                                                {result.message}
                                            </CardContent>
                                        </Card>
                                    )}
                            </div>
                        ) : (
                            <Card className="border-dashed bg-muted/20 shadow-none">
                                <CardContent className="flex flex-col items-center justify-center py-8 text-center">
                                    <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-mayura-navy/10 text-mayura-navy dark:bg-mayura-teal/20 dark:text-teal-300">
                                        <Sparkles className="size-6" />
                                    </div>
                                    <h3 className="text-sm font-semibold">
                                        Menunggu Pemindaian / Kode Undangan
                                    </h3>
                                    <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                                        Hasil validasi (Hijau Valid, Kuning
                                        Sudah Check-In, Merah Tidak Valid) akan
                                        langsung muncul di sini.
                                    </p>
                                </CardContent>
                            </Card>
                        )}

                        {/* Ringkasan Hadir vs Total Undangan */}
                        <Card className="shadow-xs">
                            <CardHeader className="pb-3">
                                <div className="flex items-center justify-between">
                                    <CardTitle className="flex items-center gap-2 text-base">
                                        <Users className="size-4 text-mayura-teal" />
                                        <span>Kehadiran Event Aktif</span>
                                    </CardTitle>
                                    <Badge
                                        variant="outline"
                                        className="font-mono font-semibold"
                                    >
                                        {totalAttended} / {totalInvitations} (
                                        {attendancePercent}%)
                                    </Badge>
                                </div>
                                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                                    <div
                                        className="h-full rounded-full bg-mayura-teal transition-all"
                                        style={{
                                            width: `${attendancePercent}%`,
                                        }}
                                    />
                                </div>
                            </CardHeader>

                            <CardContent className="space-y-2.5 text-xs">
                                {activeEvents.length === 0 ? (
                                    <p className="text-muted-foreground">
                                        Tidak ada event berstatus ACTIVE.
                                    </p>
                                ) : (
                                    activeEvents.map((ev) => (
                                        <div
                                            key={ev.id}
                                            className="rounded-xl border bg-muted/20 p-3"
                                        >
                                            <Link
                                                href={showEvent(ev.id)}
                                                className="font-semibold text-mayura-navy hover:underline dark:text-white"
                                            >
                                                {ev.title}
                                            </Link>
                                            <div className="mt-1.5 flex items-center justify-between text-muted-foreground">
                                                <span className="flex items-center gap-1 font-mono">
                                                    <CalendarDays className="size-3 text-mayura-gold" />
                                                    {ev.event_date}
                                                </span>
                                                <span className="font-mono font-semibold text-foreground">
                                                    {ev.attended_count}/
                                                    {ev.invitations_count} hadir
                                                </span>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </CardContent>
                        </Card>

                        {/* Check-In Terbaru */}
                        <Card className="shadow-xs">
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base">
                                    Check-In Terbaru
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-2.5 text-xs">
                                {recentCheckIns.length === 0 ? (
                                    <p className="text-muted-foreground">
                                        Belum ada tamu undangan yang check-in.
                                    </p>
                                ) : (
                                    recentCheckIns.map((item) => (
                                        <div
                                            key={item.id}
                                            className="flex items-start justify-between gap-2 border-b pb-2.5 last:border-b-0 last:pb-0"
                                        >
                                            <div>
                                                <div className="font-semibold">
                                                    {item.invitee_name}
                                                </div>
                                                <div className="text-muted-foreground">
                                                    <span className="font-mono font-medium">
                                                        {item.invite_code}
                                                    </span>{' '}
                                                    · {item.event?.title ?? ''}
                                                </div>
                                            </div>
                                            <Badge
                                                variant="secondary"
                                                className="font-mono"
                                            >
                                                {item.checkin_at
                                                    ? new Date(
                                                          item.checkin_at,
                                                      ).toLocaleTimeString(
                                                          'id-ID',
                                                          {
                                                              hour: '2-digit',
                                                              minute: '2-digit',
                                                          },
                                                      )
                                                    : '—'}
                                            </Badge>
                                        </div>
                                    ))
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>

            <QrScannerModal
                open={scannerOpen}
                onOpenChange={setScannerOpen}
                onDetected={handleQrScanDetected}
            />

            <SignaturePadModal
                invitation={signingInvitation}
                open={signingInvitation !== null}
                onOpenChange={(open) => {
                    if (!open) setSigningInvitation(null);
                }}
                onSaved={() => {
                    setResult((prev) =>
                        prev && prev.invitation
                            ? {
                                  ...prev,
                                  invitation: {
                                      ...prev.invitation,
                                      has_signature: true,
                                  },
                              }
                            : prev,
                    );
                }}
            />
        </>
    );
}

VerifyInvitations.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Verifikasi Undangan', href: verifyRoute() },
    ],
};
