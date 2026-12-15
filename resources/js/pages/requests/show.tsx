import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    BellRing,
    ClipboardCheck,
    Contact,
    Download,
    ExternalLink,
    Hand,
    Lock,
    MessageSquareHeart,
    RefreshCw,
    Send,
    Star,
    Trash2,
    UserCog,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import InputError from '@/components/input-error';
import { TrackingTimeline } from '@/components/TrackingTimeline';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    REQUEST_CHANNEL_LABELS,
    formatRequestDateTime,
} from '@/lib/service-request-badges';
import { dashboard } from '@/routes';
import { index as publicTrackingIndex } from '@/routes/public/tracking';
import {
    assign,
    claim,
    destroy as destroyRequest,
    file as requestFileRoute,
    index as requestsIndex,
    remindFeedback,
    sendSkd,
    show,
    updateStatus,
} from '@/routes/requests';
import { show as showVisitor } from '@/routes/visitors';
import type {
    PublicEmployeeOption,
    RequestStatus,
    SelectOption,
    ServiceRequestDetail,
} from '@/types';

type Props = {
    serviceRequest: ServiceRequestDetail;
    allowedNextStatuses: SelectOption[];
    employees: PublicEmployeeOption[];
    can: {
        assign: boolean;
        claim: boolean;
        update_status: boolean;
        upload_result: boolean;
        send_skd?: boolean;
        remind_feedback?: boolean;
        delete?: boolean;
    };
};

export default function ServiceRequestShow({
    serviceRequest,
    allowedNextStatuses,
    employees,
    can,
}: Props) {
    const [resultFileKey, setResultFileKey] = useState(0);

    const assignForm = useForm({
        assigned_to: serviceRequest.assigned_to
            ? String(serviceRequest.assigned_to)
            : '',
        internal_note: '',
    });

    const statusForm = useForm({
        status: (allowedNextStatuses[0]?.value as RequestStatus | '') || '',
        public_note: '',
        internal_note: '',
        is_visible_to_visitor: true,
        result_file: null as File | null,
    });

    const firstAllowedStatus =
        (allowedNextStatuses[0]?.value as RequestStatus | '') || '';

    useEffect(() => {
        statusForm.setData('status', firstAllowedStatus);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [serviceRequest.current_status, firstAllowedStatus]);

    useEffect(() => {
        assignForm.setData(
            'assigned_to',
            serviceRequest.assigned_to ? String(serviceRequest.assigned_to) : '',
        );
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [serviceRequest.assigned_to]);

    const handleAssignSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        assignForm.transform((data) => ({
            ...data,
            assigned_to: data.assigned_to ? Number(data.assigned_to) : null,
        }));

        assignForm.patch(assign.url(serviceRequest.id), {
            preserveScroll: true,
            onSuccess: () => assignForm.setData('internal_note', ''),
        });
    };

    const handleStatusSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!statusForm.data.status) {
            return;
        }

        statusForm.post(updateStatus.url(serviceRequest.id), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                statusForm.reset('public_note', 'internal_note', 'result_file');
                setResultFileKey((k) => k + 1);
            },
        });
    };

    const forcePublicVisible =
        statusForm.data.status === 'PERLU_REVISI' ||
        statusForm.data.status === 'DITOLAK' ||
        statusForm.data.status === 'SELESAI';

    const requiresPublicNote =
        statusForm.data.status === 'PERLU_REVISI' ||
        statusForm.data.status === 'DITOLAK';

    const attachmentHref = serviceRequest.attachment_url
        ? requestFileRoute.url({
              serviceRequest: serviceRequest.id,
              type: 'attachment',
          })
        : null;
    const [sendingSkd, setSendingSkd] = useState(false);
    const [remindingFeedback, setRemindingFeedback] = useState(false);
    const [claiming, setClaiming] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);

    const handleRemindFeedback = () => {
        setRemindingFeedback(true);
        router.post(
            remindFeedback.url(serviceRequest.id),
            {},
            {
                preserveScroll: true,
                onError: (errors) => {
                    const first = Object.values(errors)[0];
                    if (first) toast.error(first);
                },
                onFinish: () => setRemindingFeedback(false),
            },
        );
    };

    const handleClaim = () => {
        setClaiming(true);
        router.post(
            claim.url(serviceRequest.id),
            {},
            {
                preserveScroll: true,
                onError: (errors) => {
                    const first = Object.values(errors)[0];
                    if (first) toast.error(first);
                },
                onFinish: () => setClaiming(false),
            },
        );
    };

    const handleSendSkd = () => {
        setSendingSkd(true);
        router.post(
            sendSkd.url(serviceRequest.id),
            {},
            {
                preserveScroll: true,
                onError: (errors) => {
                    const first = Object.values(errors)[0];
                    if (first) toast.error(first);
                },
                onFinish: () => setSendingSkd(false),
            },
        );
    };

    const resultHref = serviceRequest.result_file_url
        ? requestFileRoute.url({
              serviceRequest: serviceRequest.id,
              type: 'result',
          })
        : null;

    return (
        <>
            <Head title={`Tiket ${serviceRequest.ticket_number}`} />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="ghost" size="sm" asChild>
                            <Link href={requestsIndex.url()}>
                                <ArrowLeft className="mr-1.5 size-4" />
                                Kembali ke Daftar Tiket
                            </Link>
                        </Button>
                        <Badge variant="outline">
                            {REQUEST_CHANNEL_LABELS[serviceRequest.channel]}
                        </Badge>
                        {serviceRequest.current_status === 'SELESAI' &&
                            (serviceRequest.feedback ? (
                                <Badge
                                    variant="outline"
                                    className="border-emerald-400/60 bg-emerald-50/70 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
                                    data-test="show-request-feedback-badge"
                                >
                                    <Star className="mr-1 size-3.5 fill-amber-400 text-amber-500" />
                                    SKM{' '}
                                    {Number(
                                        serviceRequest.feedback.rating,
                                    ).toFixed(1)}
                                    /5
                                </Badge>
                            ) : (
                                <Badge
                                    variant="outline"
                                    className="border-amber-400/70 bg-amber-50/70 text-amber-800 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-300"
                                    data-test="show-request-feedback-pending"
                                >
                                    SKM Belum Diisi
                                </Badge>
                            ))}
                        {serviceRequest.is_skd_respondent && (
                            <Badge
                                variant="outline"
                                className="border-indigo-400/70 bg-indigo-50/80 text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-200"
                                data-test="show-request-skd-badge"
                            >
                                <ClipboardCheck className="mr-1 size-3.5" />
                                Responden SKD
                                {(serviceRequest.skd_sent_count ?? 0) > 1
                                    ? ` (${serviceRequest.skd_sent_count}x)`
                                    : ''}
                            </Badge>
                        )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {can.claim && (
                            <Button
                                type="button"
                                size="sm"
                                disabled={claiming}
                                className="bg-mayura-teal text-white hover:bg-teal-600"
                                onClick={handleClaim}
                                data-test="show-claim-btn"
                            >
                                <Hand className="mr-1.5 size-4" />
                                {claiming ? 'Mengambil...' : 'Ambil Tiket'}
                            </Button>
                        )}
                        {can.remind_feedback &&
                            serviceRequest.current_status === 'SELESAI' &&
                            !serviceRequest.feedback && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={remindingFeedback}
                                    className="border-amber-400/70 bg-amber-50/80 text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
                                    onClick={handleRemindFeedback}
                                    data-test="show-remind-feedback-btn"
                                >
                                    <BellRing className="mr-1.5 size-4 text-amber-600 dark:text-amber-300" />
                                    {remindingFeedback
                                        ? 'Mengirim SKM...'
                                        : serviceRequest.feedback_reminded_at
                                          ? 'Ingatkan SKM Lagi'
                                          : 'Ingatkan SKM'}
                                </Button>
                            )}
                        {can.send_skd &&
                            serviceRequest.current_status === 'SELESAI' && (
                                <Button
                                    type="button"
                                    size="sm"
                                    disabled={sendingSkd}
                                    className="bg-indigo-600 text-white hover:bg-indigo-700"
                                    onClick={handleSendSkd}
                                    data-test="show-send-skd-btn"
                                >
                                    <Send className="mr-1.5 size-4" />
                                    {sendingSkd
                                        ? 'Mengirim SKD...'
                                        : serviceRequest.is_skd_respondent
                                          ? 'Kirim Ulang Link SKD'
                                          : 'Kirim Link SKD'}
                                </Button>
                            )}
                        {resultHref && (
                            <Button variant="outline" size="sm" asChild>
                                <a href={resultHref}>
                                    <Download className="mr-1.5 size-4" />
                                    Unduh File Hasil
                                </a>
                            </Button>
                        )}
                        {serviceRequest.satker?.slug && (
                            <Button variant="outline" size="sm" asChild>
                                <a
                                    href={publicTrackingIndex.url(
                                        serviceRequest.satker.slug,
                                        {
                                            query: {
                                                ticket_number:
                                                    serviceRequest.ticket_number,
                                            },
                                        },
                                    )}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    <ExternalLink className="mr-1.5 size-4" />
                                    Halaman Lacak Publik
                                </a>
                            </Button>
                        )}
                        {can.delete && (
                            <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                onClick={() => setDeleteOpen(true)}
                                data-test="show-delete-request-btn"
                            >
                                <Trash2 className="mr-1.5 size-4" />
                                Hapus Tiket
                            </Button>
                        )}
                    </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-3">
                    {/* Kolom Utama: Ringkasan, Stepper & Kronologi Lengkap */}
                    <div className="lg:col-span-2">
                        <TrackingTimeline
                            ticket={{
                                ...serviceRequest,
                                visitor_name:
                                    serviceRequest.visitor?.full_name ?? null,
                            }}
                            showInternalDetails={true}
                            interactivePublic={false}
                            attachmentDownloadHref={attachmentHref}
                            resultDownloadHref={resultHref}
                        />
                    </div>

                    {/* Sidebar Operasional */}
                    <div className="space-y-6">
                        {/* Panel SKM jika SELESAI */}
                        {serviceRequest.current_status === 'SELESAI' && (
                            <Card>
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2 text-base">
                                        <MessageSquareHeart className="size-4 text-emerald-600" />
                                        <span>
                                            Survei Kepuasan Masyarakat (SKM)
                                        </span>
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-3 text-sm">
                                    {serviceRequest.feedback ? (
                                        <>
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs text-muted-foreground">
                                                    Nilai Keseluruhan
                                                </span>
                                                <Badge className="bg-emerald-600 text-white">
                                                    <Star className="mr-1 size-3 fill-amber-300 text-amber-200" />
                                                    {Number(
                                                        serviceRequest.feedback
                                                            .rating,
                                                    ).toFixed(1)}{' '}
                                                    / 5
                                                </Badge>
                                            </div>
                                            <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                                                <div>
                                                    Petugas:{' '}
                                                    <strong className="text-foreground">
                                                        {serviceRequest.feedback
                                                            .staff_rating ??
                                                            serviceRequest
                                                                .feedback
                                                                .rating}{' '}
                                                        / 5
                                                    </strong>
                                                </div>
                                                <div>
                                                    Sarana:{' '}
                                                    <strong className="text-foreground">
                                                        {serviceRequest.feedback
                                                            .facility_rating ??
                                                            serviceRequest
                                                                .feedback
                                                                .rating}{' '}
                                                        / 5
                                                    </strong>
                                                </div>
                                            </div>
                                            {serviceRequest.feedback
                                                .comment && (
                                                <p className="rounded-md bg-muted/50 p-2.5 text-xs text-muted-foreground italic">
                                                    &ldquo;
                                                    {
                                                        serviceRequest.feedback
                                                            .comment
                                                    }
                                                    &rdquo;
                                                </p>
                                            )}
                                        </>
                                    ) : (
                                        <div className="space-y-2.5">
                                            <p className="text-xs text-muted-foreground">
                                                Pemohon belum mengisi survei
                                                kepuasan (SKM) untuk tiket ini.
                                            </p>
                                            {serviceRequest.feedback_reminded_at && (
                                                <p className="text-xs text-muted-foreground">
                                                    Terakhir diingatkan:{' '}
                                                    <span className="font-mono">
                                                        {formatRequestDateTime(
                                                            serviceRequest.feedback_reminded_at,
                                                        )}
                                                    </span>
                                                </p>
                                            )}
                                            {can.remind_feedback && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    className="w-full border-amber-400/70 bg-amber-50/80 text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
                                                    disabled={remindingFeedback}
                                                    onClick={
                                                        handleRemindFeedback
                                                    }
                                                >
                                                    <BellRing className="mr-1.5 size-4 text-amber-600 dark:text-amber-300" />
                                                    {remindingFeedback
                                                        ? 'Mengirim...'
                                                        : serviceRequest.feedback_reminded_at
                                                          ? 'Ingatkan SKM Lagi'
                                                          : 'Ingatkan SKM'}
                                                </Button>
                                            )}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        )}

                        {/* Identitas Pemohon */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <Contact className="size-4" />
                                    <span>Data Pemohon</span>
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3 text-sm">
                                {serviceRequest.visitor ? (
                                    <>
                                        <div>
                                            <div className="text-xs text-muted-foreground">
                                                Nama Pemohon
                                            </div>
                                            <Link
                                                href={showVisitor.url(
                                                    serviceRequest.visitor.id,
                                                )}
                                                className="font-medium text-primary hover:underline"
                                            >
                                                {
                                                    serviceRequest.visitor
                                                        .full_name
                                                }
                                            </Link>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            <div>
                                                <div className="text-xs text-muted-foreground">
                                                    No. WhatsApp
                                                </div>
                                                <div className="font-mono text-xs">
                                                    {
                                                        serviceRequest.visitor
                                                            .phone_wa
                                                    }
                                                </div>
                                            </div>
                                            <div>
                                                <div className="text-xs text-muted-foreground">
                                                    PIN Lacak
                                                </div>
                                                <div className="font-mono text-xs font-bold">
                                                    {
                                                        serviceRequest.tracking_pin
                                                    }
                                                </div>
                                            </div>
                                        </div>
                                        <div>
                                            <div className="text-xs text-muted-foreground">
                                                Instansi
                                            </div>
                                            <div>
                                                {serviceRequest.visitor
                                                    .institution_name || '—'}
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <p className="text-muted-foreground">
                                        Data pemohon tidak tersedia.
                                    </p>
                                )}
                            </CardContent>
                        </Card>

                        {/* Panel Disposisi PIC */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <UserCog className="size-4" />
                                    <span>Disposisi PIC</span>
                                </CardTitle>
                                <CardDescription>
                                    {can.assign
                                        ? 'Tentukan pegawai penanggung jawab (PIC) pemroses tiket atau ambil sendiri.'
                                        : serviceRequest.current_status ===
                                                'SELESAI' ||
                                            serviceRequest.current_status ===
                                                'DITOLAK'
                                          ? 'Tiket sudah berstatus final sehingga tidak dapat didisposisikan lagi.'
                                          : can.claim
                                            ? 'Ambil tiket ini untuk mulai memproses, atau tunggu disposisi dari Admin.'
                                            : 'Penugasan atau pemindahan PIC tiket ditetapkan oleh Admin Satker.'}
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {can.assign ? (
                                    <form
                                        onSubmit={handleAssignSubmit}
                                        className="space-y-4"
                                        data-test="assign-form"
                                    >
                                        <div className="grid gap-2">
                                            <Label htmlFor="show-assign-pic">
                                                Penanggung Jawab (PIC)
                                            </Label>
                                            <Select
                                                value={
                                                    assignForm.data
                                                        .assigned_to || 'none'
                                                }
                                                onValueChange={(value) =>
                                                    assignForm.setData(
                                                        'assigned_to',
                                                        value === 'none'
                                                            ? ''
                                                            : value,
                                                    )
                                                }
                                            >
                                                <SelectTrigger
                                                    id="show-assign-pic"
                                                    data-test="show-assign-pic"
                                                >
                                                    <SelectValue placeholder="Pilih pegawai" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="none">
                                                        Belum ditentukan
                                                    </SelectItem>
                                                    {employees.map((emp) => (
                                                        <SelectItem
                                                            key={emp.id}
                                                            value={String(
                                                                emp.id,
                                                            )}
                                                        >
                                                            {emp.full_name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <InputError
                                                message={
                                                    assignForm.errors
                                                        .assigned_to
                                                }
                                            />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="show-assign-note">
                                                Catatan Disposisi Internal
                                            </Label>
                                            <textarea
                                                id="show-assign-note"
                                                value={
                                                    assignForm.data
                                                        .internal_note
                                                }
                                                onChange={(e) =>
                                                    assignForm.setData(
                                                        'internal_note',
                                                        e.target.value,
                                                    )
                                                }
                                                rows={2}
                                                placeholder="Instruksi singkat untuk tim..."
                                                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                                            />
                                            <InputError
                                                message={
                                                    assignForm.errors
                                                        .internal_note
                                                }
                                            />
                                        </div>

                                        <Button
                                            type="submit"
                                            className="w-full"
                                            disabled={assignForm.processing}
                                            data-test="submit-assign-btn"
                                        >
                                            {assignForm.processing
                                                ? 'Menyimpan...'
                                                : 'Simpan Disposisi'}
                                        </Button>
                                    </form>
                                ) : (
                                    <div className="space-y-3">
                                        <dl className="space-y-2 text-sm">
                                            <div>
                                                <dt className="text-xs text-muted-foreground">
                                                    PIC Bertugas
                                                </dt>
                                                <dd className="font-medium">
                                                    {serviceRequest.assignee
                                                        ?.full_name ??
                                                        'Belum ditentukan'}
                                                </dd>
                                            </div>
                                        </dl>
                                        {can.claim && (
                                            <Button
                                                type="button"
                                                className="w-full bg-mayura-teal text-white hover:bg-teal-600"
                                                disabled={claiming}
                                                onClick={handleClaim}
                                                data-test="sidebar-claim-btn"
                                            >
                                                <Hand className="mr-1.5 size-4" />
                                                {claiming
                                                    ? 'Mengambil...'
                                                    : 'Ambil Tiket'}
                                            </Button>
                                        )}
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Panel Update Status */}
                        {can.update_status && allowedNextStatuses.length > 0 ? (
                            <Card>
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2 text-base">
                                        <RefreshCw className="size-4" />
                                        <span>Pembaruan Status &amp; Log</span>
                                    </CardTitle>
                                    <CardDescription>
                                        Pisahkan catatan untuk pemohon (
                                        <code>public_note</code>) dan catatan
                                        internal pegawai (
                                        <code>internal_note</code>).
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <form
                                        onSubmit={handleStatusSubmit}
                                        className="space-y-4"
                                        data-test="update-status-form"
                                    >
                                        <div className="grid gap-2">
                                            <Label htmlFor="show-status-select">
                                                Ubah Ke Status *
                                            </Label>
                                            <Select
                                                value={statusForm.data.status}
                                                onValueChange={(value) =>
                                                    statusForm.setData(
                                                        'status',
                                                        value as RequestStatus,
                                                    )
                                                }
                                            >
                                                <SelectTrigger
                                                    id="show-status-select"
                                                    data-test="show-status-select"
                                                >
                                                    <SelectValue placeholder="Pilih status tujuan" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {allowedNextStatuses.map(
                                                        (opt) => (
                                                            <SelectItem
                                                                key={opt.value}
                                                                value={
                                                                    opt.value
                                                                }
                                                            >
                                                                {opt.label}
                                                            </SelectItem>
                                                        ),
                                                    )}
                                                </SelectContent>
                                            </Select>
                                            <InputError
                                                message={
                                                    statusForm.errors.status
                                                }
                                            />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="show-public-note">
                                                Catatan Publik (Terlihat
                                                Pemohon)
                                                {requiresPublicNote
                                                    ? ' * (Wajib)'
                                                    : ''}
                                            </Label>
                                            <textarea
                                                id="show-public-note"
                                                value={
                                                    statusForm.data.public_note
                                                }
                                                onChange={(e) =>
                                                    statusForm.setData(
                                                        'public_note',
                                                        e.target.value,
                                                    )
                                                }
                                                rows={3}
                                                required={requiresPublicNote}
                                                placeholder="Keterangan progres atau alasan revisi/penolakan untuk pemohon..."
                                                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                                                data-test="show-public-note"
                                            />
                                            <InputError
                                                message={
                                                    statusForm.errors
                                                        .public_note
                                                }
                                            />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="show-internal-note"
                                                className="flex items-center gap-1"
                                            >
                                                <Lock className="size-3.5 text-amber-600" />
                                                <span>
                                                    Catatan Internal Pegawai BPS
                                                </span>
                                            </Label>
                                            <textarea
                                                id="show-internal-note"
                                                value={
                                                    statusForm.data
                                                        .internal_note
                                                }
                                                onChange={(e) =>
                                                    statusForm.setData(
                                                        'internal_note',
                                                        e.target.value,
                                                    )
                                                }
                                                rows={2}
                                                placeholder="Catatan koordinasi internal (rahasia, tidak tampil di public tracing)..."
                                                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                                                data-test="show-internal-note"
                                            />
                                            <InputError
                                                message={
                                                    statusForm.errors
                                                        .internal_note
                                                }
                                            />
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <Checkbox
                                                id="show-visible-visitor"
                                                checked={
                                                    forcePublicVisible ||
                                                    statusForm.data
                                                        .is_visible_to_visitor
                                                }
                                                disabled={forcePublicVisible}
                                                onCheckedChange={(checked) =>
                                                    statusForm.setData(
                                                        'is_visible_to_visitor',
                                                        Boolean(checked),
                                                    )
                                                }
                                            />
                                            <Label
                                                htmlFor="show-visible-visitor"
                                                className="text-xs font-normal"
                                            >
                                                Tampilkan entri ini ke halaman
                                                lacak publik
                                            </Label>
                                        </div>

                                        {can.upload_result &&
                                            statusForm.data.status ===
                                                'SELESAI' && (
                                                <div className="grid gap-2 rounded-lg border border-emerald-400/60 bg-emerald-50/40 p-3 dark:bg-emerald-950/20">
                                                    <Label htmlFor="show-result-file">
                                                        Unggah File Hasil Data /
                                                        Surat (maks. 10MB)
                                                    </Label>
                                                    <Input
                                                        key={resultFileKey}
                                                        id="show-result-file"
                                                        type="file"
                                                        accept=".pdf,.doc,.docx,.xls,.xlsx,.zip,.jpg,.jpeg,.png"
                                                        onChange={(e) =>
                                                            statusForm.setData(
                                                                'result_file',
                                                                e.target
                                                                    .files?.[0] ??
                                                                    null,
                                                            )
                                                        }
                                                        data-test="show-result-file"
                                                    />
                                                    <InputError
                                                        message={
                                                            statusForm.errors
                                                                .result_file
                                                        }
                                                    />
                                                </div>
                                            )}

                                        <Button
                                            type="submit"
                                            className="w-full"
                                            disabled={statusForm.processing}
                                            data-test="submit-status-btn"
                                        >
                                            {statusForm.processing
                                                ? 'Menyimpan...'
                                                : 'Simpan Pembaruan Status'}
                                        </Button>
                                    </form>
                                </CardContent>
                            </Card>
                        ) : (
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-base">
                                        Status Pembaruan
                                    </CardTitle>
                                    <CardDescription>
                                        {allowedNextStatuses.length === 0
                                            ? `Tiket berstatus final (${serviceRequest.current_status_label}).`
                                            : can.claim
                                              ? 'Ambil tiket ini terlebih dahulu agar Anda dapat memproses dan memperbarui statusnya.'
                                              : serviceRequest.assignee
                                                ? `Tiket ini sedang ditangani oleh ${serviceRequest.assignee.full_name}. Hanya PIC yang mengambil/didelegasikan atau Admin yang dapat memproses tiket ini. Hubungi Admin untuk disposisi ulang.`
                                                : 'Anda hanya memiliki akses lihat (read-only) untuk tiket ini.'}
                                    </CardDescription>
                                </CardHeader>
                                {can.claim && allowedNextStatuses.length > 0 && (
                                    <CardContent>
                                        <Button
                                            type="button"
                                            className="w-full bg-mayura-teal text-white hover:bg-teal-600"
                                            disabled={claiming}
                                            onClick={handleClaim}
                                        >
                                            <Hand className="mr-1.5 size-4" />
                                            {claiming
                                                ? 'Mengambil...'
                                                : 'Ambil Tiket'}
                                        </Button>
                                    </CardContent>
                                )}
                            </Card>
                        )}
                    </div>
                </div>
            </div>

            <ConfirmDeleteDialog
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
                title="Hapus Tiket Layanan"
                description={`Yakin ingin menghapus tiket ${serviceRequest.ticket_number} (${serviceRequest.subject}) beserta seluruh riwayat pelacakannya?`}
                deleteUrl={destroyRequest.url(serviceRequest.id)}
            />
        </>
    );
}

ServiceRequestShow.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Tiket Layanan', href: requestsIndex() },
        { title: 'Detail Tiket', href: show(1) },
    ],
};
