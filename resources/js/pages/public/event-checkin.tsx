import { Head, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    CalendarDays,
    CheckCircle2,
    Clock,
    Eraser,
    Lock,
    MapPin,
    PenTool,
    QrCode,
    RefreshCw,
    UserCheck,
    XCircle,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import InputError from '@/components/input-error';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
import {
    signature as checkinSignature,
    store as checkinStore,
} from '@/routes/public/event-checkin';

type SelfCheckinResult = {
    outcome:
        | 'VERIFIED'
        | 'SIGNED'
        | 'ALREADY_CHECKED_IN'
        | 'WRONG_EVENT'
        | 'EVENT_INACTIVE'
        | 'NOT_FOUND';
    http_status: number;
    message: string;
    needs_signature?: boolean;
    signature_token?: string | null;
    signature_data_uri?: string | null;
    invitation?: {
        invitee_name: string;
        invitee_institution: string | null;
        invitee_position: string | null;
        invite_code: string;
        checkin_status: string;
        checkin_at: string | null;
        has_signature: boolean;
        signed_at: string | null;
    };
    visit?: {
        visit_code: string;
        checkin_at: string;
    };
};

type Props = {
    satker: {
        id: number;
        code: string;
        slug: string;
        name: string;
        app_name: string;
        address: string;
        phone: string;
    };
    event: {
        id: number;
        event_code: string;
        title: string;
        description: string | null;
        event_date: string;
        event_date_label: string;
        start_time: string;
        end_time: string | null;
        location: string;
        unit_name: string | null;
        status: string;
        status_label: string;
        requires_signature: boolean;
        is_open: boolean;
        total_invitations: number;
        attended_count: number;
    };
    checkinResult?: SelfCheckinResult | null;
};

export default function PublicEventCheckin({
    satker,
    event,
    checkinResult,
}: Props) {
    const [result, setResult] = useState<SelfCheckinResult | null>(
        checkinResult ?? null,
    );
    const inputRef = useRef<HTMLInputElement>(null);

    // Signature pad state
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const drawingRef = useRef(false);
    const lastPointRef = useRef<{ x: number; y: number } | null>(null);
    const [hasStroke, setHasStroke] = useState(false);
    const [savingSignature, setSavingSignature] = useState(false);
    const [signatureError, setSignatureError] = useState<string | null>(null);

    const form = useForm({
        code: '',
    });

    useEffect(() => {
        if (checkinResult !== undefined) {
            setResult(checkinResult ?? null);
        }
    }, [checkinResult]);

    const showSignaturePad = Boolean(
        result && result.needs_signature && result.signature_token,
    );

    useEffect(() => {
        if (!showSignaturePad) {
            return;
        }

        setHasStroke(false);
        setSignatureError(null);

        const timer = window.setTimeout(() => {
            const canvas = canvasRef.current;
            if (!canvas) return;

            const ratio = Math.max(window.devicePixelRatio || 1, 1);
            const rect = canvas.getBoundingClientRect();
            const width = Math.max(rect.width, 300);
            const height = Math.max(rect.height, 190);

            canvas.width = Math.round(width * ratio);
            canvas.height = Math.round(height * ratio);

            const ctx = canvas.getContext('2d');
            if (!ctx) return;

            ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, width, height);
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2.4;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
        }, 50);

        return () => window.clearTimeout(timer);
    }, [showSignaturePad, result?.signature_token]);

    const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
        };
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;

        canvas.setPointerCapture(e.pointerId);
        const point = getCoords(e);
        drawingRef.current = true;
        lastPointRef.current = point;

        ctx.beginPath();
        ctx.arc(point.x, point.y, 1.2, 0, Math.PI * 2);
        ctx.fillStyle = '#0f172a';
        ctx.fill();

        setHasStroke(true);
        setSignatureError(null);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
        if (!drawingRef.current) return;
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx || !lastPointRef.current) return;

        const nextPoint = getCoords(e);
        ctx.beginPath();
        ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
        ctx.lineTo(nextPoint.x, nextPoint.y);
        ctx.stroke();
        lastPointRef.current = nextPoint;
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (canvas && canvas.hasPointerCapture(e.pointerId)) {
            canvas.releasePointerCapture(e.pointerId);
        }
        drawingRef.current = false;
        lastPointRef.current = null;
    };

    const handleClearSignature = () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;

        const rect = canvas.getBoundingClientRect();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, rect.width, rect.height);
        setHasStroke(false);
        setSignatureError(null);
    };

    const handleSaveSignature = () => {
        if (!result?.signature_token) return;
        if (!hasStroke) {
            setSignatureError(
                'Mohon bubuhkan tanda tangan Anda terlebih dahulu.',
            );
            return;
        }

        const canvas = canvasRef.current;
        if (!canvas) return;

        const dataUrl = canvas.toDataURL('image/png');
        setSavingSignature(true);
        setSignatureError(null);

        router.post(
            checkinSignature.url(event.event_code),
            {
                token: result.signature_token,
                signature_data: dataUrl,
            },
            {
                preserveScroll: true,
                onError: (errors) => {
                    setSignatureError(
                        errors.signature_data ??
                            errors.token ??
                            'Gagal menyimpan tanda tangan. Coba ulangi.',
                    );
                },
                onFinish: () => setSavingSignature(false),
            },
        );
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = form.data.code.trim();
        if (!trimmed) return;

        form.transform((data) => ({
            code: data.code.trim(),
        }));

        form.post(checkinStore.url(event.event_code), {
            preserveScroll: true,
            onSuccess: () => {
                form.reset('code');
            },
        });
    };

    const handleResetForNext = () => {
        setResult(null);
        setHasStroke(false);
        setSignatureError(null);
        form.reset('code');
        form.clearErrors();
        window.setTimeout(() => inputRef.current?.focus(), 50);
    };

    const isCompletedSuccess =
        result &&
        ((result.outcome === 'VERIFIED' && !result.needs_signature) ||
            result.outcome === 'SIGNED');

    return (
        <div className="min-h-screen bg-slate-50 px-4 py-8 dark:bg-slate-950">
            <Head title={`Presensi Mandiri — ${event.title}`} />

            <div className="mx-auto max-w-xl space-y-5">
                {/* Header Branding */}
                <div className="overflow-hidden rounded-2xl border bg-card shadow-xs">
                    <div className="h-2 w-full bg-gradient-to-r from-mayura-navy via-mayura-teal to-mayura-gold" />
                    <div className="p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <Badge
                                variant="outline"
                                className="font-mono text-xs"
                            >
                                {satker.app_name} · {satker.name}
                            </Badge>
                            <Badge
                                variant="secondary"
                                className="font-mono text-xs"
                            >
                                {event.event_code}
                            </Badge>
                        </div>

                        <div className="mt-3 flex items-center gap-2 text-xs font-semibold tracking-wide text-mayura-teal uppercase">
                            <UserCheck className="size-4" />
                            <span>Presensi Kehadiran Mandiri</span>
                        </div>

                        <h1 className="mt-1 text-2xl font-bold tracking-tight text-mayura-navy dark:text-white">
                            {event.title}
                        </h1>

                        {event.description && (
                            <p className="mt-1.5 text-sm text-muted-foreground">
                                {event.description}
                            </p>
                        )}

                        <div className="mt-4 grid gap-2 border-t pt-4 text-sm text-muted-foreground sm:grid-cols-2">
                            <div className="flex items-center gap-2">
                                <CalendarDays className="size-4 shrink-0 text-mayura-teal" />
                                <span>{event.event_date_label}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <Clock className="size-4 shrink-0 text-mayura-teal" />
                                <span>
                                    {event.start_time}
                                    {event.end_time
                                        ? ` – ${event.end_time}`
                                        : ''}{' '}
                                    WITA
                                </span>
                            </div>
                            <div className="flex items-center gap-2 sm:col-span-2">
                                <MapPin className="size-4 shrink-0 text-mayura-teal" />
                                <span>{event.location}</span>
                            </div>
                        </div>

                        {event.requires_signature && (
                            <div className="mt-4 flex items-start gap-2 rounded-lg border border-mayura-teal/30 bg-teal-50/50 px-3 py-2 text-xs text-mayura-navy dark:bg-teal-950/20 dark:text-teal-200">
                                <PenTool className="mt-0.5 size-3.5 shrink-0 text-mayura-teal" />
                                <span>
                                    Kegiatan ini memerlukan tanda tangan daftar
                                    hadir. Setelah memasukkan kode reservasi,
                                    Anda akan diminta{' '}
                                    <strong>
                                        membubuhkan tanda tangan langsung di
                                        layar
                                    </strong>{' '}
                                    gadget Anda.
                                </span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Langkah 2: Kotak Tanda Tangan Pengunjung (jika wajib TTD dan belum TTD) */}
                {showSignaturePad && result?.invitation && (
                    <Card
                        className="border-2 border-mayura-teal/70 shadow-sm"
                        data-test="public-checkin-signature-card"
                    >
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-base text-mayura-navy dark:text-white">
                                <PenTool className="size-5 text-mayura-teal" />
                                <span>Bubuhkan Tanda Tangan Daftar Hadir</span>
                            </CardTitle>
                            <CardDescription>{result.message}</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="rounded-lg border bg-muted/40 p-3 text-sm">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-semibold text-mayura-navy dark:text-white">
                                        {result.invitation.invitee_name}
                                    </span>
                                    <Badge
                                        variant="outline"
                                        className="font-mono text-xs"
                                    >
                                        {result.invitation.invite_code}
                                    </Badge>
                                </div>
                                {(result.invitation.invitee_position ||
                                    result.invitation.invitee_institution) && (
                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                        {[
                                            result.invitation.invitee_position,
                                            result.invitation
                                                .invitee_institution,
                                        ]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <div className="overflow-hidden rounded-xl border-2 border-dashed border-mayura-teal/50 bg-white">
                                    <canvas
                                        ref={canvasRef}
                                        onPointerDown={handlePointerDown}
                                        onPointerMove={handlePointerMove}
                                        onPointerUp={handlePointerUp}
                                        onPointerCancel={handlePointerUp}
                                        className="h-52 w-full cursor-crosshair touch-none"
                                        data-test="public-signature-canvas"
                                    />
                                </div>
                                <div className="flex items-center justify-between text-xs text-muted-foreground">
                                    <span>
                                        Gunakan jari (layar sentuh), stylus,
                                        atau mouse untuk tanda tangan.
                                    </span>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        className="h-7 px-2 text-xs"
                                        onClick={handleClearSignature}
                                        disabled={savingSignature}
                                    >
                                        <Eraser className="mr-1 size-3.5" />
                                        Ulangi
                                    </Button>
                                </div>
                                {signatureError && (
                                    <p className="text-xs font-medium text-destructive">
                                        {signatureError}
                                    </p>
                                )}
                            </div>

                            <Button
                                type="button"
                                size="lg"
                                onClick={handleSaveSignature}
                                disabled={savingSignature || !hasStroke}
                                className="w-full bg-mayura-teal text-white hover:bg-teal-600"
                                data-test="public-save-signature-btn"
                            >
                                <CheckCircle2 className="mr-1.5 size-4" />
                                {savingSignature
                                    ? 'Menyimpan Tanda Tangan...'
                                    : 'Simpan Tanda Tangan'}
                            </Button>
                        </CardContent>
                    </Card>
                )}

                {/* Hasil Presensi Selesai (Tanpa TTD atau Setelah TTD Disimpan) */}
                {isCompletedSuccess && result && (
                    <Card
                        className="border-emerald-400/70 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/25"
                        data-test="public-checkin-success-card"
                    >
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
                                <CheckCircle2 className="size-5 shrink-0" />
                                <span>
                                    {result.outcome === 'SIGNED'
                                        ? 'Presensi & Tanda Tangan Berhasil!'
                                        : 'Presensi Kehadiran Berhasil!'}
                                </span>
                            </CardTitle>
                            <CardDescription className="text-emerald-700 dark:text-emerald-300/90">
                                {result.message}
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {result.invitation && (
                                <div className="rounded-xl border bg-background p-4 text-sm shadow-2xs">
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div>
                                            <p className="text-base font-bold text-mayura-navy dark:text-white">
                                                {result.invitation.invitee_name}
                                            </p>
                                            {(result.invitation
                                                .invitee_position ||
                                                result.invitation
                                                    .invitee_institution) && (
                                                <p className="text-xs text-muted-foreground">
                                                    {[
                                                        result.invitation
                                                            .invitee_position,
                                                        result.invitation
                                                            .invitee_institution,
                                                    ]
                                                        .filter(Boolean)
                                                        .join(' · ')}
                                                </p>
                                            )}
                                        </div>
                                        <Badge
                                            variant="outline"
                                            className="font-mono text-xs font-semibold"
                                        >
                                            {result.invitation.invite_code}
                                        </Badge>
                                    </div>

                                    <div className="mt-3 grid gap-1.5 border-t pt-3 text-xs text-muted-foreground sm:grid-cols-2">
                                        <div>
                                            Waktu Check-In:{' '}
                                            <strong className="text-foreground">
                                                {result.invitation.checkin_at
                                                    ? new Date(
                                                          result.invitation
                                                              .checkin_at,
                                                      ).toLocaleString(
                                                          'id-ID',
                                                          {
                                                              dateStyle:
                                                                  'medium',
                                                              timeStyle:
                                                                  'short',
                                                          },
                                                      )
                                                    : '-'}
                                            </strong>
                                        </div>
                                        {result.visit?.visit_code && (
                                            <div>
                                                Kode Kunjungan:{' '}
                                                <strong className="font-mono text-foreground">
                                                    {result.visit.visit_code}
                                                </strong>
                                            </div>
                                        )}
                                    </div>

                                    {result.signature_data_uri && (
                                        <div className="mt-3 space-y-1.5 border-t pt-3">
                                            <p className="flex items-center gap-1.5 text-xs font-medium text-mayura-teal">
                                                <PenTool className="size-3.5" />
                                                Tanda Tangan Tersimpan
                                            </p>
                                            <div className="flex justify-center rounded-lg border bg-white p-2">
                                                <img
                                                    src={
                                                        result.signature_data_uri
                                                    }
                                                    alt={`TTD ${result.invitation.invitee_name}`}
                                                    className="max-h-24 w-auto object-contain"
                                                    data-test="public-checkin-signature-preview"
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            <Button
                                type="button"
                                variant="outline"
                                className="w-full bg-background"
                                onClick={handleResetForNext}
                                data-test="public-checkin-another-btn"
                            >
                                <RefreshCw className="mr-1.5 size-4" />
                                Presensi Peserta Lainnya
                            </Button>
                        </CardContent>
                    </Card>
                )}

                {result &&
                    result.outcome === 'ALREADY_CHECKED_IN' &&
                    !showSignaturePad && (
                        <Alert
                            className="border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                            data-test="public-checkin-already-alert"
                        >
                            <AlertTriangle className="size-4 text-amber-600" />
                            <AlertTitle className="font-semibold">
                                Sudah Tercatat Hadir
                            </AlertTitle>
                            <AlertDescription className="mt-1 space-y-1 text-xs">
                                <p>{result.message}</p>
                                {result.invitation && (
                                    <p className="font-medium">
                                        {result.invitation.invitee_name}
                                        {result.invitation.invitee_institution
                                            ? ` (${result.invitation.invitee_institution})`
                                            : ''}{' '}
                                        ·{' '}
                                        <span className="font-mono">
                                            {result.invitation.invite_code}
                                        </span>
                                    </p>
                                )}
                            </AlertDescription>
                        </Alert>
                    )}

                {result &&
                    result.outcome !== 'VERIFIED' &&
                    result.outcome !== 'SIGNED' &&
                    result.outcome !== 'ALREADY_CHECKED_IN' && (
                        <Alert
                            variant="destructive"
                            data-test="public-checkin-error-alert"
                        >
                            <XCircle className="size-4" />
                            <AlertTitle className="font-semibold">
                                Presensi Gagal
                            </AlertTitle>
                            <AlertDescription className="text-xs">
                                {result.message}
                            </AlertDescription>
                        </Alert>
                    )}

                {/* Form Input Kode Reservasi */}
                {!event.is_open ? (
                    <Alert data-test="public-checkin-closed-alert">
                        <Lock className="size-4" />
                        <AlertTitle>
                            Presensi Mandiri Belum / Tidak Aktif
                        </AlertTitle>
                        <AlertDescription className="text-xs">
                            Status kegiatan saat ini adalah{' '}
                            <strong>{event.status_label}</strong>. Silakan
                            hubungi panitia/operator di lokasi kegiatan.
                        </AlertDescription>
                    </Alert>
                ) : !showSignaturePad ? (
                    <Card data-test="public-checkin-form-card">
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-base">
                                <QrCode className="size-5 text-mayura-teal" />
                                <span>Masukkan Kode Reservasi Anda</span>
                            </CardTitle>
                            <CardDescription>
                                Masukkan kode undangan/reservasi yang Anda
                                terima melalui WhatsApp atau email undangan
                                (contoh:{' '}
                                <span className="font-mono">MTR-4K9P</span>).
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div className="grid gap-2">
                                    <Label htmlFor="checkin-code">
                                        Kode Reservasi / Undangan *
                                    </Label>
                                    <Input
                                        id="checkin-code"
                                        ref={inputRef}
                                        value={form.data.code}
                                        onChange={(e) =>
                                            form.setData(
                                                'code',
                                                e.target.value.toUpperCase(),
                                            )
                                        }
                                        placeholder="Contoh: MTR-4K9P"
                                        autoComplete="off"
                                        autoFocus
                                        required
                                        className="h-12 text-center font-mono text-lg tracking-wider uppercase"
                                        data-test="public-checkin-code-input"
                                    />
                                    <InputError message={form.errors.code} />
                                </div>

                                <Button
                                    type="submit"
                                    size="lg"
                                    disabled={
                                        form.processing ||
                                        form.data.code.trim() === ''
                                    }
                                    className="w-full bg-mayura-teal text-white hover:bg-teal-600"
                                    data-test="public-checkin-submit-btn"
                                >
                                    <UserCheck className="mr-2 size-4" />
                                    {form.processing
                                        ? 'Memproses Presensi...'
                                        : 'Konfirmasi Kehadiran (Check-In)'}
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                ) : null}

                <p className="text-center text-xs text-muted-foreground">
                    {satker.app_name} · {satker.name}
                    {satker.phone ? ` · ${satker.phone}` : ''}
                </p>
            </div>
        </div>
    );
}
