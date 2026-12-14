import { useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    CalendarClock,
    Check,
    CheckCircle2,
    Clock,
    Copy,
    Download,
    Eye,
    EyeOff,
    FileText,
    FileUp,
    Lock,
    MessageSquareHeart,
    Send,
    XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { DualFeedbackRatingFields } from '@/components/DualFeedbackRatingFields';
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
    REQUEST_STATUS_LABELS,
    formatRequestDate,
    formatRequestDateTime,
    requestStatusBadgeClass,
    slaBadgeClass,
} from '@/lib/service-request-badges';
import {
    create as createPublicFeedback,
    store as storePublicFeedback,
} from '@/routes/public/feedback';
import { revision as submitRevisionRoute } from '@/routes/public/tracking';
import type {
    RequestStatus,
    RequestTrackingLogItem,
    SlaIndicator,
} from '@/types';

const MAIN_PROGRESS_STEPS: { status: RequestStatus; label: string }[] = [
    { status: 'DIAJUKAN', label: 'Diajukan' },
    { status: 'VERIFIKASI_BERKAS', label: 'Verifikasi' },
    { status: 'DIPROSES', label: 'Diproses' },
    { status: 'MENUNGGU_PERSETUJUAN', label: 'Persetujuan' },
    { status: 'SELESAI', label: 'Selesai' },
];

const getStepIndex = (status: RequestStatus): number => {
    switch (status) {
        case 'DIAJUKAN':
            return 0;
        case 'VERIFIKASI_BERKAS':
        case 'PERLU_REVISI':
            return 1;
        case 'DIPROSES':
            return 2;
        case 'MENUNGGU_PERSETUJUAN':
            return 3;
        case 'SELESAI':
            return 4;
        case 'DITOLAK':
            return -1;
    }
};

export type TrackingTimelineData = {
    ticket_number: string;
    tracking_pin?: string;
    subject: string;
    description: string;
    attachment_url: string | null;
    current_status: RequestStatus;
    current_status_label: string;
    due_date: string | null;
    result_file_url: string | null;
    download_result_url?: string | null;
    completed_at: string | null;
    created_at: string | null;
    sla: SlaIndicator;
    visitor_name?: string | null;
    service_type: {
        name: string;
        sla_days: number;
    } | null;
    assigned_unit?: {
        code: string;
        name: string;
    } | null;
    assignee?: {
        full_name: string;
    } | null;
    logs: RequestTrackingLogItem[];
};

type TrackingTimelineProps = {
    ticket: TrackingTimelineData;
    satkerSlug?: string;
    interactivePublic?: boolean;
    showInternalDetails?: boolean;
    attachmentDownloadHref?: string | null;
    resultDownloadHref?: string | null;
};

export function TrackingTimeline({
    ticket,
    satkerSlug,
    interactivePublic = false,
    showInternalDetails = false,
    attachmentDownloadHref,
    resultDownloadHref,
}: TrackingTimelineProps) {
    const activeStepIndex = getStepIndex(ticket.current_status);
    const [revisionResetKey, setRevisionResetKey] = useState(0);
    const [copiedTicket, setCopiedTicket] = useState(false);

    const revisionForm = useForm({
        ticket_number: ticket.ticket_number,
        tracking_pin: ticket.tracking_pin ?? '',
        revision_note: '',
        attachment: null as File | null,
    });

    const feedbackForm = useForm({
        ticket_number: ticket.ticket_number,
        staff_rating: 5,
        facility_rating: 5,
        comment: '',
    });

    const handleCopyTicket = async () => {
        try {
            await navigator.clipboard.writeText(ticket.ticket_number);
            setCopiedTicket(true);
            toast.success('Nomor tiket disalin ke clipboard.');
            window.setTimeout(() => setCopiedTicket(false), 1800);
        } catch {
            toast.error('Gagal menyalin nomor tiket.');
        }
    };

    const handleRevisionSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!satkerSlug) {
            return;
        }

        revisionForm.transform((data) => ({
            ...data,
            ticket_number: ticket.ticket_number,
            tracking_pin: ticket.tracking_pin ?? data.tracking_pin,
        }));

        revisionForm.post(submitRevisionRoute.url(satkerSlug), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                revisionForm.reset('revision_note', 'attachment');
                setRevisionResetKey((k) => k + 1);
            },
        });
    };

    const handleInlineFeedbackSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!satkerSlug) {
            return;
        }

        feedbackForm.transform((data) => ({
            ...data,
            ticket_number: ticket.ticket_number,
        }));

        feedbackForm.post(storePublicFeedback.url(satkerSlug), {
            preserveScroll: true,
        });
    };

    const resolvedAttachmentHref =
        attachmentDownloadHref ?? ticket.attachment_url;
    const resolvedResultHref =
        resultDownloadHref ??
        ticket.download_result_url ??
        ticket.result_file_url;

    const stepperProgressPercent =
        activeStepIndex <= 0 ? 0 : Math.min(100, (activeStepIndex / 4) * 100);

    return (
        <div className="space-y-6" data-test="tracking-timeline">
            {/* Kartu Status Utama */}
            <Card className="overflow-hidden border shadow-sm">
                <div className="h-1.5 w-full bg-gradient-to-r from-mayura-navy via-mayura-teal to-mayura-gold" />
                <CardHeader className="gap-3 pb-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <span
                                    className="font-mono text-xl font-bold tracking-wide text-mayura-navy dark:text-white"
                                    data-test="timeline-ticket-number"
                                >
                                    {ticket.ticket_number}
                                </span>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 px-2 text-xs"
                                    onClick={() => void handleCopyTicket()}
                                    title="Salin Nomor Tiket"
                                >
                                    {copiedTicket ? (
                                        <Check className="mr-1 size-3.5 text-emerald-600" />
                                    ) : (
                                        <Copy className="mr-1 size-3.5" />
                                    )}
                                    Salin
                                </Button>
                                <Badge
                                    variant="outline"
                                    className={requestStatusBadgeClass(
                                        ticket.current_status,
                                    )}
                                    data-test="timeline-current-status"
                                >
                                    {ticket.current_status_label}
                                </Badge>
                                <Badge
                                    variant="outline"
                                    className={slaBadgeClass(ticket.sla)}
                                >
                                    <CalendarClock className="mr-1 size-3" />
                                    Target: {formatRequestDate(
                                        ticket.due_date,
                                    )}{' '}
                                    · {ticket.sla.label}
                                </Badge>
                            </div>
                            <CardTitle className="text-xl font-bold">
                                {ticket.subject}
                            </CardTitle>
                            <CardDescription>
                                {ticket.service_type?.name ?? 'Layanan PST'} ·{' '}
                                Pemohon: {ticket.visitor_name ?? 'Pemohon PST'}
                            </CardDescription>
                        </div>

                        {resolvedAttachmentHref && (
                            <Button variant="outline" size="sm" asChild>
                                <a
                                    href={resolvedAttachmentHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    <FileText className="mr-1.5 size-4" />
                                    Lampiran Pemohon
                                </a>
                            </Button>
                        )}
                    </div>
                </CardHeader>

                <CardContent className="space-y-6">
                    {/* Ringkasan Metadata */}
                    <dl
                        className={`grid gap-4 rounded-xl border bg-muted/30 p-4 text-sm sm:grid-cols-2 ${
                            showInternalDetails
                                ? 'lg:grid-cols-4'
                                : 'lg:grid-cols-3'
                        }`}
                    >
                        {showInternalDetails && (
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Penanggung Jawab (PIC)
                                </dt>
                                <dd className="mt-0.5 font-semibold">
                                    {ticket.assignee?.full_name ??
                                        'Menunggu Disposisi'}
                                </dd>
                            </div>
                        )}
                        <div>
                            <dt className="text-xs text-muted-foreground">
                                Tanggal Pengajuan
                            </dt>
                            <dd className="mt-0.5 font-mono text-xs font-medium">
                                {formatRequestDateTime(ticket.created_at)}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs text-muted-foreground">
                                Estimasi Selesai (SLA)
                            </dt>
                            <dd className="mt-0.5 flex items-center gap-1.5 font-mono text-xs font-semibold">
                                <CalendarClock className="size-3.5 text-mayura-teal" />
                                <span>
                                    {formatRequestDate(ticket.due_date)}
                                </span>
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs text-muted-foreground">
                                Waktu Selesai
                            </dt>
                            <dd className="mt-0.5 font-mono text-xs font-medium">
                                {ticket.completed_at
                                    ? formatRequestDateTime(ticket.completed_at)
                                    : 'Dalam proses'}
                            </dd>
                        </div>
                    </dl>

                    <div className="rounded-xl border bg-card p-4 text-sm">
                        <div className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                            Uraian Permintaan
                        </div>
                        <p className="leading-relaxed whitespace-pre-line">
                            {ticket.description}
                        </p>
                    </div>

                    {/* Horizontal Progress Stepper */}
                    {ticket.current_status === 'DITOLAK' ? (
                        <Alert variant="destructive">
                            <XCircle className="size-5" />
                            <AlertTitle>Permintaan Layanan Ditolak</AlertTitle>
                            <AlertDescription>
                                Permintaan tidak dapat diproses lebih lanjut.
                                Periksa catatan petugas pada kronologi riwayat
                                di bawah.
                            </AlertDescription>
                        </Alert>
                    ) : (
                        <div className="space-y-4">
                            <div className="relative pt-1">
                                <div className="hidden sm:block">
                                    <div className="absolute top-5 right-8 left-8 h-1 rounded-full bg-muted">
                                        <div
                                            className="h-full rounded-full bg-mayura-teal transition-all duration-500"
                                            style={{
                                                width: `${stepperProgressPercent}%`,
                                            }}
                                        />
                                    </div>
                                </div>

                                <div className="relative grid grid-cols-2 gap-3 sm:grid-cols-5">
                                    {MAIN_PROGRESS_STEPS.map((step, index) => {
                                        const completed =
                                            activeStepIndex > index ||
                                            (ticket.current_status ===
                                                'SELESAI' &&
                                                index === 4);
                                        const isCurrent =
                                            activeStepIndex === index &&
                                            ticket.current_status !== 'SELESAI';

                                        return (
                                            <div
                                                key={step.status}
                                                className="flex flex-col items-center text-center"
                                            >
                                                <div
                                                    className={`relative z-10 flex size-9 items-center justify-center rounded-full border-2 font-mono text-xs font-bold shadow-xs transition ${
                                                        completed
                                                            ? 'border-mayura-teal bg-mayura-teal text-white'
                                                            : isCurrent
                                                              ? 'border-mayura-navy bg-card text-mayura-navy ring-4 ring-mayura-teal/20 dark:border-mayura-teal dark:text-teal-300'
                                                              : 'border-border bg-card text-muted-foreground'
                                                    }`}
                                                >
                                                    {completed ? (
                                                        <CheckCircle2 className="size-4" />
                                                    ) : (
                                                        index + 1
                                                    )}
                                                </div>
                                                <span
                                                    className={`mt-2 text-xs ${
                                                        completed
                                                            ? 'font-semibold text-mayura-teal'
                                                            : isCurrent
                                                              ? 'font-bold text-mayura-navy dark:text-white'
                                                              : 'text-muted-foreground'
                                                    }`}
                                                >
                                                    {step.label}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {ticket.current_status === 'PERLU_REVISI' && (
                                <Alert className="border-2 border-mayura-gold/60 bg-amber-50/90 text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">
                                    <AlertTriangle className="size-5 text-mayura-gold" />
                                    <AlertTitle className="font-semibold">
                                        Berkas Memerlukan Perbaikan / Revisi
                                    </AlertTitle>
                                    <AlertDescription>
                                        Baca catatan petugas di bawah dan unggah
                                        berkas perbaikan agar tiket kembali
                                        diverifikasi.
                                    </AlertDescription>
                                </Alert>
                            )}
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Aksi Kontekstual: Upload Perbaikan saat PERLU_REVISI */}
            {interactivePublic &&
                ticket.current_status === 'PERLU_REVISI' &&
                satkerSlug && (
                    <Card
                        className="border-2 border-mayura-gold/70 bg-amber-50/30 shadow-sm dark:border-amber-700 dark:bg-amber-950/15"
                        data-test="visitor-revision-card"
                    >
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-lg text-mayura-navy dark:text-white">
                                <FileUp className="size-5 text-mayura-gold" />
                                <span>Kirim Perbaikan Dokumen / Revisi</span>
                            </CardTitle>
                            <CardDescription>
                                Unggah berkas revisi (PDF/DOC/DOCX/JPG/PNG maks.
                                5MB) dan/atau tulis catatan konfirmasi untuk
                                petugas PST. Status tiket otomatis kembali ke{' '}
                                <strong>Verifikasi Berkas</strong>.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form
                                onSubmit={handleRevisionSubmit}
                                className="space-y-4"
                            >
                                <div className="grid gap-2">
                                    <Label htmlFor="rev-attachment">
                                        Dokumen Perbaikan (PDF/DOC/DOCX/JPG/PNG,
                                        maks. 5MB)
                                    </Label>
                                    <Input
                                        key={revisionResetKey}
                                        id="rev-attachment"
                                        type="file"
                                        accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                                        className="min-h-[52px] bg-card pt-3"
                                        onChange={(e) =>
                                            revisionForm.setData(
                                                'attachment',
                                                e.target.files?.[0] ?? null,
                                            )
                                        }
                                        data-test="revision-file-input"
                                    />
                                    <InputError
                                        message={revisionForm.errors.attachment}
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="rev-note">
                                        Catatan Balasan untuk Petugas
                                    </Label>
                                    <textarea
                                        id="rev-note"
                                        value={revisionForm.data.revision_note}
                                        onChange={(e) =>
                                            revisionForm.setData(
                                                'revision_note',
                                                e.target.value,
                                            )
                                        }
                                        rows={3}
                                        placeholder="Contoh: Surat pengantar bertanda tangan pimpinan sudah diunggah ulang..."
                                        className="flex min-h-[88px] w-full rounded-xl border border-input bg-card px-4 py-3 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                                        data-test="revision-note-input"
                                    />
                                    <InputError
                                        message={
                                            revisionForm.errors.revision_note
                                        }
                                    />
                                </div>

                                <Button
                                    type="submit"
                                    disabled={revisionForm.processing}
                                    className="min-h-[52px] bg-mayura-navy px-6 text-base font-semibold text-white hover:bg-mayura-navy/90"
                                    data-test="submit-revision-btn"
                                >
                                    <Send className="mr-2 size-4" />
                                    {revisionForm.processing
                                        ? 'Mengirim Perbaikan...'
                                        : 'Kirim Perbaikan Sekarang'}
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                )}

            {/* Aksi Kontekstual: Unduh Hasil + Form Rating Bintang 1-5 saat SELESAI */}
            {interactivePublic && ticket.current_status === 'SELESAI' && (
                <Card
                    className="overflow-hidden border-2 border-mayura-teal/60 bg-teal-50/40 shadow-sm dark:border-teal-800 dark:bg-teal-950/20"
                    data-test="completed-result-card"
                >
                    <div className="h-1.5 w-full bg-mayura-teal" />
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-lg text-mayura-navy dark:text-white">
                            <CheckCircle2 className="size-5 text-mayura-teal" />
                            <span>
                                Layanan Selesai — Unduh Hasil &amp; Beri Rating
                            </span>
                        </CardTitle>
                        <CardDescription>
                            Permintaan layanan Anda telah selesai diproses.
                            Unduh hasil layanan dan bantu kami meningkatkan mutu
                            pelayanan melalui survei singkat di bawah ini.
                        </CardDescription>
                    </CardHeader>

                    <CardContent className="space-y-6">
                        <div className="flex flex-wrap items-center gap-3">
                            {resolvedResultHref ? (
                                <Button
                                    asChild
                                    className="min-h-[52px] bg-mayura-teal px-6 text-base font-semibold text-white hover:bg-teal-600"
                                    data-test="download-result-btn"
                                >
                                    <a href={resolvedResultHref}>
                                        <Download className="mr-2 size-5" />
                                        Unduh Dokumen Hasil Layanan
                                    </a>
                                </Button>
                            ) : (
                                <Badge
                                    variant="outline"
                                    className="px-3 py-1.5"
                                >
                                    Layanan selesai tanpa lampiran dokumen.
                                </Badge>
                            )}

                            {satkerSlug && (
                                <Button
                                    variant="outline"
                                    className="min-h-[52px] bg-card"
                                    asChild
                                    data-test="satisfaction-survey-link"
                                >
                                    <a
                                        href={createPublicFeedback.url(
                                            satkerSlug,
                                            {
                                                query: {
                                                    ticket: ticket.ticket_number,
                                                },
                                            },
                                        )}
                                    >
                                        <MessageSquareHeart className="mr-2 size-4 text-rose-500" />
                                        Buka Halaman Survei Lengkap
                                    </a>
                                </Button>
                            )}
                        </div>

                        {satkerSlug && (
                            <form
                                onSubmit={handleInlineFeedbackSubmit}
                                className="space-y-4 rounded-xl border bg-card p-5 shadow-xs"
                                data-test="inline-feedback-form"
                            >
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2 font-semibold text-mayura-navy dark:text-white">
                                        <MessageSquareHeart className="size-4 text-rose-500" />
                                        <span>
                                            Survei Kepuasan Masyarakat (1–5
                                            Bintang)
                                        </span>
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        Berikan penilaian terhadap petugas kami
                                        serta sarana dan prasarana layanan kami.
                                    </p>
                                </div>

                                <DualFeedbackRatingFields
                                    staffRating={feedbackForm.data.staff_rating}
                                    facilityRating={
                                        feedbackForm.data.facility_rating
                                    }
                                    onStaffRatingChange={(value) =>
                                        feedbackForm.setData(
                                            'staff_rating',
                                            value,
                                        )
                                    }
                                    onFacilityRatingChange={(value) =>
                                        feedbackForm.setData(
                                            'facility_rating',
                                            value,
                                        )
                                    }
                                    staffError={
                                        feedbackForm.errors.staff_rating
                                    }
                                    facilityError={
                                        feedbackForm.errors.facility_rating
                                    }
                                    compact
                                />

                                <textarea
                                    value={feedbackForm.data.comment}
                                    onChange={(e) =>
                                        feedbackForm.setData(
                                            'comment',
                                            e.target.value,
                                        )
                                    }
                                    rows={2}
                                    placeholder="Komentar atau saran perbaikan (opsional)..."
                                    className="flex w-full rounded-xl border border-input bg-transparent px-3.5 py-2.5 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                                />
                                <InputError
                                    message={
                                        feedbackForm.errors.ticket_number ||
                                        feedbackForm.errors.comment
                                    }
                                />

                                <Button
                                    type="submit"
                                    disabled={feedbackForm.processing}
                                    className="min-h-[44px] bg-mayura-navy text-white hover:bg-mayura-navy/90"
                                >
                                    <Send className="mr-1.5 size-4" />
                                    {feedbackForm.processing
                                        ? 'Mengirim Penilaian...'
                                        : 'Kirim Penilaian Bintang'}
                                </Button>
                            </form>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Vertical Timeline Kronologi Riwayat Status */}
            <Card className="shadow-xs">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                        <Clock className="size-4 text-mayura-teal" />
                        <span>
                            Kronologi Riwayat Proses ({ticket.logs.length})
                        </span>
                    </CardTitle>
                    <CardDescription>
                        {showInternalDetails
                            ? 'Riwayat lengkap beserta catatan publik dan catatan teknis internal BPS.'
                            : 'Catatan publik dan waktu setiap tahapan pemrosesan tiket.'}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {ticket.logs.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            Belum ada riwayat log tracking.
                        </p>
                    ) : (
                        <ol className="relative space-y-6 border-s-2 border-mayura-teal/30 ps-6">
                            {ticket.logs.map((log, idx) => {
                                const isLatest = idx === ticket.logs.length - 1;

                                return (
                                    <li
                                        key={log.id}
                                        className="space-y-2"
                                        data-test="tracking-log-entry"
                                    >
                                        <span
                                            className={`absolute -start-[13px] mt-0.5 flex size-6 items-center justify-center rounded-full border-2 font-mono text-[10px] font-bold shadow-xs ${
                                                isLatest
                                                    ? 'border-mayura-teal bg-mayura-teal text-white'
                                                    : 'border-border bg-card text-muted-foreground'
                                            }`}
                                        >
                                            {idx + 1}
                                        </span>

                                        <div className="flex flex-wrap items-center gap-2">
                                            {log.status_from &&
                                                log.status_from !==
                                                    log.status_to && (
                                                    <span className="text-xs text-muted-foreground">
                                                        {
                                                            REQUEST_STATUS_LABELS[
                                                                log.status_from
                                                            ]
                                                        }{' '}
                                                        →
                                                    </span>
                                                )}
                                            <Badge
                                                variant="outline"
                                                className={requestStatusBadgeClass(
                                                    log.status_to,
                                                )}
                                            >
                                                {log.status_to_label}
                                            </Badge>

                                            {showInternalDetails && (
                                                <Badge
                                                    variant="secondary"
                                                    className="gap-1 text-[11px]"
                                                >
                                                    {log.is_visible_to_visitor ? (
                                                        <>
                                                            <Eye className="size-3" />
                                                            Tampil Publik
                                                        </>
                                                    ) : (
                                                        <>
                                                            <EyeOff className="size-3" />
                                                            Internal Saja
                                                        </>
                                                    )}
                                                </Badge>
                                            )}

                                            <span className="font-mono text-xs text-muted-foreground">
                                                {formatRequestDateTime(
                                                    log.created_at,
                                                )}
                                            </span>
                                            {showInternalDetails &&
                                                log.updater_name && (
                                                    <span className="text-xs text-muted-foreground">
                                                        · oleh{' '}
                                                        <strong>
                                                            {log.updater_name}
                                                        </strong>
                                                    </span>
                                                )}
                                        </div>

                                        {log.public_note && (
                                            <div className="rounded-xl border bg-muted/30 px-4 py-3 text-sm">
                                                {showInternalDetails && (
                                                    <div className="mb-1 text-[11px] font-semibold text-muted-foreground uppercase">
                                                        Catatan Publik (Terlihat
                                                        Pemohon)
                                                    </div>
                                                )}
                                                <p className="leading-relaxed whitespace-pre-line">
                                                    {log.public_note}
                                                </p>
                                            </div>
                                        )}

                                        {showInternalDetails &&
                                            log.internal_note && (
                                                <div className="rounded-xl border border-dashed border-mayura-gold/70 bg-amber-50/70 px-4 py-3 text-sm dark:border-amber-800 dark:bg-amber-950/30">
                                                    <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-amber-800 uppercase dark:text-amber-300">
                                                        <Lock className="size-3" />
                                                        Catatan Internal Pegawai
                                                        (Rahasia)
                                                    </div>
                                                    <p className="whitespace-pre-line text-amber-950 dark:text-amber-100">
                                                        {log.internal_note}
                                                    </p>
                                                </div>
                                            )}
                                    </li>
                                );
                            })}
                        </ol>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
