import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Building2,
    CalendarDays,
    Camera,
    CheckCircle2,
    Copy,
    Download,
    ExternalLink,
    FileCheck2,
    FileDown,
    FileSpreadsheet,
    FileText,
    FolderPlus,
    Image as ImageIcon,
    Link2,
    Lock,
    Mail,
    MapPin,
    Pencil,
    PenTool,
    Plus,
    QrCode,
    ScanBarcode,
    Search,
    Send,
    SlidersHorizontal,
    Smartphone,
    Trash2,
    Unlock,
    Upload,
    UserCheck,
    X,
    XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import InputError from '@/components/input-error';
import { ListMakerSignatureModal } from '@/components/ListMakerSignatureModal';
import { PaginationBar } from '@/components/pagination-bar';
import { QrScannerModal } from '@/components/QrScannerModal';
import {
    SignaturePadModal,
    type SignatureTargetInvitation,
} from '@/components/SignaturePadModal';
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
    update as updateEvent,
    verify as verifyEventInvitation,
} from '@/routes/events';
import { toggle as toggleInstitutionLock } from '@/routes/events/institution-lock';
import {
    destroy as destroyInstitutionQuota,
    store as storeInstitutionQuota,
} from '@/routes/events/institution-quotas';
import {
    importMethod as importInvitations,
    queueWaAll,
    store as storeInvitation,
} from '@/routes/events/invitations';
import { update as updatePdfColumns } from '@/routes/events/pdf-columns';
import {
    deleteFile as deleteRequirementFile,
    destroy as destroyRequirement,
    store as storeRequirement,
    upload as uploadRequirement,
} from '@/routes/events/requirements';
import { destroy as destroyRequirementFileItem } from '@/routes/events/requirements/files';
import {
    destroy as destroyInvitation,
    importTemplate,
    qr as invitationQr,
    queueWa,
} from '@/routes/invitations';
import type {
    EventInvitationMode,
    EventItem,
    EventOperatorOption,
    EventRequirementFileItem,
    EventRequirementItem,
    EventRequirementStage,
    EventStatus,
    InvitationItem,
    PaginatedData,
    SelectOption,
    UnitSummary,
    VerificationResult,
} from '@/types';

type PdfColumnOption = {
    key: string;
    label: string;
};

type Props = {
    event: EventItem;
    invitations: PaginatedData<InvitationItem>;
    summary: {
        total: number;
        hadir: number;
        belumHadir: number;
        signed?: number;
        waPending: number;
        maxParticipants?: number | null;
        isQuotaFull?: boolean;
    };
    pdfColumnOptions?: PdfColumnOption[];
    operators?: EventOperatorOption[];
    statuses?: SelectOption[];
    units?: UnitSummary[];
    requirementStages?: SelectOption[];
    verificationResult?: VerificationResult | null;
    filters: {
        search: string;
        checkin_status: string;
        wa_sent_status: string;
    };
};

const DEFAULT_STATUS_OPTIONS: SelectOption[] = [
    { value: 'DRAFT', label: 'Draft' },
    { value: 'ACTIVE', label: 'Aktif' },
    { value: 'COMPLETED', label: 'Selesai' },
    { value: 'CANCELLED', label: 'Dibatalkan' },
];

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
    pdfColumnOptions = [],
    operators = [],
    statuses = DEFAULT_STATUS_OPTIONS,
    units = [],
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
    const [signingInvitation, setSigningInvitation] =
        useState<SignatureTargetInvitation | null>(null);
    const [listMakerSigOpen, setListMakerSigOpen] = useState(false);
    const [pdfColsOpen, setPdfColsOpen] = useState(false);
    const [selectedPdfCols, setSelectedPdfCols] = useState<string[]>(
        event.attendance_pdf_columns ?? [
            'gender',
            'institution',
            'position',
            'phone_wa',
            'checkin_at',
            'signature',
        ],
    );
    const resolveInitialListMakerId = () => {
        if (event.list_maker_id) return String(event.list_maker_id);
        if (
            auth.user?.id &&
            operators.some((op) => op.id === auth.user?.id)
        ) {
            return String(auth.user.id);
        }
        return 'none';
    };
    const [selectedListMakerId, setSelectedListMakerId] = useState<string>(
        resolveInitialListMakerId,
    );
    const [attendancePdfPlace, setAttendancePdfPlace] = useState<string>(
        event.attendance_pdf_place ?? '',
    );
    const [attendancePdfDate, setAttendancePdfDate] = useState<string>(
        event.attendance_pdf_date ?? event.event_date ?? '',
    );
    const [savingPdfCols, setSavingPdfCols] = useState(false);
    const [copiedConfirmLink, setCopiedConfirmLink] = useState(false);
    const [copiedSelfCheckinLink, setCopiedSelfCheckinLink] = useState(false);
    const [selfCheckinQrOpen, setSelfCheckinQrOpen] = useState(false);

    // Edit Event modal state
    const [editEventOpen, setEditEventOpen] = useState(false);
    const editEventForm = useForm({
        title: event.title,
        description: event.description ?? '',
        event_date: event.event_date,
        start_time: event.start_time,
        end_time: event.end_time ?? '',
        location: event.location,
        unit_id: event.unit_id ? String(event.unit_id) : 'none',
        list_maker_id: event.list_maker_id
            ? String(event.list_maker_id)
            : 'none',
        attendance_pdf_place: event.attendance_pdf_place ?? '',
        attendance_pdf_date: event.attendance_pdf_date ?? '',
        max_participants:
            event.max_participants !== null &&
            event.max_participants !== undefined
                ? String(event.max_participants)
                : '',
        invitation_mode: (event.invitation_mode ??
            'DIRECT') as EventInvitationMode,
        lock_institutions: event.lock_institutions ?? true,
        requires_signature: event.requires_signature ?? true,
        status: event.status as EventStatus,
    });

    const openEditEventModal = () => {
        editEventForm.setData({
            title: event.title,
            description: event.description ?? '',
            event_date: event.event_date,
            start_time: event.start_time,
            end_time: event.end_time ?? '',
            location: event.location,
            unit_id: event.unit_id ? String(event.unit_id) : 'none',
            list_maker_id: event.list_maker_id
                ? String(event.list_maker_id)
                : 'none',
            attendance_pdf_place: event.attendance_pdf_place ?? '',
            attendance_pdf_date: event.attendance_pdf_date ?? '',
            max_participants:
                event.max_participants !== null &&
                event.max_participants !== undefined
                    ? String(event.max_participants)
                    : '',
            invitation_mode: (event.invitation_mode ??
                'DIRECT') as EventInvitationMode,
            lock_institutions: event.lock_institutions ?? true,
            requires_signature: event.requires_signature ?? true,
            status: event.status as EventStatus,
        });
        editEventForm.clearErrors();
        setEditEventOpen(true);
    };

    const handleEditEventSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        editEventForm.transform((data) => ({
            ...data,
            unit_id: data.unit_id !== 'none' ? Number(data.unit_id) : null,
            list_maker_id:
                data.list_maker_id !== 'none'
                    ? Number(data.list_maker_id)
                    : null,
            end_time: data.end_time.trim() !== '' ? data.end_time.trim() : null,
            attendance_pdf_place: data.attendance_pdf_place.trim() || null,
            attendance_pdf_date: data.attendance_pdf_date || null,
            max_participants:
                data.max_participants.trim() !== ''
                    ? Number(data.max_participants.trim())
                    : null,
        }));
        editEventForm.put(updateEvent.url(event.id), {
            preserveScroll: true,
            onSuccess: () => {
                setEditEventOpen(false);
            },
        });
    };

    // Confirm WA queue dialog state
    const [waConfirmTarget, setWaConfirmTarget] = useState<
        | { mode: 'all' }
        | { mode: 'single'; invitation: InvitationItem }
        | null
    >(null);
    const [queueingWa, setQueueingWa] = useState(false);

    // Confirm Force Check-In dialog state
    const [forceCheckinTarget, setForceCheckinTarget] =
        useState<InvitationItem | null>(null);
    const [forcingCheckin, setForcingCheckin] = useState(false);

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
    const [completeMultiFiles, setCompleteMultiFiles] = useState<
        Record<number, File[]>
    >({});
    const [completeLinks, setCompleteLinks] = useState<Record<number, string>>(
        {},
    );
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
            if (
                verificationResult?.outcome === 'VERIFIED' &&
                verificationResult.invitation &&
                event.requires_signature !== false &&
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

    const addForm = useForm({
        invitee_name: '',
        invitee_gender: '' as '' | 'L' | 'P',
        event_institution_quota_id: '',
        invitee_institution: '',
        invitee_position: '',
        invitee_phone_wa: '',
        invitee_email: '',
    });

    const quotaForm = useForm({
        institution_name: '',
        quota: '2',
    });

    const isQuotaFull = Boolean(summary.isQuotaFull);
    const institutionQuotas = event.institution_quotas ?? [];

    const importForm = useForm({
        file: null as File | null,
    });

    const reqAddForm = useForm({
        title: '',
        category: 'CUSTOM',
        stage: 'PRE_EVENT' as EventRequirementStage,
        is_required: true,
        notes: '',
        external_url: '',
        file: null as File | null,
        files: [] as File[],
    });

    const reqUploadForm = useForm({
        file: null as File | null,
        files: [] as File[],
        external_url: '',
        notes: '',
    });

    const isAddReqDocumentation =
        reqAddForm.data.category === 'DOKUMENTASI' ||
        reqAddForm.data.title.toLowerCase().includes('dokumentasi') ||
        reqAddForm.data.title.toLowerCase().includes('foto');

    const isAddReqMaterial =
        reqAddForm.data.category === 'MATERI' ||
        reqAddForm.data.title.toLowerCase().includes('materi') ||
        reqAddForm.data.title.toLowerCase().includes('paparan');

    const isAddReqFlexible = isAddReqDocumentation || isAddReqMaterial;

    const requirements = event.requirements ?? [];
    const officialInvitationReq = requirements.find(
        (req) =>
            (req.category.toUpperCase() === 'UNDANGAN_RESMI' ||
                req.title.toLowerCase().includes('undangan resmi')) &&
            Boolean(req.download_url),
    );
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
        addForm.transform((data) => ({
            ...data,
            event_institution_quota_id: data.event_institution_quota_id
                ? Number(data.event_institution_quota_id)
                : null,
        }));
        addForm.post(storeInvitation.url(event.id), {
            preserveScroll: true,
            onSuccess: () => {
                addForm.reset();
                setAddOpen(false);
            },
        });
    };

    const handleAddQuotaSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        quotaForm.transform((data) => ({
            institution_name: data.institution_name.trim(),
            quota: Math.max(1, Number(data.quota) || 1),
        }));
        quotaForm.post(storeInstitutionQuota.url(event.id), {
            preserveScroll: true,
            onSuccess: () => quotaForm.reset(),
        });
    };

    const handleDeleteQuota = (quotaId: number) => {
        router.delete(
            destroyInstitutionQuota.url({ event: event.id, quota: quotaId }),
            { preserveScroll: true },
        );
    };

    const handleToggleInstitutionLock = () => {
        router.patch(
            toggleInstitutionLock.url(event.id),
            { lock_institutions: !event.lock_institutions },
            { preserveScroll: true },
        );
    };

    const handleSavePdfColumns = (openPdfAfter = false) => {
        setSavingPdfCols(true);
        router.patch(
            updatePdfColumns.url(event.id),
            {
                columns: selectedPdfCols,
                list_maker_id:
                    selectedListMakerId !== 'none'
                        ? Number(selectedListMakerId)
                        : null,
                attendance_pdf_place: attendancePdfPlace.trim() || null,
                attendance_pdf_date: attendancePdfDate || null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setPdfColsOpen(false);
                    if (openPdfAfter) {
                        window.open(
                            attendancePdf.url(event.id),
                            '_blank',
                            'noopener,noreferrer',
                        );
                    }
                },
                onFinish: () => setSavingPdfCols(false),
            },
        );
    };

    const handleCopyConfirmationLink = () => {
        if (!event.confirmation_url) return;
        navigator.clipboard?.writeText(event.confirmation_url);
        setCopiedConfirmLink(true);
        window.setTimeout(() => setCopiedConfirmLink(false), 2000);
    };

    const handleCopySelfCheckinLink = () => {
        if (!event.self_checkin_url) return;
        navigator.clipboard?.writeText(event.self_checkin_url);
        setCopiedSelfCheckinLink(true);
        window.setTimeout(() => setCopiedSelfCheckinLink(false), 2000);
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
            files: [],
            external_url: req.external_url ?? '',
            notes: req.notes ?? '',
        });
        reqUploadForm.clearErrors();
    };

    const handleUploadRequirementSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!uploadingReq) return;

        reqUploadForm.transform((data) => {
            if (uploadingReq.is_documentation || uploadingReq.is_material) {
                return {
                    files: data.files,
                    external_url: data.external_url.trim(),
                    notes: data.notes,
                };
            }

            return {
                file: data.file,
                notes: data.notes,
            };
        });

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

    const handleRemoveRequirementFileItem = (
        req: EventRequirementItem,
        fileItem: EventRequirementFileItem,
    ) => {
        router.delete(
            destroyRequirementFileItem.url({
                event: event.id,
                requirement: req.id,
                requirementFile: fileItem.id,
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
        Object.entries(completeMultiFiles).forEach(([reqId, fileList]) => {
            fileList.forEach((file) => {
                fd.append(`multi_files[${reqId}][]`, file);
            });
        });
        Object.entries(completeLinks).forEach(([reqId, link]) => {
            const trimmed = link.trim();
            if (trimmed !== '') {
                fd.append(`links[${reqId}]`, trimmed);
            }
        });

        router.post(completeEvent.url(event.id), fd, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setCompleteFiles({});
                setCompleteMultiFiles({});
                setCompleteLinks({});
                setCompleteModalOpen(false);
            },
            onFinish: () => setCompleting(false),
        });
    };

    const handleQueueSingleWa = (invitation: InvitationItem) => {
        setWaConfirmTarget({ mode: 'single', invitation });
    };

    const handleQueueAllWa = () => {
        setWaConfirmTarget({ mode: 'all' });
    };

    const handleConfirmQueueWa = () => {
        if (!waConfirmTarget) return;

        const targetUrl =
            waConfirmTarget.mode === 'all'
                ? queueWaAll.url(event.id)
                : queueWa.url(waConfirmTarget.invitation.id);

        setQueueingWa(true);
        router.post(
            targetUrl,
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    setWaConfirmTarget(null);
                },
                onFinish: () => {
                    setQueueingWa(false);
                },
            },
        );
    };

    const handleConfirmForceCheckin = () => {
        if (!forceCheckinTarget) return;

        setForcingCheckin(true);
        router.post(
            verifyEventInvitation.url(event.id),
            {
                code: forceCheckinTarget.invite_code,
                confirm_different_date: true,
                force_checkin: true,
            },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    setForceCheckinTarget(null);
                },
                onFinish: () => {
                    setForcingCheckin(false);
                },
            },
        );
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
                            {event.invitation_mode_label && (
                                <Badge variant="outline">
                                    {event.invitation_mode_label}
                                </Badge>
                            )}
                            <Badge
                                variant="outline"
                                className={
                                    event.requires_signature !== false
                                        ? 'border-mayura-teal/50 text-mayura-teal'
                                        : 'text-muted-foreground'
                                }
                            >
                                <PenTool className="mr-1 size-3" />
                                {event.requires_signature !== false
                                    ? 'Wajib TTD'
                                    : 'Tanpa TTD'}
                            </Badge>
                            {summary.maxParticipants !== null &&
                                summary.maxParticipants !== undefined && (
                                    <Badge
                                        variant={
                                            isQuotaFull
                                                ? 'destructive'
                                                : 'outline'
                                        }
                                        className="font-mono"
                                        data-test="event-quota-badge"
                                    >
                                        Kuota: {summary.total}/
                                        {summary.maxParticipants}
                                        {isQuotaFull ? ' (Penuh)' : ''}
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
                        {canUpdateEvent && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={openEditEventModal}
                                data-test="edit-event-btn"
                            >
                                <Pencil className="mr-1.5 size-4 text-mayura-navy dark:text-teal-300" />
                                Edit Kegiatan
                            </Button>
                        )}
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
                                    disabled={isQuotaFull}
                                    title={
                                        isQuotaFull
                                            ? 'Kuota peserta undangan sudah penuh'
                                            : undefined
                                    }
                                    data-test="add-participant-btn"
                                >
                                    <Plus className="mr-1.5 size-4" />
                                    {isQuotaFull
                                        ? 'Kuota Penuh'
                                        : 'Tambah Peserta'}
                                </Button>
                                <Button
                                    variant="outline"
                                    onClick={() => setImportOpen(true)}
                                    disabled={isQuotaFull}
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
                        {canUpdateEvent && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    setSelectedPdfCols(
                                        event.attendance_pdf_columns ?? [
                                            'gender',
                                            'institution',
                                            'position',
                                            'phone_wa',
                                            'checkin_at',
                                            'signature',
                                        ],
                                    );
                                    setSelectedListMakerId(
                                        resolveInitialListMakerId(),
                                    );
                                    setAttendancePdfPlace(
                                        event.attendance_pdf_place ?? '',
                                    );
                                    setAttendancePdfDate(
                                        event.attendance_pdf_date ??
                                            event.event_date ??
                                            '',
                                    );
                                    setPdfColsOpen(true);
                                }}
                                data-test="configure-pdf-columns-btn"
                            >
                                <SlidersHorizontal className="mr-1.5 size-4 text-mayura-teal" />
                                Kolom PDF
                            </Button>
                        )}
                        {canUpdateEvent && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setListMakerSigOpen(true)}
                                data-test="open-list-maker-signature-btn"
                            >
                                <PenTool className="mr-1.5 size-4 text-mayura-teal" />
                                <span>TTD Pembuat Daftar</span>
                                {event.has_list_maker_signature && (
                                    <CheckCircle2 className="ml-1.5 size-3.5 text-emerald-600 dark:text-emerald-400" />
                                )}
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

                {/* Ringkasan KPI Kehadiran */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs text-muted-foreground uppercase">
                                Total Undangan
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-2xl font-bold">
                            {summary.total}
                            {summary.maxParticipants ? (
                                <span className="ml-1 text-sm font-normal text-muted-foreground">
                                    / {summary.maxParticipants}
                                </span>
                            ) : null}
                        </CardContent>
                    </Card>
                    <Card className="border-emerald-200/80 dark:border-emerald-900/60">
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
                                {event.requires_signature !== false
                                    ? 'Sudah TTD / Belum Antre WA'
                                    : 'Belum Antre WA'}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-2xl font-bold">
                            {event.requires_signature !== false ? (
                                <span className="flex items-baseline gap-2">
                                    <span className="text-mayura-teal">
                                        {summary.signed ?? 0}
                                    </span>
                                    <span className="text-sm font-normal text-muted-foreground">
                                        TTD · {summary.waPending} WA pending
                                    </span>
                                </span>
                            ) : (
                                summary.waPending
                            )}
                        </CardContent>
                    </Card>
                </div>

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
                                                {scanResult.invitation &&
                                                    event.requires_signature !==
                                                        false &&
                                                    (scanResult.outcome ===
                                                        'VERIFIED' ||
                                                        scanResult.outcome ===
                                                            'ALREADY_CHECKED_IN') &&
                                                    !scanResult.invitation
                                                        .has_signature && (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            className="mt-1 h-7 bg-mayura-teal text-xs text-white hover:bg-teal-600"
                                                            onClick={() => {
                                                                const inv =
                                                                    scanResult.invitation;
                                                                if (!inv)
                                                                    return;
                                                                setSigningInvitation(
                                                                    {
                                                                        id: inv.id,
                                                                        invitee_name:
                                                                            inv.invitee_name,
                                                                        invitee_institution:
                                                                            inv.invitee_institution,
                                                                        invitee_position:
                                                                            inv.invitee_position,
                                                                        invite_code:
                                                                            inv.invite_code,
                                                                    },
                                                                );
                                                            }}
                                                            data-test="event-scan-sign-btn"
                                                        >
                                                            <PenTool className="mr-1 size-3" />
                                                            Bubuhkan Tanda
                                                            Tangan (TTD)
                                                        </Button>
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

                    {/* Panel Presensi Mandiri Pengunjung (Self Check-In) */}
                    <Card
                        className={`overflow-hidden border-2 border-mayura-teal/50 ${
                            canVerifyInvitation
                                ? 'lg:col-span-5'
                                : 'lg:col-span-12'
                        }`}
                        data-test="event-self-checkin-card"
                    >
                        <div className="h-1.5 w-full bg-gradient-to-r from-mayura-teal to-mayura-navy" />
                        <CardHeader className="pb-3">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                    <CardTitle className="flex items-center gap-2 text-base">
                                        <Smartphone className="size-5 text-mayura-teal" />
                                        <span>
                                            Presensi Mandiri Pengunjung
                                        </span>
                                    </CardTitle>
                                    <CardDescription className="mt-1">
                                        Bagikan link atau tampilkan QR agar
                                        peserta dapat check-in sendiri di gadget
                                        masing-masing dengan kode reservasi saat
                                        antrean ramai.
                                    </CardDescription>
                                </div>
                                <Badge
                                    variant={
                                        event.status === 'ACTIVE'
                                            ? 'default'
                                            : 'secondary'
                                    }
                                    className={
                                        event.status === 'ACTIVE'
                                            ? 'bg-emerald-600 text-white'
                                            : ''
                                    }
                                >
                                    {event.status === 'ACTIVE'
                                        ? 'Aktif'
                                        : 'Nonaktif'}
                                </Badge>
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {event.self_checkin_url && (
                                <div className="rounded-lg border bg-muted/40 px-3 py-2 font-mono text-xs break-all text-foreground">
                                    {event.self_checkin_url}
                                </div>
                            )}

                            <div className="flex flex-wrap gap-2">
                                {event.self_checkin_url && (
                                    <>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="default"
                                            className="bg-mayura-teal text-white hover:bg-teal-600"
                                            onClick={handleCopySelfCheckinLink}
                                            data-test="copy-self-checkin-link-btn"
                                        >
                                            <Copy className="mr-1.5 size-3.5" />
                                            {copiedSelfCheckinLink
                                                ? 'Link Disalin!'
                                                : 'Salin Link Presensi'}
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            asChild
                                        >
                                            <a
                                                href={event.self_checkin_url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                data-test="open-self-checkin-link-btn"
                                            >
                                                <ExternalLink className="mr-1.5 size-3.5" />
                                                Buka Halaman
                                            </a>
                                        </Button>
                                    </>
                                )}
                                {event.self_checkin_qr_url && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            setSelfCheckinQrOpen(true)
                                        }
                                        data-test="show-self-checkin-qr-btn"
                                    >
                                        <QrCode className="mr-1.5 size-3.5 text-mayura-teal" />
                                        QR Meja Registrasi
                                    </Button>
                                )}
                            </div>

                            <div className="rounded-lg border border-mayura-teal/25 bg-teal-50/40 px-3 py-2 text-xs text-muted-foreground dark:bg-teal-950/20">
                                {event.requires_signature !== false ? (
                                    <span className="flex items-start gap-1.5">
                                        <PenTool className="mt-0.5 size-3.5 shrink-0 text-mayura-teal" />
                                        <span>
                                            <strong>Wajib TTD Pengunjung:</strong>{' '}
                                            Setelah memasukkan kode reservasi,
                                            peserta akan diminta membubuhkan
                                            tanda tangan langsung di layar
                                            gadget masing-masing.
                                        </span>
                                    </span>
                                ) : (
                                    <span>
                                        Kegiatan ini tidak mewajibkan tanda
                                        tangan. Kehadiran peserta langsung
                                        tercatat otomatis.
                                    </span>
                                )}
                            </div>
                        </CardContent>
                    </Card>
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
                                                <div className="flex flex-wrap items-center gap-1.5 font-medium">
                                                    <span>
                                                        {item.invitee_name}
                                                    </span>
                                                    {item.invitee_gender && (
                                                        <Badge
                                                            variant="outline"
                                                            className="px-1.5 py-0 text-[10px]"
                                                        >
                                                            {
                                                                item.invitee_gender
                                                            }
                                                        </Badge>
                                                    )}
                                                </div>
                                                <div className="text-xs text-muted-foreground">
                                                    {[
                                                        item.invitee_position,
                                                        item.invitee_institution,
                                                    ]
                                                        .filter(Boolean)
                                                        .join(' · ') || '—'}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-xs">
                                                <div className="font-mono">
                                                    {item.invitee_phone_wa}
                                                </div>
                                                {item.invitee_email && (
                                                    <div className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                                                        <Mail className="size-3 shrink-0" />
                                                        <span className="truncate">
                                                            {item.invitee_email}
                                                        </span>
                                                    </div>
                                                )}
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
                                                <div className="flex flex-col gap-1">
                                                    <Badge
                                                        variant={
                                                            item.wa_sent_status ===
                                                            'SENT'
                                                                ? 'default'
                                                                : 'secondary'
                                                        }
                                                        className="w-fit"
                                                    >
                                                        WA: {item.wa_sent_status}
                                                    </Badge>
                                                    {item.email_sent_at && (
                                                        <Badge
                                                            variant="outline"
                                                            className="w-fit border-emerald-400/60 text-[10px] text-emerald-700 dark:text-emerald-300"
                                                        >
                                                            Email Terkirim
                                                        </Badge>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-xs">
                                                <div className="flex flex-wrap items-center gap-1.5">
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
                                                    {item.checkin_status ===
                                                        'HADIR' &&
                                                        (item.has_signature ? (
                                                            <Badge
                                                                variant="outline"
                                                                className="border-mayura-teal/60 text-[10px] text-mayura-teal"
                                                            >
                                                                Sudah TTD
                                                            </Badge>
                                                        ) : event.requires_signature !==
                                                          false ? (
                                                            <Badge
                                                                variant="outline"
                                                                className="border-amber-400 bg-amber-50 text-[10px] text-amber-800 dark:bg-amber-950/30 dark:text-amber-300"
                                                            >
                                                                Belum TTD
                                                            </Badge>
                                                        ) : null)}
                                                </div>
                                                {item.has_signature &&
                                                    item.signature_url && (
                                                        <img
                                                            src={
                                                                item.signature_url
                                                            }
                                                            alt={`TTD ${item.invitee_name}`}
                                                            className="mt-1.5 h-8 rounded border bg-white px-1 py-0.5 object-contain"
                                                        />
                                                    )}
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
                                                            : ' · Presensi Mandiri'}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="flex flex-wrap justify-end gap-1">
                                                    {canVerifyInvitation &&
                                                        event.status ===
                                                            'ACTIVE' &&
                                                        item.checkin_status !==
                                                            'HADIR' && (
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                className="border-amber-500/70 text-amber-700 hover:bg-amber-50 hover:text-amber-800 dark:border-amber-500/60 dark:text-amber-300 dark:hover:bg-amber-950/40"
                                                                onClick={() =>
                                                                    setForceCheckinTarget(
                                                                        item,
                                                                    )
                                                                }
                                                                title="Check-in paksa tanpa scan QR/barcode"
                                                                data-test={`force-checkin-invitation-${item.id}`}
                                                            >
                                                                <UserCheck className="mr-1 size-3.5" />
                                                                Check-In Paksa
                                                            </Button>
                                                        )}
                                                    {canVerifyInvitation &&
                                                        event.requires_signature !==
                                                            false &&
                                                        item.checkin_status ===
                                                            'HADIR' && (
                                                            <Button
                                                                variant={
                                                                    item.has_signature
                                                                        ? 'outline'
                                                                        : 'default'
                                                                }
                                                                size="sm"
                                                                className={
                                                                    !item.has_signature
                                                                        ? 'bg-mayura-teal text-white hover:bg-teal-600'
                                                                        : undefined
                                                                }
                                                                onClick={() =>
                                                                    setSigningInvitation(
                                                                        {
                                                                            id: item.id,
                                                                            invitee_name:
                                                                                item.invitee_name,
                                                                            invitee_institution:
                                                                                item.invitee_institution,
                                                                            invitee_position:
                                                                                item.invitee_position,
                                                                            invite_code:
                                                                                item.invite_code,
                                                                        },
                                                                    )
                                                                }
                                                                data-test={`sign-invitation-${item.id}`}
                                                            >
                                                                <PenTool className="mr-1 size-3.5" />
                                                                {item.has_signature
                                                                    ? 'Ubah TTD'
                                                                    : 'TTD'}
                                                            </Button>
                                                        )}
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
                                                            title="Kirim Undangan WA (& Email jika diisi)"
                                                        >
                                                            <Send className="mr-1 size-3.5" />
                                                            Kirim
                                                        </Button>
                                                    )}
                                                    {canDeleteInvitation && (
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() =>
                                                                setDeletingItem(
                                                                    item,
                                                                )
                                                            }
                                                            title="Hapus Peserta"
                                                            data-test={`delete-invitation-${item.id}`}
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

                {/* Panel Konfirmasi Kehadiran & Kuota Instansi (Mode CONFIRMATION) */}
                {event.invitation_mode === 'CONFIRMATION' && (
                    <Card
                        className="border-mayura-teal/40"
                        data-test="event-institution-quotas-card"
                    >
                        <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                            <div>
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <Building2 className="size-5 text-mayura-teal" />
                                    <span>
                                        Konfirmasi Kehadiran &amp; Kuota per
                                        Instansi
                                    </span>
                                    <Badge
                                        variant="outline"
                                        className={
                                            event.lock_institutions
                                                ? 'border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300'
                                                : 'border-emerald-400 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300'
                                        }
                                        data-test="institution-lock-badge"
                                    >
                                        {event.lock_institutions ? (
                                            <>
                                                <Lock className="mr-1 size-3" />
                                                Instansi Dikunci
                                            </>
                                        ) : (
                                            <>
                                                <Unlock className="mr-1 size-3" />
                                                Instansi Terbuka
                                            </>
                                        )}
                                    </Badge>
                                </CardTitle>
                                <CardDescription>
                                    Bagikan link konfirmasi ke instansi tujuan.
                                    Saat dikunci, konfirmasi hanya boleh memilih
                                    instansi terdaftar dan tidak boleh melebihi
                                    kuotanya.
                                </CardDescription>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {event.confirmation_url && (
                                    <>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={handleCopyConfirmationLink}
                                        >
                                            <Copy className="mr-1.5 size-3.5" />
                                            {copiedConfirmLink
                                                ? 'Link Disalin!'
                                                : 'Salin Link Konfirmasi'}
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            asChild
                                        >
                                            <a
                                                href={event.confirmation_url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                            >
                                                <ExternalLink className="mr-1.5 size-3.5" />
                                                Buka Form
                                            </a>
                                        </Button>
                                    </>
                                )}
                                {canUpdateEvent && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={
                                            event.lock_institutions
                                                ? 'default'
                                                : 'outline'
                                        }
                                        onClick={handleToggleInstitutionLock}
                                        data-test="toggle-institution-lock-btn"
                                    >
                                        {event.lock_institutions ? (
                                            <>
                                                <Unlock className="mr-1.5 size-3.5" />
                                                Buka Instansi
                                            </>
                                        ) : (
                                            <>
                                                <Lock className="mr-1.5 size-3.5" />
                                                Kunci Instansi
                                            </>
                                        )}
                                    </Button>
                                )}
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {canUpdateEvent && (
                                <form
                                    onSubmit={handleAddQuotaSubmit}
                                    className="flex flex-col gap-2 sm:flex-row sm:items-end"
                                >
                                    <div className="grid flex-1 gap-1.5">
                                        <Label
                                            htmlFor="iq-name"
                                            className="text-xs"
                                        >
                                            Tambah / Perbarui Instansi
                                        </Label>
                                        <Input
                                            id="iq-name"
                                            value={
                                                quotaForm.data.institution_name
                                            }
                                            onChange={(e) =>
                                                quotaForm.setData(
                                                    'institution_name',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Contoh: Bappeda Kota Mataram"
                                            required
                                        />
                                    </div>
                                    <div className="grid w-full gap-1.5 sm:w-28">
                                        <Label
                                            htmlFor="iq-quota"
                                            className="text-xs"
                                        >
                                            Kuota
                                        </Label>
                                        <Input
                                            id="iq-quota"
                                            type="number"
                                            min={1}
                                            value={quotaForm.data.quota}
                                            onChange={(e) =>
                                                quotaForm.setData(
                                                    'quota',
                                                    e.target.value,
                                                )
                                            }
                                            className="font-mono"
                                            required
                                        />
                                    </div>
                                    <Button
                                        type="submit"
                                        disabled={quotaForm.processing}
                                        data-test="add-institution-quota-btn"
                                    >
                                        <Plus className="mr-1.5 size-4" />
                                        Simpan
                                    </Button>
                                </form>
                            )}

                            {institutionQuotas.length === 0 ? (
                                <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                                    Belum ada daftar kuota instansi yang diatur.
                                </p>
                            ) : (
                                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                                    {institutionQuotas.map((q) => {
                                        const isFull = q.used >= q.quota;
                                        return (
                                            <div
                                                key={q.id}
                                                className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                                                    isFull
                                                        ? 'border-emerald-300 bg-emerald-50/40 dark:border-emerald-800 dark:bg-emerald-950/20'
                                                        : 'bg-background'
                                                }`}
                                            >
                                                <div className="min-w-0">
                                                    <p className="truncate font-semibold text-foreground">
                                                        {q.institution_name}
                                                    </p>
                                                    <p className="font-mono text-[11px] text-muted-foreground">
                                                        Terkonfirmasi: {q.used}{' '}
                                                        / {q.quota}
                                                        {isFull
                                                            ? ' · Penuh'
                                                            : ''}
                                                    </p>
                                                </div>
                                                {canUpdateEvent && (
                                                    <Button
                                                        type="button"
                                                        size="icon"
                                                        variant="ghost"
                                                        className="size-7 shrink-0 text-destructive"
                                                        onClick={() =>
                                                            handleDeleteQuota(
                                                                q.id,
                                                            )
                                                        }
                                                        title="Hapus kuota instansi"
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </Button>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </CardContent>
                    </Card>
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
                                                    <div className="space-y-2">
                                                        {req.external_url && (
                                                            <a
                                                                href={
                                                                    req.external_url
                                                                }
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="flex items-center justify-between gap-2 rounded-lg border border-mayura-teal/40 bg-teal-50/50 px-2.5 py-2 text-xs text-mayura-navy transition hover:bg-teal-50 dark:bg-teal-950/30 dark:text-teal-200"
                                                                data-test={`req-link-${req.id}`}
                                                            >
                                                                <span className="flex min-w-0 items-center gap-1.5">
                                                                    <Link2 className="size-3.5 shrink-0 text-mayura-teal" />
                                                                    <span className="truncate font-medium">
                                                                        {
                                                                            req.external_url
                                                                        }
                                                                    </span>
                                                                </span>
                                                                <ExternalLink className="size-3.5 shrink-0 text-mayura-teal" />
                                                            </a>
                                                        )}

                                                        {req.original_filename && (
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
                                                        )}

                                                        {req.files.length >
                                                            0 && (
                                                            <div
                                                                className="space-y-2"
                                                                data-test={`req-files-list-${req.id}`}
                                                            >
                                                                {req.files.some(
                                                                    (f) =>
                                                                        f.is_image,
                                                                ) && (
                                                                    <div className="grid grid-cols-3 gap-1.5">
                                                                        {req.files
                                                                            .filter(
                                                                                (
                                                                                    f,
                                                                                ) =>
                                                                                    f.is_image,
                                                                            )
                                                                            .map(
                                                                                (
                                                                                    fileItem,
                                                                                ) => (
                                                                                    <div
                                                                                        key={
                                                                                            fileItem.id
                                                                                        }
                                                                                        className="group relative overflow-hidden rounded-md border bg-muted"
                                                                                    >
                                                                                        <a
                                                                                            href={
                                                                                                fileItem.preview_url
                                                                                            }
                                                                                            target="_blank"
                                                                                            rel="noopener noreferrer"
                                                                                            title={
                                                                                                fileItem.original_filename
                                                                                            }
                                                                                        >
                                                                                            <img
                                                                                                src={
                                                                                                    fileItem.preview_url
                                                                                                }
                                                                                                alt={
                                                                                                    fileItem.original_filename
                                                                                                }
                                                                                                className="h-16 w-full object-cover transition group-hover:scale-105"
                                                                                            />
                                                                                        </a>
                                                                                        {canUpdateEvent && (
                                                                                            <button
                                                                                                type="button"
                                                                                                onClick={() =>
                                                                                                    handleRemoveRequirementFileItem(
                                                                                                        req,
                                                                                                        fileItem,
                                                                                                    )
                                                                                                }
                                                                                                className="absolute top-1 right-1 rounded-full bg-black/65 p-0.5 text-white opacity-90 transition hover:bg-destructive"
                                                                                                title={`Hapus ${fileItem.original_filename}`}
                                                                                                data-test={`delete-req-file-${fileItem.id}`}
                                                                                            >
                                                                                                <X className="size-3" />
                                                                                            </button>
                                                                                        )}
                                                                                    </div>
                                                                                ),
                                                                            )}
                                                                    </div>
                                                                )}

                                                                {req.files
                                                                    .filter(
                                                                        (f) =>
                                                                            !f.is_image,
                                                                    )
                                                                    .map(
                                                                        (
                                                                            fileItem,
                                                                        ) => (
                                                                            <div
                                                                                key={
                                                                                    fileItem.id
                                                                                }
                                                                                className="flex items-center justify-between gap-2 rounded-lg border bg-background/80 px-2 py-1.5 text-xs"
                                                                            >
                                                                                <a
                                                                                    href={
                                                                                        fileItem.download_url
                                                                                    }
                                                                                    target="_blank"
                                                                                    rel="noopener noreferrer"
                                                                                    className="flex min-w-0 items-center gap-1.5 hover:underline"
                                                                                >
                                                                                    <FileText className="size-3.5 shrink-0 text-mayura-teal" />
                                                                                    <span className="truncate font-medium">
                                                                                        {
                                                                                            fileItem.original_filename
                                                                                        }
                                                                                    </span>
                                                                                    <span className="shrink-0 text-[10px] text-muted-foreground">
                                                                                        (
                                                                                        {formatFileSize(
                                                                                            fileItem.file_size,
                                                                                        )}
                                                                                        )
                                                                                    </span>
                                                                                </a>
                                                                                {canUpdateEvent && (
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() =>
                                                                                            handleRemoveRequirementFileItem(
                                                                                                req,
                                                                                                fileItem,
                                                                                            )
                                                                                        }
                                                                                        className="shrink-0 rounded p-0.5 text-muted-foreground hover:text-destructive"
                                                                                        title={`Hapus ${fileItem.original_filename}`}
                                                                                        data-test={`delete-req-file-${fileItem.id}`}
                                                                                    >
                                                                                        <X className="size-3.5" />
                                                                                    </button>
                                                                                )}
                                                                            </div>
                                                                        ),
                                                                    )}

                                                                <p className="text-[11px] text-muted-foreground">
                                                                    {
                                                                        req
                                                                            .files
                                                                            .length
                                                                    }{' '}
                                                                    file
                                                                    terlampir
                                                                    {req.uploader
                                                                        ? ` · ${req.uploader.full_name}`
                                                                        : ''}
                                                                </p>
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <p className="text-xs text-muted-foreground">
                                                        {isPostEventLocked
                                                            ? 'Unggah dibuka otomatis setelah event dinyatakan Selesai.'
                                                            : req.is_documentation
                                                              ? 'Belum ada dokumentasi (bisa link, PDF, atau beberapa foto).'
                                                              : req.is_material
                                                                ? 'Belum ada materi/paparan (bisa unggah file atau link Google Drive / cloud).'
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
                                                                {req.is_documentation ||
                                                                req.is_material
                                                                    ? req.is_uploaded
                                                                        ? 'Tambah / Ubah'
                                                                        : 'Unggah / Link'
                                                                    : req.is_uploaded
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
                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-medium text-muted-foreground">
                                Pilih cepat:
                            </span>
                            {[
                                {
                                    label: 'Undangan Resmi',
                                    title: 'Undangan Resmi',
                                    category: 'UNDANGAN_RESMI',
                                    stage: 'PRE_EVENT' as EventRequirementStage,
                                    is_required: true,
                                },
                                {
                                    label: 'Dokumentasi Foto',
                                    title: 'Dokumentasi Foto / Laporan',
                                    category: 'DOKUMENTASI',
                                    stage: 'POST_EVENT' as EventRequirementStage,
                                    is_required: false,
                                },
                                {
                                    label: 'Notula Kegiatan',
                                    title: 'Notula Kegiatan',
                                    category: 'NOTULA',
                                    stage: 'POST_EVENT' as EventRequirementStage,
                                    is_required: true,
                                },
                                {
                                    label: 'Materi Paparan',
                                    title: 'Materi / Bahan Paparan',
                                    category: 'MATERI',
                                    stage: 'EXECUTION' as EventRequirementStage,
                                    is_required: false,
                                },
                            ].map((preset) => (
                                <Button
                                    key={preset.category}
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-6 px-2 text-[11px]"
                                    onClick={() =>
                                        reqAddForm.setData({
                                            ...reqAddForm.data,
                                            title: preset.title,
                                            category: preset.category,
                                            stage: preset.stage,
                                            is_required: preset.is_required,
                                        })
                                    }
                                >
                                    + {preset.label}
                                </Button>
                            ))}
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="req-title">Nama Dokumen *</Label>
                            <Input
                                id="req-title"
                                value={reqAddForm.data.title}
                                onChange={(e) =>
                                    reqAddForm.setData('title', e.target.value)
                                }
                                placeholder="Contoh: Dokumentasi Foto / Notula Kegiatan / KAK"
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
                            <>
                                {isAddReqFlexible && (
                                    <div className="grid gap-2">
                                        <Label htmlFor="req-external-url">
                                            {isAddReqMaterial
                                                ? 'Link Materi / Paparan — Google Drive / Cloud (Opsional)'
                                                : 'Link Dokumentasi (Opsional)'}
                                        </Label>
                                        <Input
                                            id="req-external-url"
                                            type="url"
                                            value={reqAddForm.data.external_url}
                                            onChange={(e) =>
                                                reqAddForm.setData(
                                                    'external_url',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder={
                                                isAddReqMaterial
                                                    ? 'https://drive.google.com/... atau link cloud lainnya'
                                                    : 'https://drive.google.com/drive/folders/...'
                                            }
                                        />
                                        <InputError
                                            message={
                                                reqAddForm.errors.external_url
                                            }
                                        />
                                    </div>
                                )}
                                <div className="grid gap-2">
                                    <Label htmlFor="req-file">
                                        {isAddReqMaterial
                                            ? 'Unggah File Materi / Paparan Sekarang — Bisa Beberapa File (Opsional)'
                                            : isAddReqDocumentation
                                              ? 'Unggah Foto / PDF Sekarang — Bisa Beberapa File (Opsional)'
                                              : 'Unggah File Sekarang (Opsional)'}
                                    </Label>
                                    <Input
                                        id="req-file"
                                        type="file"
                                        multiple={isAddReqFlexible}
                                        accept={
                                            isAddReqDocumentation &&
                                            !isAddReqMaterial
                                                ? '.pdf,.jpg,.jpeg,.png,.webp'
                                                : '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.webp'
                                        }
                                        onChange={(e) => {
                                            const selected = Array.from(
                                                e.target.files ?? [],
                                            );
                                            if (isAddReqFlexible) {
                                                reqAddForm.setData((prev) => ({
                                                    ...prev,
                                                    files: selected,
                                                    file: null,
                                                }));
                                            } else {
                                                reqAddForm.setData((prev) => ({
                                                    ...prev,
                                                    file: selected[0] ?? null,
                                                    files: [],
                                                }));
                                            }
                                        }}
                                    />
                                    {isAddReqFlexible &&
                                        reqAddForm.data.files.length > 0 && (
                                            <p className="text-xs text-emerald-700 dark:text-emerald-400">
                                                {reqAddForm.data.files.length}{' '}
                                                file dipilih
                                            </p>
                                        )}
                                    <InputError
                                        message={
                                            reqAddForm.errors.file ||
                                            reqAddForm.errors.files
                                        }
                                    />
                                </div>
                            </>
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
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>
                            {uploadingReq?.is_material
                                ? `Materi / Paparan — ${uploadingReq.title}`
                                : uploadingReq?.is_documentation
                                  ? `Dokumentasi — ${uploadingReq.title}`
                                  : `Unggah Dokumen — ${uploadingReq?.title}`}
                        </DialogTitle>
                        <DialogDescription>
                            {uploadingReq?.is_material
                                ? 'Bisa berupa unggah satu atau beberapa file (PDF, PPT/PPTX, Word, Excel, gambar — maks. 20 file, 10 MB per file) dan/atau link Google Drive / cloud link.'
                                : uploadingReq?.is_documentation
                                  ? 'Bisa berupa link (Google Drive / album), file PDF, atau beberapa file foto (JPG, PNG, WEBP) sekaligus (maks. 20 file, 10 MB per file).'
                                  : 'Format yang didukung: PDF, Word, Excel, PowerPoint, atau gambar (maksimal 10 MB).'}
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        onSubmit={handleUploadRequirementSubmit}
                        className="space-y-4"
                    >
                        {uploadingReq?.is_documentation ||
                        uploadingReq?.is_material ? (
                            <>
                                <div className="grid gap-2">
                                    <Label
                                        htmlFor="upload-req-link"
                                        className="flex items-center gap-1.5"
                                    >
                                        <Link2 className="size-3.5 text-muted-foreground" />
                                        <span>
                                            {uploadingReq.is_material
                                                ? 'Link Google Drive / Cloud Materi (Opsional)'
                                                : 'Link Dokumentasi (Opsional)'}
                                        </span>
                                    </Label>
                                    <Input
                                        id="upload-req-link"
                                        type="url"
                                        value={reqUploadForm.data.external_url}
                                        onChange={(e) =>
                                            reqUploadForm.setData(
                                                'external_url',
                                                e.target.value,
                                            )
                                        }
                                        placeholder={
                                            uploadingReq.is_material
                                                ? 'https://drive.google.com/... atau link cloud (OneDrive, Canva, dll.)'
                                                : 'https://drive.google.com/drive/folders/...'
                                        }
                                        data-test="upload-req-link-input"
                                    />
                                    <InputError
                                        message={
                                            reqUploadForm.errors.external_url
                                        }
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <Label
                                        htmlFor="upload-req-files"
                                        className="flex items-center gap-1.5"
                                    >
                                        {uploadingReq.is_material ? (
                                            <FileText className="size-3.5 text-muted-foreground" />
                                        ) : (
                                            <ImageIcon className="size-3.5 text-muted-foreground" />
                                        )}
                                        <span>
                                            {uploadingReq.is_material
                                                ? 'Pilih File Materi / Paparan — Bisa Beberapa File (Opsional)'
                                                : 'Pilih File Foto / PDF — Bisa Beberapa File (Opsional)'}
                                        </span>
                                    </Label>
                                    <Input
                                        id="upload-req-files"
                                        type="file"
                                        multiple
                                        accept={
                                            uploadingReq.is_documentation &&
                                            !uploadingReq.is_material
                                                ? '.pdf,.jpg,.jpeg,.png,.webp'
                                                : '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.webp'
                                        }
                                        onChange={(e) =>
                                            reqUploadForm.setData(
                                                'files',
                                                Array.from(
                                                    e.target.files ?? [],
                                                ),
                                            )
                                        }
                                        data-test="upload-req-files-input"
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        {uploadingReq.is_material
                                            ? 'Format: PDF, PPT/PPTX, DOC/DOCX, XLS/XLSX, JPG, PNG, WEBP. File baru akan ditambahkan ke daftar materi yang sudah ada.'
                                            : 'Format: PDF, JPG, PNG, WEBP. File baru akan ditambahkan ke daftar dokumentasi yang sudah ada.'}
                                    </p>
                                    {reqUploadForm.data.files.length > 0 && (
                                        <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border bg-muted/30 p-2 text-xs">
                                            {reqUploadForm.data.files.map(
                                                (f, idx) => (
                                                    <div
                                                        key={`${f.name}-${idx}`}
                                                        className="flex items-center justify-between gap-2"
                                                    >
                                                        <span className="truncate font-medium">
                                                            {f.name}{' '}
                                                            <span className="font-normal text-muted-foreground">
                                                                (
                                                                {formatFileSize(
                                                                    f.size,
                                                                )}
                                                                )
                                                            </span>
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                reqUploadForm.setData(
                                                                    'files',
                                                                    reqUploadForm.data.files.filter(
                                                                        (
                                                                            _,
                                                                            i,
                                                                        ) =>
                                                                            i !==
                                                                            idx,
                                                                    ),
                                                                )
                                                            }
                                                            className="shrink-0 text-muted-foreground hover:text-destructive"
                                                        >
                                                            <X className="size-3.5" />
                                                        </button>
                                                    </div>
                                                ),
                                            )}
                                        </div>
                                    )}
                                    <InputError
                                        message={
                                            reqUploadForm.errors.file ||
                                            reqUploadForm.errors.files
                                        }
                                    />
                                </div>
                            </>
                        ) : (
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
                                <InputError
                                    message={reqUploadForm.errors.file}
                                />
                            </div>
                        )}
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
                                placeholder={
                                    uploadingReq?.is_material
                                        ? 'Contoh: Bahan paparan narasumber sesi 1 & 2'
                                        : uploadingReq?.is_documentation
                                          ? 'Contoh: Dokumentasi sesi pembukaan & foto bersama'
                                          : 'Contoh: Versi final bertanda tangan Kepala BPS'
                                }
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
                                    ? 'Menyimpan...'
                                    : uploadingReq?.is_material
                                      ? 'Simpan Materi'
                                      : uploadingReq?.is_documentation
                                        ? 'Simpan Dokumentasi'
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
                                        {req.is_documentation ||
                                        req.is_material ? (
                                            <div className="space-y-1.5">
                                                <Input
                                                    id={`complete-link-${req.id}`}
                                                    type="url"
                                                    value={
                                                        completeLinks[req.id] ??
                                                        req.external_url ??
                                                        ''
                                                    }
                                                    onChange={(e) =>
                                                        setCompleteLinks(
                                                            (prev) => ({
                                                                ...prev,
                                                                [req.id]:
                                                                    e.target
                                                                        .value,
                                                            }),
                                                        )
                                                    }
                                                    placeholder={
                                                        req.is_material
                                                            ? 'Link materi / paparan (opsional, mis. Google Drive / cloud)'
                                                            : 'Link dokumentasi (opsional, mis. Google Drive)'
                                                    }
                                                    className="h-8 text-xs"
                                                />
                                                <Input
                                                    id={`complete-file-${req.id}`}
                                                    type="file"
                                                    multiple
                                                    accept={
                                                        req.is_documentation &&
                                                        !req.is_material
                                                            ? '.pdf,.jpg,.jpeg,.png,.webp'
                                                            : '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.webp'
                                                    }
                                                    className="h-8 text-xs"
                                                    onChange={(e) =>
                                                        setCompleteMultiFiles(
                                                            (prev) => ({
                                                                ...prev,
                                                                [req.id]:
                                                                    Array.from(
                                                                        e.target
                                                                            .files ??
                                                                            [],
                                                                    ),
                                                            }),
                                                        )
                                                    }
                                                    data-test={`complete-file-input-${req.id}`}
                                                />
                                                {(
                                                    completeMultiFiles[
                                                        req.id
                                                    ] ?? []
                                                ).length > 0 && (
                                                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                                                        {
                                                            completeMultiFiles[
                                                                req.id
                                                            ].length
                                                        }{' '}
                                                        file dipilih
                                                    </p>
                                                )}
                                            </div>
                                        ) : (
                                            <Input
                                                id={`complete-file-${req.id}`}
                                                type="file"
                                                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.webp"
                                                className="h-8 text-xs"
                                                onChange={(e) =>
                                                    setCompleteFiles(
                                                        (prev) => ({
                                                            ...prev,
                                                            [req.id]:
                                                                e.target
                                                                    .files?.[0] ??
                                                                null,
                                                        }),
                                                    )
                                                }
                                                data-test={`complete-file-input-${req.id}`}
                                            />
                                        )}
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
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Tambah Peserta Undangan</DialogTitle>
                        <DialogDescription>
                            Kode undangan pendek dan QR Code unik dibuat
                            otomatis. Jika email diisi, undangan juga akan
                            dikirim ke email saat pengiriman notifikasi.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleAddSubmit} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="inv-name">
                                    Nama Lengkap *
                                </Label>
                                <Input
                                    id="inv-name"
                                    value={addForm.data.invitee_name}
                                    onChange={(e) =>
                                        addForm.setData(
                                            'invitee_name',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Nama lengkap peserta"
                                    required
                                />
                                <InputError
                                    message={addForm.errors.invitee_name}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="inv-gender">
                                    Jenis Kelamin *
                                </Label>
                                <Select
                                    value={
                                        addForm.data.invitee_gender || undefined
                                    }
                                    onValueChange={(val) =>
                                        addForm.setData(
                                            'invitee_gender',
                                            val as 'L' | 'P',
                                        )
                                    }
                                >
                                    <SelectTrigger
                                        id="inv-gender"
                                        data-test="add-inv-gender"
                                    >
                                        <SelectValue placeholder="Pilih L / P" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="L">
                                            Laki-laki
                                        </SelectItem>
                                        <SelectItem value="P">
                                            Perempuan
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError
                                    message={addForm.errors.invitee_gender}
                                />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="inv-inst">Instansi</Label>
                                {institutionQuotas.length > 0 &&
                                event.lock_institutions ? (
                                    <Select
                                        value={
                                            addForm.data
                                                .event_institution_quota_id ||
                                            undefined
                                        }
                                        onValueChange={(val) => {
                                            const found =
                                                institutionQuotas.find(
                                                    (q) =>
                                                        String(q.id) === val,
                                                );
                                            addForm.setData({
                                                ...addForm.data,
                                                event_institution_quota_id: val,
                                                invitee_institution:
                                                    found?.institution_name ??
                                                    '',
                                            });
                                        }}
                                    >
                                        <SelectTrigger id="inv-inst">
                                            <SelectValue placeholder="Pilih instansi terdaftar" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {institutionQuotas.map((q) => (
                                                <SelectItem
                                                    key={q.id}
                                                    value={String(q.id)}
                                                    disabled={q.used >= q.quota}
                                                >
                                                    {q.institution_name} (
                                                    {q.used}/{q.quota})
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                ) : (
                                    <Input
                                        id="inv-inst"
                                        value={addForm.data.invitee_institution}
                                        onChange={(e) =>
                                            addForm.setData(
                                                'invitee_institution',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Contoh: Bappeda Kota Mataram"
                                    />
                                )}
                                <InputError
                                    message={
                                        addForm.errors.invitee_institution ||
                                        addForm.errors
                                            .event_institution_quota_id
                                    }
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="inv-pos">Jabatan</Label>
                                <Input
                                    id="inv-pos"
                                    value={addForm.data.invitee_position}
                                    onChange={(e) =>
                                        addForm.setData(
                                            'invitee_position',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Contoh: Kepala Bidang"
                                />
                                <InputError
                                    message={addForm.errors.invitee_position}
                                />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="inv-wa">
                                    Nomor WhatsApp *
                                </Label>
                                <Input
                                    id="inv-wa"
                                    value={addForm.data.invitee_phone_wa}
                                    onChange={(e) =>
                                        addForm.setData(
                                            'invitee_phone_wa',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="081234567890 atau +6591234567"
                                    required
                                />
                                <InputError
                                    message={addForm.errors.invitee_phone_wa}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="inv-email">
                                    Email (Opsional)
                                </Label>
                                <Input
                                    id="inv-email"
                                    type="email"
                                    value={addForm.data.invitee_email}
                                    onChange={(e) =>
                                        addForm.setData(
                                            'invitee_email',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="peserta@instansi.go.id"
                                />
                                <InputError
                                    message={addForm.errors.invitee_email}
                                />
                            </div>
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setAddOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={addForm.processing || isQuotaFull}
                                data-test="save-participant-btn"
                            >
                                {addForm.processing
                                    ? 'Menyimpan...'
                                    : 'Simpan Peserta'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal Pengaturan Kolom Cetak PDF Daftar Hadir */}
            <Dialog open={pdfColsOpen} onOpenChange={setPdfColsOpen}>
                <DialogContent
                    className="sm:max-w-md"
                    data-test="pdf-columns-modal"
                >
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <SlidersHorizontal className="size-5 text-mayura-teal" />
                            <span>Atur Kolom Cetak PDF Daftar Hadir</span>
                        </DialogTitle>
                        <DialogDescription>
                            Kolom <strong>No</strong> dan{' '}
                            <strong>Nama Lengkap</strong> selalu tampil wajib di
                            sebelah kiri. Pilih kolom tambahan yang ditampilkan
                            untuk kegiatan ini.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3">
                        <div className="space-y-2">
                            <Label
                                htmlFor="pdf-list-maker"
                                className="text-xs font-semibold text-muted-foreground uppercase"
                            >
                                Pembuat Daftar (Tanda Tangan PDF)
                            </Label>
                            <Select
                                value={selectedListMakerId}
                                onValueChange={setSelectedListMakerId}
                            >
                                <SelectTrigger
                                    id="pdf-list-maker"
                                    data-test="select-pdf-list-maker"
                                >
                                    <SelectValue placeholder="Pilih Operator Pembuat Daftar" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="none">
                                        Otomatis (Operator yang mencetak)
                                    </SelectItem>
                                    {operators.map((op) => (
                                        <SelectItem
                                            key={op.id}
                                            value={String(op.id)}
                                        >
                                            {op.full_name}
                                            {op.nip ? ` — NIP. ${op.nip}` : ''}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <p className="text-[11px] text-muted-foreground">
                                Nama dan NIP operator terpilih akan tercantum di
                                bawah &ldquo;Pembuat Daftar,&rdquo; pada PDF
                                Daftar Hadir.
                            </p>
                        </div>

                        <div className="rounded-lg border bg-muted/30 p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="space-y-0.5">
                                    <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                                        <PenTool className="size-3.5 text-mayura-teal" />
                                        <span>TTD Pembuat Daftar</span>
                                        <Badge
                                            variant="outline"
                                            className={
                                                event.has_list_maker_signature
                                                    ? 'border-emerald-300 bg-emerald-50 text-[10px] text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                                                    : 'text-[10px] text-muted-foreground'
                                            }
                                        >
                                            {event.has_list_maker_signature
                                                ? 'Sudah Diatur'
                                                : 'Kosong'}
                                        </Badge>
                                    </div>
                                    <p className="text-[11px] text-muted-foreground">
                                        {event.has_list_maker_signature
                                            ? 'Tanda tangan digital akan dicetak otomatis di PDF.'
                                            : 'Opsional — biarkan kosong untuk tanda tangan basah.'}
                                    </p>
                                </div>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setListMakerSigOpen(true)}
                                    data-test="pdf-dialog-list-maker-sig-btn"
                                >
                                    <PenTool className="mr-1.5 size-3.5 text-mayura-teal" />
                                    {event.has_list_maker_signature
                                        ? 'Ubah / Hapus TTD'
                                        : 'Atur TTD'}
                                </Button>
                            </div>
                            {event.has_list_maker_signature &&
                                event.list_maker_signature_url && (
                                    <div className="mt-2 flex h-16 items-center justify-center rounded-md border bg-white p-1.5">
                                        <img
                                            src={event.list_maker_signature_url}
                                            alt="Preview TTD Pembuat Daftar"
                                            className="max-h-12 max-w-full object-contain"
                                        />
                                    </div>
                                )}
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="pdf-place"
                                    className="text-xs font-semibold text-muted-foreground uppercase"
                                >
                                    Tempat
                                </Label>
                                <Input
                                    id="pdf-place"
                                    value={attendancePdfPlace}
                                    onChange={(e) =>
                                        setAttendancePdfPlace(e.target.value)
                                    }
                                    placeholder="Contoh: Mataram"
                                    maxLength={120}
                                    data-test="input-pdf-place"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="pdf-date"
                                    className="text-xs font-semibold text-muted-foreground uppercase"
                                >
                                    Tanggal
                                </Label>
                                <Input
                                    id="pdf-date"
                                    type="date"
                                    value={attendancePdfDate}
                                    onChange={(e) =>
                                        setAttendancePdfDate(e.target.value)
                                    }
                                    data-test="input-pdf-date"
                                />
                            </div>
                            <p className="col-span-2 text-[11px] text-muted-foreground">
                                Tercantum di atas &ldquo;Pembuat Daftar,&rdquo;
                                pada PDF Daftar Hadir (contoh: Mataram, 16
                                Desember 2026). Kosongkan tanggal untuk
                                mengikuti tanggal kegiatan.
                            </p>
                        </div>

                        <div className="rounded-lg border bg-muted/40 p-3 text-xs">
                            <div className="mb-1.5 font-semibold text-muted-foreground uppercase">
                                Kolom Wajib (Kiri)
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <Badge variant="secondary">1. No</Badge>
                                <Badge variant="secondary">
                                    2. Nama Lengkap
                                </Badge>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <div className="text-xs font-semibold text-muted-foreground uppercase">
                                Kolom Opsional
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                {pdfColumnOptions.map((col) => {
                                    const checked = selectedPdfCols.includes(
                                        col.key,
                                    );
                                    return (
                                        <label
                                            key={col.key}
                                            className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs hover:bg-muted/30"
                                        >
                                            <Checkbox
                                                checked={checked}
                                                onCheckedChange={(isChecked) =>
                                                    setSelectedPdfCols((prev) =>
                                                        isChecked === true
                                                            ? Array.from(
                                                                  new Set([
                                                                      ...prev,
                                                                      col.key,
                                                                  ]),
                                                              )
                                                            : prev.filter(
                                                                  (k) =>
                                                                      k !==
                                                                      col.key,
                                                              ),
                                                    )
                                                }
                                            />
                                            <span>{col.label}</span>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setPdfColsOpen(false)}
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            variant="secondary"
                            disabled={savingPdfCols}
                            onClick={() => handleSavePdfColumns(false)}
                            data-test="save-pdf-columns-btn"
                        >
                            Simpan
                        </Button>
                        <Button
                            type="button"
                            disabled={savingPdfCols}
                            onClick={() => handleSavePdfColumns(true)}
                            className="bg-mayura-teal text-white hover:bg-teal-600"
                        >
                            <FileDown className="mr-1.5 size-4" />
                            Simpan &amp; Cetak PDF
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Modal Tanda Tangan Peserta Hadir (TTD) */}
            <SignaturePadModal
                invitation={signingInvitation}
                open={signingInvitation !== null}
                onOpenChange={(open) => {
                    if (!open) setSigningInvitation(null);
                }}
            />

            {/* Modal Tanda Tangan Pembuat Daftar (PDF Daftar Hadir) */}
            {canUpdateEvent && (
                <ListMakerSignatureModal
                    eventId={event.id}
                    eventTitle={event.title}
                    listMakerName={event.list_maker?.full_name ?? null}
                    listMakerNip={event.list_maker?.nip ?? null}
                    hasSignature={Boolean(event.has_list_maker_signature)}
                    signatureUrl={event.list_maker_signature_url ?? null}
                    open={listMakerSigOpen}
                    onOpenChange={setListMakerSigOpen}
                />
            )}

            {/* Modal Impor Excel/CSV Peserta */}
            <Dialog open={importOpen} onOpenChange={setImportOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Impor Peserta Undangan</DialogTitle>
                        <DialogDescription>
                            Unggah file Excel (`.xlsx`/`.xls`) atau `.csv`
                            dengan kolom `invitee_name`, `invitee_gender` (`L`/`P`),
                            `invitee_institution`, `invitee_position`,
                            `invitee_phone_wa`, dan `invitee_email`.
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

            {/* Konfirmasi Antrekan / Kirim WA Undangan */}
            <Dialog
                open={waConfirmTarget !== null}
                onOpenChange={(open) => {
                    if (!open && !queueingWa) {
                        setWaConfirmTarget(null);
                    }
                }}
            >
                <DialogContent
                    className="sm:max-w-md"
                    data-test="confirm-queue-wa-dialog"
                >
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Send className="size-4 text-mayura-teal" />
                            <span>
                                {waConfirmTarget?.mode === 'all'
                                    ? 'Konfirmasi Antrekan WA Undangan'
                                    : 'Konfirmasi Kirim WA Undangan'}
                            </span>
                        </DialogTitle>
                        <DialogDescription className="leading-relaxed">
                            {waConfirmTarget?.mode === 'all' ? (
                                <>
                                    Undangan WhatsApp beserta QR Code akan
                                    diantrekan untuk{' '}
                                    <strong>
                                        {summary.waPending} peserta
                                    </strong>{' '}
                                    yang belum terkirim pada kegiatan{' '}
                                    <strong>{event.title}</strong>. Apakah Anda
                                    yakin ingin memproses pengiriman sekarang?
                                </>
                            ) : waConfirmTarget?.mode === 'single' ? (
                                <>
                                    Undangan WhatsApp beserta QR Code akan
                                    dikirimkan ke{' '}
                                    <strong>
                                        {
                                            waConfirmTarget.invitation
                                                .invitee_name
                                        }
                                    </strong>{' '}
                                    (
                                    <span className="font-mono">
                                        {
                                            waConfirmTarget.invitation
                                                .invitee_phone_wa
                                        }
                                    </span>
                                    ). Apakah Anda yakin ingin memproses
                                    pengiriman sekarang?
                                </>
                            ) : null}
                            {officialInvitationReq && (
                                <span className="mt-2 block rounded-md border border-emerald-300/70 bg-emerald-50/70 px-2.5 py-1.5 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">
                                    Link PDF{' '}
                                    <strong>
                                        {officialInvitationReq.title}
                                    </strong>
                                    {officialInvitationReq.original_filename
                                        ? ` (${officialInvitationReq.original_filename})`
                                        : ''}{' '}
                                    akan otomatis dilampirkan pada pesan
                                    WhatsApp.
                                </span>
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2 sm:gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setWaConfirmTarget(null)}
                            disabled={queueingWa}
                            data-test="cancel-queue-wa-btn"
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            onClick={handleConfirmQueueWa}
                            disabled={queueingWa}
                            data-test="confirm-queue-wa-btn"
                        >
                            <Send className="mr-1.5 size-4" />
                            {queueingWa
                                ? 'Memproses...'
                                : 'Ya, Proses Sekarang'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Konfirmasi Check-In Paksa */}
            <Dialog
                open={forceCheckinTarget !== null}
                onOpenChange={(open) => {
                    if (!open && !forcingCheckin) {
                        setForceCheckinTarget(null);
                    }
                }}
            >
                <DialogContent
                    className="sm:max-w-md"
                    data-test="confirm-force-checkin-dialog"
                >
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <UserCheck className="size-4 text-amber-600" />
                            <span>Konfirmasi Check-In Paksa</span>
                        </DialogTitle>
                        <DialogDescription className="leading-relaxed">
                            {forceCheckinTarget && (
                                <>
                                    Peserta{' '}
                                    <strong>
                                        {forceCheckinTarget.invitee_name}
                                    </strong>{' '}
                                    (
                                    <span className="font-mono">
                                        {forceCheckinTarget.invite_code}
                                    </span>
                                    ) akan ditandai sebagai{' '}
                                    <strong>HADIR</strong> secara langsung tanpa
                                    memindai QR Code/barcode.
                                    {event.requires_signature !== false && (
                                        <span className="mt-2 block text-xs">
                                            Setelah check-in paksa berhasil,
                                            Anda dapat langsung membubuhkan
                                            tanda tangan peserta (TTD).
                                        </span>
                                    )}
                                </>
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2 sm:gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setForceCheckinTarget(null)}
                            disabled={forcingCheckin}
                            data-test="cancel-force-checkin-btn"
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            className="bg-amber-600 text-white hover:bg-amber-700"
                            onClick={handleConfirmForceCheckin}
                            disabled={forcingCheckin}
                            data-test="confirm-force-checkin-btn"
                        >
                            <UserCheck className="mr-1.5 size-4" />
                            {forcingCheckin
                                ? 'Memproses...'
                                : 'Ya, Check-In Paksa'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Konfirmasi Hapus Peserta */}
            <ConfirmDeleteDialog
                open={deletingItem !== null}
                onOpenChange={(open) => {
                    if (!open) setDeletingItem(null);
                }}
                title="Hapus Peserta Undangan"
                description={
                    deletingItem?.checkin_status === 'HADIR'
                        ? `Yakin ingin menghapus ${deletingItem.invitee_name} dari daftar undangan? Data kehadiran (check-in), tanda tangan, dan catatan kunjungan undangan peserta ini juga akan dihapus.`
                        : `Yakin ingin menghapus ${deletingItem?.invitee_name ?? ''} dari daftar undangan?`
                }
                deleteUrl={
                    deletingItem ? destroyInvitation.url(deletingItem.id) : null
                }
            />

            {/* Modal Edit Kegiatan */}
            <Dialog open={editEventOpen} onOpenChange={setEditEventOpen}>
                <DialogContent
                    className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"
                    data-test="edit-event-dialog"
                >
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Pencil className="size-5 text-mayura-teal" />
                            <span>Edit Kegiatan — {event.event_code}</span>
                        </DialogTitle>
                        <DialogDescription>
                            Perbarui informasi kegiatan, jadwal, status, kuota,
                            atau pengaturan tanda tangan daftar hadir. Dokumen
                            kelengkapan &amp; daftar peserta tetap terjaga.
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={handleEditEventSubmit}
                        className="space-y-4"
                    >
                        <div className="grid gap-2">
                            <Label htmlFor="edit-ev-title">
                                Judul Kegiatan *
                            </Label>
                            <Input
                                id="edit-ev-title"
                                value={editEventForm.data.title}
                                onChange={(e) =>
                                    editEventForm.setData(
                                        'title',
                                        e.target.value,
                                    )
                                }
                                maxLength={200}
                                required
                                data-test="edit-event-title-input"
                            />
                            <InputError message={editEventForm.errors.title} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="edit-ev-description">
                                Deskripsi / Ringkasan Kegiatan (Opsional)
                            </Label>
                            <textarea
                                id="edit-ev-description"
                                rows={2}
                                value={editEventForm.data.description}
                                onChange={(e) =>
                                    editEventForm.setData(
                                        'description',
                                        e.target.value,
                                    )
                                }
                                maxLength={2000}
                                className="flex min-h-[68px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
                            />
                            <InputError
                                message={editEventForm.errors.description}
                            />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-3">
                            <div className="grid gap-2">
                                <Label htmlFor="edit-ev-date">Tanggal *</Label>
                                <Input
                                    id="edit-ev-date"
                                    type="date"
                                    value={editEventForm.data.event_date}
                                    onChange={(e) =>
                                        editEventForm.setData(
                                            'event_date',
                                            e.target.value,
                                        )
                                    }
                                    required
                                />
                                <InputError
                                    message={editEventForm.errors.event_date}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="edit-ev-start">
                                    Jam Mulai *
                                </Label>
                                <Input
                                    id="edit-ev-start"
                                    type="time"
                                    value={editEventForm.data.start_time}
                                    onChange={(e) =>
                                        editEventForm.setData(
                                            'start_time',
                                            e.target.value,
                                        )
                                    }
                                    required
                                />
                                <InputError
                                    message={editEventForm.errors.start_time}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="edit-ev-end">Jam Selesai</Label>
                                <Input
                                    id="edit-ev-end"
                                    type="time"
                                    value={editEventForm.data.end_time}
                                    onChange={(e) =>
                                        editEventForm.setData(
                                            'end_time',
                                            e.target.value,
                                        )
                                    }
                                />
                                <InputError
                                    message={editEventForm.errors.end_time}
                                />
                            </div>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="edit-ev-location">Lokasi *</Label>
                            <Input
                                id="edit-ev-location"
                                value={editEventForm.data.location}
                                onChange={(e) =>
                                    editEventForm.setData(
                                        'location',
                                        e.target.value,
                                    )
                                }
                                maxLength={150}
                                required
                                data-test="edit-event-location-input"
                            />
                            <InputError
                                message={editEventForm.errors.location}
                            />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="edit-ev-unit">
                                    Unit Penyelenggara
                                </Label>
                                <Select
                                    value={editEventForm.data.unit_id}
                                    onValueChange={(value) =>
                                        editEventForm.setData('unit_id', value)
                                    }
                                >
                                    <SelectTrigger id="edit-ev-unit">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">
                                            Lintas Unit / Kantor
                                        </SelectItem>
                                        {units.map((unit) => (
                                            <SelectItem
                                                key={unit.id}
                                                value={String(unit.id)}
                                            >
                                                {unit.code} — {unit.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError
                                    message={editEventForm.errors.unit_id}
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="edit-ev-status">
                                    Status Event
                                </Label>
                                <Select
                                    value={editEventForm.data.status}
                                    onValueChange={(value) =>
                                        editEventForm.setData(
                                            'status',
                                            value as EventStatus,
                                        )
                                    }
                                >
                                    <SelectTrigger
                                        id="edit-ev-status"
                                        data-test="edit-event-status-select"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {statuses.map((st) => (
                                            <SelectItem
                                                key={st.value}
                                                value={st.value}
                                            >
                                                {st.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError
                                    message={editEventForm.errors.status}
                                />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="edit-ev-mode">
                                    Mode Undangan
                                </Label>
                                <Select
                                    value={editEventForm.data.invitation_mode}
                                    onValueChange={(value) =>
                                        editEventForm.setData(
                                            'invitation_mode',
                                            value as EventInvitationMode,
                                        )
                                    }
                                >
                                    <SelectTrigger id="edit-ev-mode">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="DIRECT">
                                            Langsung (Input / Impor Operator)
                                        </SelectItem>
                                        <SelectItem value="CONFIRMATION">
                                            Konfirmasi Mandiri (Link Instansi)
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError
                                    message={
                                        editEventForm.errors.invitation_mode
                                    }
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="edit-ev-max">
                                    Kuota Maksimal Peserta (Opsional)
                                </Label>
                                <Input
                                    id="edit-ev-max"
                                    type="number"
                                    min={1}
                                    max={100000}
                                    value={editEventForm.data.max_participants}
                                    onChange={(e) =>
                                        editEventForm.setData(
                                            'max_participants',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Kosongkan jika tanpa batas"
                                />
                                <InputError
                                    message={
                                        editEventForm.errors.max_participants
                                    }
                                />
                            </div>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="edit-ev-list-maker">
                                Pembuat Daftar (PDF Daftar Hadir)
                            </Label>
                            <Select
                                value={editEventForm.data.list_maker_id}
                                onValueChange={(value) =>
                                    editEventForm.setData(
                                        'list_maker_id',
                                        value,
                                    )
                                }
                            >
                                <SelectTrigger id="edit-ev-list-maker">
                                    <SelectValue placeholder="Pilih Operator Pembuat Daftar" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="none">
                                        Otomatis (Operator yang mencetak)
                                    </SelectItem>
                                    {operators.map((op) => (
                                        <SelectItem
                                            key={op.id}
                                            value={String(op.id)}
                                        >
                                            {op.full_name}
                                            {op.nip
                                                ? ` — NIP. ${op.nip}`
                                                : ''}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError
                                message={editEventForm.errors.list_maker_id}
                            />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="edit-ev-pdf-place">
                                    Tempat (PDF Daftar Hadir)
                                </Label>
                                <Input
                                    id="edit-ev-pdf-place"
                                    value={
                                        editEventForm.data.attendance_pdf_place
                                    }
                                    onChange={(e) =>
                                        editEventForm.setData(
                                            'attendance_pdf_place',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Contoh: Mataram"
                                    maxLength={120}
                                />
                                <InputError
                                    message={
                                        editEventForm.errors
                                            .attendance_pdf_place
                                    }
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="edit-ev-pdf-date">
                                    Tanggal (PDF Daftar Hadir)
                                </Label>
                                <Input
                                    id="edit-ev-pdf-date"
                                    type="date"
                                    value={
                                        editEventForm.data.attendance_pdf_date
                                    }
                                    onChange={(e) =>
                                        editEventForm.setData(
                                            'attendance_pdf_date',
                                            e.target.value,
                                        )
                                    }
                                />
                                <InputError
                                    message={
                                        editEventForm.errors.attendance_pdf_date
                                    }
                                />
                            </div>
                        </div>

                        <div className="space-y-2.5 rounded-lg border bg-muted/30 p-3">
                            <div className="flex items-start gap-2.5">
                                <Checkbox
                                    id="edit-ev-req-sig"
                                    checked={
                                        editEventForm.data.requires_signature
                                    }
                                    onCheckedChange={(checked) =>
                                        editEventForm.setData(
                                            'requires_signature',
                                            Boolean(checked),
                                        )
                                    }
                                />
                                <div className="grid gap-0.5 leading-tight">
                                    <Label
                                        htmlFor="edit-ev-req-sig"
                                        className="cursor-pointer text-sm font-medium"
                                    >
                                        Wajib Tanda Tangan Daftar Hadir (TTD)
                                    </Label>
                                    <p className="text-xs text-muted-foreground">
                                        Saat diaktifkan, peserta wajib
                                        membubuhkan tanda tangan saat check-in
                                        operator maupun saat presensi mandiri di
                                        gadget masing-masing.
                                    </p>
                                </div>
                            </div>

                            {editEventForm.data.invitation_mode ===
                                'CONFIRMATION' && (
                                <div className="flex items-start gap-2.5 border-t pt-2.5">
                                    <Checkbox
                                        id="edit-ev-lock-inst"
                                        checked={
                                            editEventForm.data.lock_institutions
                                        }
                                        onCheckedChange={(checked) =>
                                            editEventForm.setData(
                                                'lock_institutions',
                                                Boolean(checked),
                                            )
                                        }
                                    />
                                    <div className="grid gap-0.5 leading-tight">
                                        <Label
                                            htmlFor="edit-ev-lock-inst"
                                            className="cursor-pointer text-sm font-medium"
                                        >
                                            Kunci Daftar Instansi
                                        </Label>
                                        <p className="text-xs text-muted-foreground">
                                            Peserta konfirmasi hanya boleh
                                            memilih instansi yang terdaftar.
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditEventOpen(false)}
                                disabled={editEventForm.processing}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={editEventForm.processing}
                                className="bg-mayura-navy text-white hover:bg-mayura-navy/90 dark:bg-mayura-teal dark:hover:bg-teal-600"
                                data-test="save-edit-event-btn"
                            >
                                {editEventForm.processing
                                    ? 'Menyimpan...'
                                    : 'Simpan Perubahan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal QR Presensi Mandiri (Meja Registrasi) */}
            <Dialog
                open={selfCheckinQrOpen}
                onOpenChange={setSelfCheckinQrOpen}
            >
                <DialogContent
                    className="sm:max-w-md"
                    data-test="self-checkin-qr-dialog"
                >
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <QrCode className="size-5 text-mayura-teal" />
                            <span>QR Presensi Mandiri Pengunjung</span>
                        </DialogTitle>
                        <DialogDescription>
                            Tampilkan atau cetak QR Code ini di meja registrasi.
                            Peserta cukup memindai QR dengan kamera HP lalu
                            memasukkan kode reservasi masing-masing.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="flex flex-col items-center gap-4 py-2">
                        {event.self_checkin_qr_url && (
                            <div className="rounded-2xl border bg-white p-4 shadow-xs">
                                <img
                                    src={event.self_checkin_qr_url}
                                    alt={`QR Presensi Mandiri ${event.event_code}`}
                                    className="size-56 object-contain"
                                />
                            </div>
                        )}
                        <div className="w-full space-y-1 text-center">
                            <p className="text-sm font-semibold text-mayura-navy dark:text-white">
                                {event.title}
                            </p>
                            {event.self_checkin_url && (
                                <p className="rounded-md border bg-muted/40 px-2.5 py-1.5 font-mono text-xs break-all text-muted-foreground">
                                    {event.self_checkin_url}
                                </p>
                            )}
                        </div>
                    </div>

                    <DialogFooter className="flex-wrap gap-2 sm:justify-between">
                        {event.self_checkin_qr_url && (
                            <Button variant="outline" asChild>
                                <a
                                    href={`${event.self_checkin_qr_url}?format=png&download=1`}
                                >
                                    <Download className="mr-1.5 size-4" />
                                    Unduh PNG
                                </a>
                            </Button>
                        )}
                        <div className="flex gap-2">
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={handleCopySelfCheckinLink}
                            >
                                <Copy className="mr-1.5 size-4" />
                                {copiedSelfCheckinLink
                                    ? 'Disalin!'
                                    : 'Salin Link'}
                            </Button>
                            <Button
                                type="button"
                                onClick={() => setSelfCheckinQrOpen(false)}
                            >
                                Tutup
                            </Button>
                        </div>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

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
