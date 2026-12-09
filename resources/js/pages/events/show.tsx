import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    CalendarDays,
    Camera,
    CheckCircle2,
    Download,
    FileCheck2,
    FileDown,
    FileSpreadsheet,
    FileText,
    FolderPlus,
    Lock,
    MapPin,
    Plus,
    QrCode,
    ScanBarcode,
    Search,
    Send,
    Trash2,
    Upload,
    XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import InputError from '@/components/input-error';
import { PaginationBar } from '@/components/pagination-bar';
import { QrScannerModal } from '@/components/QrScannerModal';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { dashboard } from '@/routes';
import {
    attendancePdf,
    complete as completeEvent,
    index as eventsIndex,
    show,
    verify as verifyEventInvitation,
} from '@/routes/events';
import {
    importMethod as importInvitations,
    queueWaAll,
    store as storeInvitation,
} from '@/routes/events/invitations';
import {
    deleteFile as deleteRequirementFile,
    destroy as destroyRequirement,
    store as storeRequirement,
    upload as uploadRequirement,
} from '@/routes/events/requirements';
import {
    destroy as destroyInvitation,
    importTemplate,
    qr as invitationQr,
    queueWa,
} from '@/routes/invitations';
import type {
    EventItem,
    EventRequirementItem,
    EventRequirementStage,
    InvitationItem,
    PaginatedData,
    SelectOption,
    VerificationResult,
} from '@/types';

type Props = {
    event: EventItem;
    invitations: PaginatedData<InvitationItem>;
    summary: {
        total: number;
        hadir: number;
        belumHadir: number;
        waPending: number;
    };
    requirementStages?: SelectOption[];
    verificationResult?: VerificationResult | null;
    filters: {
        search: string;
        checkin_status: string;
        wa_sent_status: string;
    };
};

const DEFAULT_STAGE_OPTIONS: SelectOption[] = [
    { value: 'PRE_EVENT', label: 'Persiapan Event' },
    { value: 'EXECUTION', label: 'Pelaksanaan' },
    { value: 'POST_EVENT', label: 'Pasca Event (Selesai)' },
];

const formatFileSize = (bytes: number | null): string => {
    if (!bytes || bytes <= 0) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const stageBadgeClass = (stage: EventRequirementStage): string => {
    switch (stage) {
        case 'PRE_EVENT':
            return 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300';
        case 'EXECUTION':
            return 'border-teal-300 bg-teal-50 text-teal-700 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-300';
        case 'POST_EVENT':
            return 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300';
    }
};

export default function EventShow({
    event,
    invitations,
    summary,
    requirementStages = DEFAULT_STAGE_OPTIONS,
    verificationResult,
    filters,
}: Props) {
    const { auth } = usePage().props;
    const permissions = auth.user?.permissions ?? [];
    const canUpdateEvent = permissions.includes('events.update');
    const canCreateInvitation = permissions.includes('invitations.create');
    const canDeleteInvitation = permissions.includes('invitations.delete');
    const canSendWa = permissions.includes('invitations.send_wa');
    const canVerifyInvitation = permissions.includes('invitations.verify');

    const [search, setSearch] = useState(filters.search);
    const [checkinFilter, setCheckinFilter] = useState(
        filters.checkin_status || 'all',
    );
    const [waFilter, setWaFilter] = useState(filters.wa_sent_status || 'all');

    // Participant modals
    const [addOpen, setAddOpen] = useState(false);
    const [importOpen, setImportOpen] = useState(false);
    const [qrInvitation, setQrInvitation] = useState<InvitationItem | null>(
        null,
    );
    const [deletingItem, setDeletingItem] = useState<InvitationItem | null>(
        null,
    );

    // Requirement & Complete Event modals
    const [addReqOpen, setAddReqOpen] = useState(false);
    const [uploadingReq, setUploadingReq] =
        useState<EventRequirementItem | null>(null);
    const [deletingReq, setDeletingReq] = useState<EventRequirementItem | null>(
        null,
    );
    const [completeModalOpen, setCompleteModalOpen] = useState(false);
    const [completeFiles, setCompleteFiles] = useState<
        Record<number, File | null>
    >({});
    const [completing, setCompleting] = useState(false);

    // Per-Event Barcode / QR Scanner state
    const [scannerOpen, setScannerOpen] = useState(false);
    const [scanCode, setScanCode] = useState('');
    const [scanSubmitting, setScanSubmitting] = useState(false);
    const [scanResult, setScanResult] = useState<VerificationResult | null>(
        verificationResult ?? null,
    );
    const scanInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (verificationResult !== undefined) {
            setScanResult(verificationResult ?? null);
        }
    }, [verificationResult]);

    const addForm = useForm({
        invitee_name: '',
        invitee_institution: '',
        invitee_phone_wa: '',
    });

    const importForm = useForm({
        file: null as File | null,
    });

    const reqAddForm = useForm({
        title: '',
        category: 'CUSTOM',
        stage: 'PRE_EVENT' as EventRequirementStage,
        is_required: true,
        notes: '',
        file: null as File | null,
    });

    const reqUploadForm = useForm({
        file: null as File | null,
        notes: '',
    });

    const requirements = event.requirements ?? [];
    const reqTotal = requirements.length;
    const reqUploaded = requirements.filter((r) => r.is_uploaded).length;
    const postEventRequirements = requirements.filter(
        (r) => r.stage === 'POST_EVENT',
    );
    const pendingPostEventRequired = postEventRequirements.filter(
        (r) => r.is_required && !r.is_uploaded,
    );
    const attendancePercent =
        summary.total > 0
            ? Math.round((summary.hadir / summary.total) * 100)
            : 0;

    const applyFilters = (overrides?: {
        search?: string;
        checkin_status?: string;
        wa_sent_status?: string;
    }) => {
        const next = {
            search: overrides?.search ?? search,
            checkin_status: overrides?.checkin_status ?? checkinFilter,
            wa_sent_status: overrides?.wa_sent_status ?? waFilter,
        };

        router.get(
            show.url(event.id, {
                query: {
                    search: next.search || undefined,
                    checkin_status:
                        next.checkin_status !== 'all'
                            ? next.checkin_status
                            : undefined,
                    wa_sent_status:
                        next.wa_sent_status !== 'all'
                            ? next.wa_sent_status
                            : undefined,
                },
            }),
            {},
            { preserveState: true, replace: true },
        );
    };

    const submitEventScan = useCallback(
        (code: string, confirmDifferentDate = false) => {
            const trimmed = code.trim();
            if (!trimmed) {
                return;
            }

            setScanSubmitting(true);
            router.post(
                verifyEventInvitation.url(event.id),
                {
                    code: trimmed,
                    confirm_different_date: confirmDifferentDate,
                },
                {
                    preserveScroll: true,
                    preserveState: true,
                    onSuccess: () => {
                        setScanCode('');
                        scanInputRef.current?.focus();
                    },
                    onFinish: () => setScanSubmitting(false),
                },
            );
        },
        [event.id],
    );

    const handleQrCameraDetected = useCallback(
        (decodedText: string) => {
            setScanCode(decodedText);
            submitEventScan(decodedText, false);
        },
        [submitEventScan],
    );

    const handleAddSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        addForm.post(storeInvitation.url(event.id), {
            preserveScroll: true,
            onSuccess: () => {
                addForm.reset();
                setAddOpen(false);
            },
        });
    };

    const handleImportSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        importForm.post(importInvitations.url(event.id), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                importForm.reset();
                setImportOpen(false);
            },
        });
    };

    const handleAddRequirementSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        reqAddForm.post(storeRequirement.url(event.id), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                reqAddForm.reset();
                setAddReqOpen(false);
            },
        });
    };

    const openUploadModal = (req: EventRequirementItem) => {
        setUploadingReq(req);
        reqUploadForm.setData({
            file: null,
            notes: req.notes ?? '',
        });
        reqUploadForm.clearErrors();
    };

    const handleUploadRequirementSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!uploadingReq) return;

        reqUploadForm.post(
            uploadRequirement.url({
                event: event.id,
                requirement: uploadingReq.id,
            }),
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => {
                    reqUploadForm.reset();
                    setUploadingReq(null);
                },
            },
        );
    };

    const handleRemoveRequirementFile = (req: EventRequirementItem) => {
        router.delete(
            deleteRequirementFile.url({
                event: event.id,
                requirement: req.id,
            }),
            { preserveScroll: true },
        );
    };

    const handleCompleteEventSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setCompleting(true);

        const fd = new FormData();
        Object.entries(completeFiles).forEach(([reqId, file]) => {
            if (file) {
                fd.append(`files[${reqId}]`, file);
            }
        });

        router.post(completeEvent.url(event.id), fd, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setCompleteFiles({});
                setCompleteModalOpen(false);
            },
            onFinish: () => setCompleting(false),
        });
    };

    const handleQueueSingleWa = (invitation: InvitationItem) => {
        router.post(queueWa.url(invitation.id), {}, { preserveScroll: true });
    };

    const handleQueueAllWa = () => {
        router.post(queueWaAll.url(event.id), {}, { preserveScroll: true });
    };

    return (
        <>
            <Head title={`${event.event_code} — ${event.title}`} />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                    <div className="space-y-1.5">
                        <Button variant="ghost" size="sm" asChild>
                            <Link href={eventsIndex()}>
                                <ArrowLeft className="mr-1 size-4" />
                                Kembali ke Daftar Event
                            </Link>
                        </Button>
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline" className="font-mono">
                                {event.event_code}
                            </Badge>
                            <Badge
                                variant={
                                    event.status === 'ACTIVE'
                                        ? 'default'
                                        : event.status === 'COMPLETED'
                                          ? 'secondary'
                                          : event.status === 'CANCELLED'
                                            ? 'destructive'
                                            : 'outline'
                                }
                            >
                                {event.status}
                            </Badge>
                            {event.unit && (
                                <Badge variant="secondary">
                                    {event.unit.code} · {event.unit.name}
                                </Badge>
                            )}
                        </div>
                        <h1 className="text-2xl font-bold tracking-tight text-mayura-navy dark:text-white">
                            {event.title}
                        </h1>
                        {event.description && (
                            <p className="max-w-3xl text-sm text-muted-foreground">
                                {event.description}
                            </p>
                        )}
                        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                            <span className="flex items-center gap-1.5">
                                <CalendarDays className="size-4 text-mayura-teal" />
                                {event.event_date} · {event.start_time}
                                {event.end_time
                                    ? ` - ${event.end_time}`
                                    : ''}{' '}
                                WITA
                            </span>
                            <span className="flex items-center gap-1.5">
                                <MapPin className="size-4 text-mayura-teal" />
                                {event.location}
                            </span>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {canUpdateEvent &&
                            event.status !== 'COMPLETED' &&
                            event.status !== 'CANCELLED' && (
                                <Button
                                    variant="outline"
                                    className="border-emerald-500/60 text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/30"
                                    onClick={() => setCompleteModalOpen(true)}
                                    data-test="complete-event-btn"
                                >
                                    <CheckCircle2 className="mr-1.5 size-4" />
                                    Tandai Event Selesai
                                </Button>
                            )}
                        {canCreateInvitation && (
                            <>
                                <Button
                                    onClick={() => setAddOpen(true)}
                                    data-test="add-participant-btn"
                                >
                                    <Plus className="mr-1.5 size-4" />
                                    Tambah Peserta
                                </Button>
                                <Button
                                    variant="outline"
                                    onClick={() => setImportOpen(true)}
                                    data-test="import-participants-btn"
                                >
                                    <FileSpreadsheet className="mr-1.5 size-4" />
                                    Impor Excel / CSV
                                </Button>
                            </>
                        )}
                        {canSendWa && summary.waPending > 0 && (
                            <Button
                                variant="secondary"
                                onClick={handleQueueAllWa}
                                data-test="queue-wa-all-btn"
                            >
                                <Send className="mr-1.5 size-4" />
                                Antrekan WA ({summary.waPending})
                            </Button>
                        )}
                        <Button variant="outline" asChild>
                            <a
                                href={attendancePdf.url(event.id)}
                                target="_blank"
                                rel="noopener noreferrer"
                                data-test="export-attendance-pdf-btn"
                            >
                                <FileDown className="mr-1.5 size-4" />
                                Cetak PDF Daftar Hadir
                            </a>
                        </Button>
                    </div>
                </div>

                {/* Alert Pengingat Notula / Dokumen Pasca Event jika Event sudah COMPLETED */}
                {event.status === 'COMPLETED' &&
                    pendingPostEventRequired.length > 0 && (
                        <Alert
                            className="border-amber-300 bg-amber-50/75 dark:border-amber-800 dark:bg-amber-950/30"
                            data-test="post-event-reminder-alert"
                        >
                            <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
                            <AlertTitle className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                                Kegiatan Selesai — Dokumen Pasca Event Belum
                                Diunggah
                            </AlertTitle>
                            <AlertDescription className="mt-1 flex flex-col justify-between gap-2 text-xs text-amber-800 sm:flex-row sm:items-center dark:text-amber-300">
                                <span>
                                    Silakan lengkapi dokumen pasca-kegiatan:{' '}
                                    <strong>
                                        {pendingPostEventRequired
                                            .map((r) => r.title)
                                            .join(', ')}
                                    </strong>
                                    .
                                </span>
                                {canUpdateEvent && (
                                    <Button
                                        size="sm"
                                        className="shrink-0 bg-amber-600 text-white hover:bg-amber-700"
                                        onClick={() =>
                                            openUploadModal(
                                                pendingPostEventRequired[0],
                                            )
                                        }
                                        data-test="quick-upload-notula-btn"
                                    >
                                        <Upload className="mr-1.5 size-3.5" />
                                        Unggah{' '}
                                        {pendingPostEventRequired[0].title}
                                    </Button>
                                )}
                            </AlertDescription>
                        </Alert>
                    )}

                {/* Panel Kelengkapan Dokumen Dinamis Event */}
                <Card data-test="event-requirements-card">
                    <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div>
                            <CardTitle className="flex items-center gap-2 text-base">
                                <FileCheck2 className="size-5 text-mayura-teal" />
                                <span>
                                    Kelengkapan &amp; Dokumen Kegiatan (Dinamis)
                                </span>
                                <Badge
                                    variant="secondary"
                                    className="font-mono"
                                >
                                    {reqUploaded}/{reqTotal} Terunggah
                                </Badge>
                            </CardTitle>
                            <CardDescription>
                                Kelola KAK kegiatan, undangan resmi, notula
                                setelah kegiatan selesai, serta dokumen
                                pendukung lainnya.
                            </CardDescription>
                        </div>
                        {canUpdateEvent && (
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                    reqAddForm.reset();
                                    setAddReqOpen(true);
                                }}
                                data-test="add-requirement-btn"
                            >
                                <FolderPlus className="mr-1.5 size-4" />
                                Tambah Kebutuhan Dokumen
                            </Button>
                        )}
                    </CardHeader>
                    <CardContent>
                        {requirements.length === 0 ? (
                            <div className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">
                                Belum ada kebutuhan dokumen pada kegiatan ini.
                                Klik <strong>Tambah Kebutuhan Dokumen</strong>{' '}
                                untuk menambahkan KAK, Undangan Resmi, atau
                                Notula.
                            </div>
                        ) : (
                            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                                {requirements.map((req) => {
                                    const isPostEventLocked =
                                        req.stage === 'POST_EVENT' &&
                                        event.status !== 'COMPLETED';

                                    return (
                                        <div
                                            key={req.id}
                                            className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 transition ${
                                                req.is_uploaded
                                                    ? 'border-emerald-200/80 bg-emerald-50/25 dark:border-emerald-900/60 dark:bg-emerald-950/15'
                                                    : isPostEventLocked
                                                      ? 'border-dashed bg-muted/20'
                                                      : 'bg-card'
                                            }`}
                                            data-test={`event-requirement-item-${req.id}`}
                                        >
                                            <div className="space-y-2">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <p className="truncate text-sm font-semibold">
                                                            {req.title}
                                                        </p>
                                                        <div className="mt-1 flex flex-wrap gap-1">
                                                            <Badge
                                                                variant="outline"
                                                                className={`text-[10px] ${stageBadgeClass(req.stage)}`}
                                                            >
                                                                {
                                                                    req.stage_label
                                                                }
                                                            </Badge>
                                                            <Badge
                                                                variant="outline"
                                                                className="text-[10px]"
                                                            >
                                                                {req.is_required
                                                                    ? 'Wajib'
                                                                    : 'Opsional'}
                                                            </Badge>
                                                        </div>
                                                    </div>
                                                    {req.is_uploaded ? (
                                                        <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                                    ) : isPostEventLocked ? (
                                                        <Lock className="size-4 shrink-0 text-muted-foreground" />
                                                    ) : (
                                                        <FileText className="size-4 shrink-0 text-amber-500" />
                                                    )}
                                                </div>

                                                {req.is_uploaded ? (
                                                    <div className="rounded-lg border bg-background/80 p-2 text-xs">
                                                        <p className="truncate font-medium text-foreground">
                                                            {
                                                                req.original_filename
                                                            }
                                                        </p>
                                                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                                                            {formatFileSize(
                                                                req.file_size,
                                                            )}
                                                            {req.uploader
                                                                ? ` · ${req.uploader.full_name}`
                                                                : ''}
                                                        </p>
                                                    </div>
                                                ) : (
                                                    <p className="text-xs text-muted-foreground">
                                                        {isPostEventLocked
                                                            ? 'Unggah dibuka otomatis setelah event dinyatakan Selesai.'
                                                            : 'Dokumen belum diunggah.'}
                                                    </p>
                                                )}

                                                {req.notes && (
                                                    <p className="text-[11px] text-muted-foreground italic">
                                                        Catatan: {req.notes}
                                                    </p>
                                                )}
                                            </div>

                                            <div className="flex flex-wrap items-center justify-between gap-1.5 border-t pt-2.5">
                                                <div className="flex flex-wrap gap-1.5">
                                                    {req.is_uploaded &&
                                                        req.download_url && (
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                className="h-7 px-2 text-xs"
                                                                asChild
                                                            >
                                                                <a
                                                                    href={
                                                                        req.download_url
                                                                    }
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    data-test={`download-req-${req.id}`}
                                                                >
                                                                    <Download className="mr-1 size-3" />
                                                                    Unduh
                                                                </a>
                                                            </Button>
                                                        )}

                                                    {canUpdateEvent &&
                                                        !isPostEventLocked && (
                                                            <Button
                                                                size="sm"
                                                                variant={
                                                                    req.is_uploaded
                                                                        ? 'ghost'
                                                                        : 'default'
                                                                }
                                                                className="h-7 px-2 text-xs"
                                                                onClick={() =>
                                                                    openUploadModal(
                                                                        req,
                                                                    )
                                                                }
                                                                data-test={`upload-req-btn-${req.id}`}
                                                            >
                                                                <Upload className="mr-1 size-3" />
                                                                {req.is_uploaded
                                                                    ? 'Ganti'
                                                                    : 'Unggah'}
                                                            </Button>
                                                        )}

                                                    {canUpdateEvent &&
                                                        isPostEventLocked && (
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                className="h-7 px-2 text-xs"
                                                                onClick={() =>
                                                                    setCompleteModalOpen(
                                                                        true,
                                                                    )
                                                                }
                                                            >
                                                                Selesaikan Event
                                                            </Button>
                                                        )}
                                                </div>

                                                {canUpdateEvent && (
                                                    <div className="flex items-center gap-1">
                                                        {req.is_uploaded && (
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                className="h-7 px-1.5 text-xs text-muted-foreground hover:text-destructive"
                                                                onClick={() =>
                                                                    handleRemoveRequirementFile(
                                                                        req,
                                                                    )
                                                                }
                                                                title="Hapus file terunggah"
                                                            >
                                                                Hapus File
                                                            </Button>
                                                        )}
                                                        <Button
                                                            size="icon"
                                                            variant="ghost"
                                                            className="size-7 text-destructive"
                                                            onClick={() =>
                                                                setDeletingReq(
                                                                    req,
                                                                )
                                                            }
                                                            title="Hapus item kebutuhan"
                                                        >
                                                            <Trash2 className="size-3.5" />
                                                        </Button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Grid Ringkasan + Panel Scan Barcode/QR Khusus Event (Tepat di Atas List Undangan) */}
                <div className="grid gap-6 lg:grid-cols-12">
                    {/* Panel Scan Barcode/QR Per Event */}
                    {canVerifyInvitation && (
                        <Card
                            className="overflow-hidden border-2 border-mayura-gold/60 lg:col-span-7"
                            data-test="event-inline-scanner-card"
                        >
                            <div className="h-1.5 w-full bg-gradient-to-r from-mayura-navy via-mayura-teal to-mayura-gold" />
                            <CardHeader className="pb-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <CardTitle className="flex items-center gap-2 text-base">
                                            <ScanBarcode className="size-5 text-mayura-gold" />
                                            <span>
                                                Scan Barcode / QR Check-In Event
                                                Ini
                                            </span>
                                        </CardTitle>
                                        <CardDescription>
                                            Khusus memverifikasi peserta pada{' '}
                                            <strong>{event.event_code}</strong>.
                                            Undangan dari event lain otomatis
                                            ditolak.
                                        </CardDescription>
                                    </div>
                                    <Button
                                        type="button"
                                        size="sm"
                                        className="bg-mayura-gold text-white hover:bg-amber-600"
                                        disabled={event.status !== 'ACTIVE'}
                                        onClick={() => setScannerOpen(true)}
                                        data-test="event-open-camera-scan-btn"
                                    >
                                        <Camera className="mr-1.5 size-4" />
                                        Buka Kamera Scan
                                    </Button>
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                {event.status !== 'ACTIVE' ? (
                                    <Alert>
                                        <Lock className="size-4" />
                                        <AlertTitle className="text-xs font-semibold">
                                            Check-In Tidak Aktif ({event.status}
                                            )
                                        </AlertTitle>
                                        <AlertDescription className="text-xs">
                                            Pemindaian QR/barcode hanya aktif
                                            ketika status event adalah{' '}
                                            <strong>ACTIVE</strong>.
                                        </AlertDescription>
                                    </Alert>
                                ) : (
                                    <form
                                        onSubmit={(e) => {
                                            e.preventDefault();
                                            submitEventScan(scanCode, false);
                                        }}
                                        className="flex flex-col gap-2 sm:flex-row"
                                    >
                                        <div className="relative flex-1">
                                            <QrCode className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
                                            <Input
                                                ref={scanInputRef}
                                                value={scanCode}
                                                onChange={(e) =>
                                                    setScanCode(e.target.value)
                                                }
                                                placeholder="Arahkan scanner barcode USB atau ketik Kode Undangan / Token QR..."
                                                className="pl-9 font-mono"
                                                disabled={scanSubmitting}
                                                data-test="event-scan-input"
                                            />
                                        </div>
                                        <Button
                                            type="submit"
                                            disabled={
                                                scanSubmitting ||
                                                scanCode.trim() === ''
                                            }
                                            data-test="event-scan-submit-btn"
                                        >
                                            {scanSubmitting
                                                ? 'Memverifikasi...'
                                                : 'Verifikasi Hadir'}
                                        </Button>
                                    </form>
                                )}

                                {/* Hasil Scan Real-Time */}
                                {scanResult && (
                                    <div
                                        className={`rounded-xl border p-3 text-xs ${
                                            scanResult.outcome === 'VERIFIED'
                                                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                                                : scanResult.outcome ===
                                                        'ALREADY_CHECKED_IN' ||
                                                    scanResult.outcome ===
                                                        'DATE_WARNING'
                                                  ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
                                                  : 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200'
                                        }`}
                                        data-test="event-scan-result"
                                    >
                                        <div className="flex items-start gap-2.5">
                                            {scanResult.outcome ===
                                            'VERIFIED' ? (
                                                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                                            ) : scanResult.outcome ===
                                                  'ALREADY_CHECKED_IN' ||
                                              scanResult.outcome ===
                                                  'DATE_WARNING' ? (
                                                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                                            ) : (
                                                <XCircle className="mt-0.5 size-4 shrink-0 text-red-600" />
                                            )}
                                            <div className="flex-1 space-y-1.5">
                                                <p className="font-semibold">
                                                    {scanResult.message}
                                                </p>
                                                {scanResult.invitation && (
                                                    <p className="opacity-85">
                                                        Peserta:{' '}
                                                        <strong>
                                                            {
                                                                scanResult
                                                                    .invitation
                                                                    .invitee_name
                                                            }
                                                        </strong>
                                                        {scanResult.invitation
                                                            .invitee_institution
                                                            ? ` (${scanResult.invitation.invitee_institution})`
                                                            : ''}{' '}
                                                        · Kode:{' '}
                                                        <span className="font-mono">
                                                            {
                                                                scanResult
                                                                    .invitation
                                                                    .invite_code
                                                            }
                                                        </span>
                                                    </p>
                                                )}
                                                {scanResult.requires_confirmation &&
                                                    scanResult.submitted_code && (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            className="mt-1 h-7 bg-amber-600 text-xs text-white hover:bg-amber-700"
                                                            onClick={() =>
                                                                submitEventScan(
                                                                    scanResult.submitted_code ??
                                                                        '',
                                                                    true,
                                                                )
                                                            }
                                                            data-test="event-scan-confirm-date-btn"
                                                        >
                                                            Konfirmasi Tetap
                                                            Check-In
                                                        </Button>
                                                    )}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    )}

                    {/* Ringkasan Kehadiran */}
                    <div
                        className={`grid gap-4 sm:grid-cols-2 ${
                            canVerifyInvitation
                                ? 'lg:col-span-5'
                                : 'lg:col-span-12 lg:grid-cols-4'
                        }`}
                    >
                        <Card>
                            <CardHeader className="pb-2">
                                <CardTitle className="text-xs text-muted-foreground uppercase">
                                    Total Undangan
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="text-2xl font-bold">
                                {summary.total}
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="pb-2">
                                <CardTitle className="text-xs text-muted-foreground uppercase">
                                    Hadir ({attendancePercent}%)
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                                {summary.hadir}
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="pb-2">
                                <CardTitle className="text-xs text-muted-foreground uppercase">
                                    Belum Hadir
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                                {summary.belumHadir}
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="pb-2">
                                <CardTitle className="text-xs text-muted-foreground uppercase">
                                    Belum Antre WA
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="text-2xl font-bold">
                                {summary.waPending}
                            </CardContent>
                        </Card>
                    </div>
                </div>

                {/* Filter Daftar Undangan */}
                <Card>
                    <CardContent className="p-4">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilters();
                            }}
                            className="flex flex-col gap-3 sm:flex-row sm:items-center"
                        >
                            <div className="relative flex-1">
                                <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari nama, instansi, WA, atau kode undangan..."
                                    className="pl-9"
                                />
                            </div>
                            <Select
                                value={checkinFilter}
                                onValueChange={(value) => {
                                    setCheckinFilter(value);
                                    applyFilters({ checkin_status: value });
                                }}
                            >
                                <SelectTrigger className="w-full sm:w-44">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        Semua Kehadiran
                                    </SelectItem>
                                    <SelectItem value="HADIR">Hadir</SelectItem>
                                    <SelectItem value="BELUM_HADIR">
                                        Belum Hadir
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                            <Select
                                value={waFilter}
                                onValueChange={(value) => {
                                    setWaFilter(value);
                                    applyFilters({ wa_sent_status: value });
                                }}
                            >
                                <SelectTrigger className="w-full sm:w-44">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        Semua Status WA
                                    </SelectItem>
                                    <SelectItem value="PENDING">
                                        PENDING
                                    </SelectItem>
                                    <SelectItem value="SENT">SENT</SelectItem>
                                    <SelectItem value="FAILED">
                                        FAILED
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                            <Button type="submit" variant="secondary">
                                Cari
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                {/* Tabel Daftar Undangan */}
                <Card>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b bg-muted/50 text-xs text-muted-foreground uppercase">
                                <tr>
                                    <th className="px-4 py-3">
                                        Peserta &amp; Instansi
                                    </th>
                                    <th className="px-4 py-3">No. WhatsApp</th>
                                    <th className="px-4 py-3">
                                        Kode &amp; Token QR
                                    </th>
                                    <th className="px-4 py-3">Status WA</th>
                                    <th className="px-4 py-3">Kehadiran</th>
                                    <th className="px-4 py-3 text-right">
                                        Aksi
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {invitations.data.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={6}
                                            className="px-4 py-8 text-center text-muted-foreground"
                                        >
                                            Belum ada peserta undangan. Tambah
                                            satuan atau impor Excel/CSV.
                                        </td>
                                    </tr>
                                ) : (
                                    invitations.data.map((item) => (
                                        <tr
                                            key={item.id}
                                            className="hover:bg-muted/30"
                                        >
                                            <td className="px-4 py-3">
                                                <div className="font-medium">
                                                    {item.invitee_name}
                                                </div>
                                                <div className="text-xs text-muted-foreground">
                                                    {item.invitee_institution ??
                                                        '—'}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 font-mono text-xs">
                                                {item.invitee_phone_wa}
                                            </td>
                                            <td className="px-4 py-3">
                                                <Badge
                                                    variant="outline"
                                                    className="font-mono font-semibold"
                                                >
                                                    {item.invite_code}
                                                </Badge>
                                                <div className="mt-1 font-mono text-[10px] text-muted-foreground">
                                                    {item.qr_token.slice(0, 14)}
                                                    …
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <Badge
                                                    variant={
                                                        item.wa_sent_status ===
                                                        'SENT'
                                                            ? 'default'
                                                            : 'secondary'
                                                    }
                                                >
                                                    {item.wa_sent_status}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-3 text-xs">
                                                <Badge
                                                    variant={
                                                        item.checkin_status ===
                                                        'HADIR'
                                                            ? 'default'
                                                            : 'outline'
                                                    }
                                                    className={
                                                        item.checkin_status ===
                                                        'HADIR'
                                                            ? 'bg-emerald-600 text-white'
                                                            : ''
                                                    }
                                                >
                                                    {item.checkin_status}
                                                </Badge>
                                                {item.checkin_at && (
                                                    <div className="mt-1 text-muted-foreground">
                                                        {new Date(
                                                            item.checkin_at,
                                                        ).toLocaleString(
                                                            'id-ID',
                                                            {
                                                                dateStyle:
                                                                    'short',
                                                                timeStyle:
                                                                    'short',
                                                            },
                                                        )}
                                                        {item.verifier
                                                            ? ` · ${item.verifier.full_name}`
                                                            : ''}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="flex justify-end gap-1">
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() =>
                                                            setQrInvitation(
                                                                item,
                                                            )
                                                        }
                                                        title="Lihat / Unduh QR Code"
                                                    >
                                                        <QrCode className="mr-1 size-3.5" />
                                                        QR
                                                    </Button>
                                                    {canSendWa && (
                                                        <Button
                                                            variant="secondary"
                                                            size="sm"
                                                            onClick={() =>
                                                                handleQueueSingleWa(
                                                                    item,
                                                                )
                                                            }
                                                            title="Antrekan Kirim WA"
                                                        >
                                                            <Send className="mr-1 size-3.5" />
                                                            Antrekan WA
                                                        </Button>
                                                    )}
                                                    {canDeleteInvitation &&
                                                        item.checkin_status ===
                                                            'BELUM_HADIR' && (
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                onClick={() =>
                                                                    setDeletingItem(
                                                                        item,
                                                                    )
                                                                }
                                                                title="Hapus Peserta"
                                                            >
                                                                <Trash2 className="size-4 text-destructive" />
                                                            </Button>
                                                        )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                    <PaginationBar data={invitations} />
                </Card>
            </div>

            {/* Kamera QR / Barcode Scanner Modal khusus Event */}
            <QrScannerModal
                open={scannerOpen}
                onOpenChange={setScannerOpen}
                onDetected={handleQrCameraDetected}
            />

            {/* Modal Tambah Kebutuhan Dokumen Dinamis */}
            <Dialog open={addReqOpen} onOpenChange={setAddReqOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Tambah Kebutuhan Dokumen</DialogTitle>
                        <DialogDescription>
                            Tambahkan kebutuhan dokumen baru pada kegiatan ini
                            (mis. KAK, Undangan Resmi, Notula, Materi, atau
                            Laporan).
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        onSubmit={handleAddRequirementSubmit}
                        className="space-y-4"
                    >
                        <div className="grid gap-2">
                            <Label htmlFor="req-title">Nama Dokumen *</Label>
                            <Input
                                id="req-title"
                                value={reqAddForm.data.title}
                                onChange={(e) =>
                                    reqAddForm.setData('title', e.target.value)
                                }
                                placeholder="Contoh: Notula Kegiatan / KAK / Surat Tugas"
                                required
                            />
                            <InputError message={reqAddForm.errors.title} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="req-stage">Tahap Dokumen *</Label>
                            <Select
                                value={reqAddForm.data.stage}
                                onValueChange={(value) =>
                                    reqAddForm.setData(
                                        'stage',
                                        value as EventRequirementStage,
                                    )
                                }
                            >
                                <SelectTrigger id="req-stage">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {requirementStages.map((st) => (
                                        <SelectItem
                                            key={st.value}
                                            value={st.value}
                                        >
                                            {st.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={reqAddForm.errors.stage} />
                        </div>
                        <label className="flex items-center gap-2 text-sm">
                            <Checkbox
                                checked={reqAddForm.data.is_required}
                                onCheckedChange={(checked) =>
                                    reqAddForm.setData(
                                        'is_required',
                                        checked === true,
                                    )
                                }
                            />
                            <span>Tandai sebagai dokumen wajib</span>
                        </label>
                        {(reqAddForm.data.stage !== 'POST_EVENT' ||
                            event.status === 'COMPLETED') && (
                            <div className="grid gap-2">
                                <Label htmlFor="req-file">
                                    Unggah File Sekarang (Opsional)
                                </Label>
                                <Input
                                    id="req-file"
                                    type="file"
                                    accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.webp"
                                    onChange={(e) =>
                                        reqAddForm.setData(
                                            'file',
                                            e.target.files?.[0] ?? null,
                                        )
                                    }
                                />
                                <InputError message={reqAddForm.errors.file} />
                            </div>
                        )}
                        <div className="grid gap-2">
                            <Label htmlFor="req-notes">
                                Catatan (Opsional)
                            </Label>
                            <Input
                                id="req-notes"
                                value={reqAddForm.data.notes}
                                onChange={(e) =>
                                    reqAddForm.setData('notes', e.target.value)
                                }
                                placeholder="Catatan singkat mengenai dokumen ini"
                            />
                            <InputError message={reqAddForm.errors.notes} />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setAddReqOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={reqAddForm.processing}
                                data-test="save-requirement-btn"
                            >
                                {reqAddForm.processing
                                    ? 'Menyimpan...'
                                    : 'Simpan Kebutuhan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal Unggah / Ganti File Dokumen */}
            <Dialog
                open={uploadingReq !== null}
                onOpenChange={(open) => {
                    if (!open) setUploadingReq(null);
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            Unggah Dokumen — {uploadingReq?.title}
                        </DialogTitle>
                        <DialogDescription>
                            Format yang didukung: PDF, Word, Excel, PowerPoint,
                            atau gambar (maksimal 10 MB).
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        onSubmit={handleUploadRequirementSubmit}
                        className="space-y-4"
                    >
                        <div className="grid gap-2">
                            <Label htmlFor="upload-req-file">
                                Pilih File Dokumen *
                            </Label>
                            <Input
                                id="upload-req-file"
                                type="file"
                                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.webp"
                                onChange={(e) =>
                                    reqUploadForm.setData(
                                        'file',
                                        e.target.files?.[0] ?? null,
                                    )
                                }
                                required
                                data-test="upload-req-file-input"
                            />
                            <InputError message={reqUploadForm.errors.file} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="upload-req-notes">
                                Catatan (Opsional)
                            </Label>
                            <Input
                                id="upload-req-notes"
                                value={reqUploadForm.data.notes}
                                onChange={(e) =>
                                    reqUploadForm.setData(
                                        'notes',
                                        e.target.value,
                                    )
                                }
                                placeholder="Contoh: Versi final bertanda tangan Kepala BPS"
                            />
                            <InputError message={reqUploadForm.errors.notes} />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setUploadingReq(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={reqUploadForm.processing}
                                data-test="submit-upload-req-btn"
                            >
                                <Upload className="mr-1.5 size-4" />
                                {reqUploadForm.processing
                                    ? 'Mengunggah...'
                                    : 'Unggah Dokumen'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal Tandai Event Selesai + Unggah Notula Kegiatan */}
            <Dialog
                open={completeModalOpen}
                onOpenChange={setCompleteModalOpen}
            >
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <CheckCircle2 className="size-5 text-emerald-600" />
                            <span>Selesaikan Event Kegiatan</span>
                        </DialogTitle>
                        <DialogDescription>
                            Status kegiatan akan berubah menjadi{' '}
                            <strong>Selesai (COMPLETED)</strong> dan check-in QR
                            akan ditutup. Anda dapat langsung mengunggah dokumen
                            pasca-kegiatan (seperti Notula Kegiatan) di bawah
                            ini atau melengkapinya nanti.
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        onSubmit={handleCompleteEventSubmit}
                        className="space-y-4"
                    >
                        {postEventRequirements.length > 0 ? (
                            <div className="space-y-3 rounded-lg border bg-muted/25 p-3.5">
                                <p className="text-xs font-semibold text-foreground">
                                    Dokumen Pasca Event (Notula / Laporan):
                                </p>
                                {postEventRequirements.map((req) => (
                                    <div key={req.id} className="grid gap-1.5">
                                        <Label
                                            htmlFor={`complete-file-${req.id}`}
                                            className="text-xs"
                                        >
                                            {req.title}{' '}
                                            {req.is_required ? '(Wajib)' : ''}
                                        </Label>
                                        <Input
                                            id={`complete-file-${req.id}`}
                                            type="file"
                                            accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.webp"
                                            className="h-8 text-xs"
                                            onChange={(e) =>
                                                setCompleteFiles((prev) => ({
                                                    ...prev,
                                                    [req.id]:
                                                        e.target.files?.[0] ??
                                                        null,
                                                }))
                                            }
                                            data-test={`complete-file-input-${req.id}`}
                                        />
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-xs text-muted-foreground">
                                Tidak ada dokumen pasca-kegiatan terdaftar. Anda
                                tetap dapat menambahkan kebutuhan Notula kapan
                                saja setelah event selesai.
                            </p>
                        )}
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setCompleteModalOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                className="bg-emerald-600 text-white hover:bg-emerald-700"
                                disabled={completing}
                                data-test="confirm-complete-event-btn"
                            >
                                <CheckCircle2 className="mr-1.5 size-4" />
                                {completing
                                    ? 'Menyimpan...'
                                    : 'Tandai Event Selesai'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal Tambah Peserta Satuan */}
            <Dialog open={addOpen} onOpenChange={setAddOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Tambah Peserta Undangan</DialogTitle>
                        <DialogDescription>
                            Kode undangan pendek dan token QR unik 40 karakter
                            dibuat otomatis.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleAddSubmit} className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="inv-name">Nama Peserta *</Label>
                            <Input
                                id="inv-name"
                                value={addForm.data.invitee_name}
                                onChange={(e) =>
                                    addForm.setData(
                                        'invitee_name',
                                        e.target.value,
                                    )
                                }
                                required
                            />
                            <InputError message={addForm.errors.invitee_name} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="inv-inst">Instansi / Jabatan</Label>
                            <Input
                                id="inv-inst"
                                value={addForm.data.invitee_institution}
                                onChange={(e) =>
                                    addForm.setData(
                                        'invitee_institution',
                                        e.target.value,
                                    )
                                }
                            />
                            <InputError
                                message={addForm.errors.invitee_institution}
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="inv-wa">Nomor WhatsApp *</Label>
                            <Input
                                id="inv-wa"
                                value={addForm.data.invitee_phone_wa}
                                onChange={(e) =>
                                    addForm.setData(
                                        'invitee_phone_wa',
                                        e.target.value,
                                    )
                                }
                                placeholder="081234567890"
                                required
                            />
                            <InputError
                                message={addForm.errors.invitee_phone_wa}
                            />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setAddOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button type="submit" disabled={addForm.processing}>
                                {addForm.processing
                                    ? 'Menyimpan...'
                                    : 'Simpan Peserta'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal Impor Excel/CSV Peserta */}
            <Dialog open={importOpen} onOpenChange={setImportOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Impor Peserta Undangan</DialogTitle>
                        <DialogDescription>
                            Unggah file Excel (`.xlsx`/`.xls`) atau `.csv`
                            dengan kolom `invitee_name`, `invitee_institution`,
                            dan `invitee_phone_wa`.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleImportSubmit} className="space-y-4">
                        <div className="rounded-lg border bg-muted/40 p-3 text-xs">
                            <p className="mb-2 text-muted-foreground">
                                Unduh template resmi agar format header sesuai:
                            </p>
                            <Button variant="outline" size="sm" asChild>
                                <a href={importTemplate.url()}>
                                    <Download className="mr-1.5 size-3.5" />
                                    Unduh Template (.xlsx)
                                </a>
                            </Button>
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="imp-file">File Excel / CSV *</Label>
                            <Input
                                id="imp-file"
                                type="file"
                                accept=".xlsx,.xls,.csv"
                                onChange={(e) =>
                                    importForm.setData(
                                        'file',
                                        e.target.files?.[0] ?? null,
                                    )
                                }
                                required
                            />
                            <InputError message={importForm.errors.file} />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setImportOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={importForm.processing}
                            >
                                <Upload className="mr-1.5 size-4" />
                                {importForm.processing
                                    ? 'Mengimpor...'
                                    : 'Impor Sekarang'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal Preview & Unduh QR Code */}
            <Dialog
                open={qrInvitation !== null}
                onOpenChange={(open) => {
                    if (!open) setQrInvitation(null);
                }}
            >
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>QR Code Undangan</DialogTitle>
                        <DialogDescription>
                            {qrInvitation?.invitee_name} (
                            {qrInvitation?.invite_code})
                        </DialogDescription>
                    </DialogHeader>
                    {qrInvitation && (
                        <div className="flex flex-col items-center gap-4">
                            <div className="rounded-lg border bg-white p-3">
                                <img
                                    src={invitationQr.url(qrInvitation.id, {
                                        query: { format: 'svg' },
                                    })}
                                    alt={`QR ${qrInvitation.invite_code}`}
                                    className="size-48"
                                />
                            </div>
                            <div className="w-full rounded bg-muted px-3 py-2 text-center font-mono text-xs break-all">
                                {qrInvitation.qr_token}
                            </div>
                            <div className="flex w-full gap-2">
                                <Button
                                    variant="outline"
                                    className="flex-1"
                                    asChild
                                >
                                    <a
                                        href={invitationQr.url(
                                            qrInvitation.id,
                                            {
                                                query: {
                                                    format: 'png',
                                                    download: 1,
                                                },
                                            },
                                        )}
                                    >
                                        <Download className="mr-1.5 size-4" />
                                        Unduh PNG
                                    </a>
                                </Button>
                                <Button
                                    variant="outline"
                                    className="flex-1"
                                    asChild
                                >
                                    <a
                                        href={invitationQr.url(
                                            qrInvitation.id,
                                            {
                                                query: {
                                                    format: 'svg',
                                                    download: 1,
                                                },
                                            },
                                        )}
                                    >
                                        <Download className="mr-1.5 size-4" />
                                        Unduh SVG
                                    </a>
                                </Button>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Konfirmasi Hapus Peserta */}
            <ConfirmDeleteDialog
                open={deletingItem !== null}
                onOpenChange={(open) => {
                    if (!open) setDeletingItem(null);
                }}
                title="Hapus Peserta Undangan"
                description={`Yakin ingin menghapus ${deletingItem?.invitee_name ?? ''} dari daftar undangan?`}
                deleteUrl={
                    deletingItem ? destroyInvitation.url(deletingItem.id) : null
                }
            />

            {/* Konfirmasi Hapus Kebutuhan Dokumen */}
            <ConfirmDeleteDialog
                open={deletingReq !== null}
                onOpenChange={(open) => {
                    if (!open) setDeletingReq(null);
                }}
                title="Hapus Kebutuhan Dokumen"
                description={`Yakin ingin menghapus kebutuhan "${deletingReq?.title ?? ''}" beserta file yang terunggah (jika ada)?`}
                deleteUrl={
                    deletingReq
                        ? destroyRequirement.url({
                              event: event.id,
                              requirement: deletingReq.id,
                          })
                        : null
                }
            />
        </>
    );
}

EventShow.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Agenda & Undangan', href: eventsIndex() },
        { title: 'Detail & Scan Peserta', href: show(1) },
    ],
};
