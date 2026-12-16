import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    CalendarDays,
    CheckCircle2,
    FileCheck2,
    FileDown,
    FileText,
    FolderPlus,
    Pencil,
    Plus,
    QrCode,
    Search,
    Sparkles,
    Trash2,
    UserCheck,
} from 'lucide-react';
import { useState } from 'react';
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import InputError from '@/components/input-error';
import { PaginationBar } from '@/components/pagination-bar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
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
    destroy,
    index,
    invitationVisits,
    show,
    store,
    update,
} from '@/routes/events';
import type {
    EventInvitationMode,
    EventItem,
    EventOperatorOption,
    EventRequirementStage,
    EventStatus,
    PaginatedData,
    SatkerSummary,
    SelectOption,
    UnitSummary,
} from '@/types';

type Props = {
    events: PaginatedData<EventItem>;
    overview?: {
        totalEvents: number;
        activeEvents: number;
        completedEvents: number;
        pendingPostEventDocs: number;
    };
    filters: {
        search: string;
        status: string;
        event_date: string;
    };
    statuses: SelectOption[];
    requirementStages?: SelectOption[];
    satkers: Pick<SatkerSummary, 'id' | 'code' | 'name'>[];
    units: UnitSummary[];
    operators?: EventOperatorOption[];
    defaultSatkerId: number | null;
};

type RequirementDraft = {
    key: string;
    id: number | null;
    title: string;
    category: string;
    stage: EventRequirementStage;
    is_required: boolean;
    notes: string;
    external_url: string;
    file: File | null;
    files: File[];
    existing_filename: string | null;
    existing_files_count: number;
};

type InstitutionQuotaDraft = {
    key: string;
    id: number | null;
    institution_name: string;
    quota: string;
};

type EventFormState = {
    satker_id: string;
    title: string;
    description: string;
    event_date: string;
    start_time: string;
    end_time: string;
    location: string;
    unit_id: string;
    list_maker_id: string;
    attendance_pdf_place: string;
    attendance_pdf_date: string;
    max_participants: string;
    invitation_mode: EventInvitationMode;
    lock_institutions: boolean;
    requires_signature: boolean;
    institution_quotas: InstitutionQuotaDraft[];
    status: EventStatus;
    requirements: RequirementDraft[];
};

const PRESET_REQUIREMENTS: {
    title: string;
    category: string;
    stage: EventRequirementStage;
    is_required: boolean;
}[] = [
    {
        title: 'KAK Kegiatan',
        category: 'KAK',
        stage: 'PRE_EVENT',
        is_required: true,
    },
    {
        title: 'Undangan Resmi',
        category: 'UNDANGAN_RESMI',
        stage: 'PRE_EVENT',
        is_required: true,
    },
    {
        title: 'Notula Kegiatan',
        category: 'NOTULA',
        stage: 'POST_EVENT',
        is_required: true,
    },
    {
        title: 'Materi / Bahan Paparan',
        category: 'MATERI',
        stage: 'EXECUTION',
        is_required: false,
    },
    {
        title: 'Dokumentasi Foto / Laporan',
        category: 'DOKUMENTASI',
        stage: 'POST_EVENT',
        is_required: false,
    },
    {
        title: 'Surat Tugas / SK Panitia',
        category: 'SURAT_TUGAS',
        stage: 'PRE_EVENT',
        is_required: false,
    },
];

const DEFAULT_STAGE_OPTIONS: SelectOption[] = [
    { value: 'PRE_EVENT', label: 'Persiapan Event' },
    { value: 'EXECUTION', label: 'Pelaksanaan' },
    { value: 'POST_EVENT', label: 'Pasca Event (Selesai)' },
];

const makeDraftKey = () =>
    `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const buildDefaultRequirements = (): RequirementDraft[] =>
    PRESET_REQUIREMENTS.slice(0, 3).map((preset) => ({
        key: makeDraftKey(),
        id: null,
        title: preset.title,
        category: preset.category,
        stage: preset.stage,
        is_required: preset.is_required,
        notes: '',
        external_url: '',
        file: null,
        files: [],
        existing_filename: null,
        existing_files_count: 0,
    }));

const eventStatusVariant = (
    status: EventStatus,
): 'default' | 'secondary' | 'outline' | 'destructive' => {
    switch (status) {
        case 'ACTIVE':
            return 'default';
        case 'COMPLETED':
            return 'secondary';
        case 'DRAFT':
            return 'outline';
        case 'CANCELLED':
            return 'destructive';
    }
};

const eventStatusLabel = (status: EventStatus): string => {
    switch (status) {
        case 'ACTIVE':
            return 'Aktif';
        case 'COMPLETED':
            return 'Selesai';
        case 'DRAFT':
            return 'Draft';
        case 'CANCELLED':
            return 'Dibatalkan';
    }
};

export default function EventsIndex({
    events,
    overview,
    filters,
    statuses,
    requirementStages = DEFAULT_STAGE_OPTIONS,
    satkers,
    units,
    operators = [],
    defaultSatkerId,
}: Props) {
    const { auth, satkerContext } = usePage().props;
    const permissions = auth.user?.permissions ?? [];
    const isMultiSatker = satkerContext?.multiSatker ?? false;
    const isSuperAdmin = satkerContext?.isSuperAdmin ?? false;
    const showSatkerField = isMultiSatker && isSuperAdmin;
    const canCreate = permissions.includes('events.create');
    const canUpdate = permissions.includes('events.update');
    const canDelete = permissions.includes('events.delete');

    const [search, setSearch] = useState(filters.search);
    const [statusFilter, setStatusFilter] = useState(filters.status || 'all');
    const [eventDateFilter, setEventDateFilter] = useState(filters.event_date);

    const [modalOpen, setModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<EventItem | null>(null);
    const [deletingItem, setDeletingItem] = useState<EventItem | null>(null);
    const [processing, setProcessing] = useState(false);
    const [formErrors, setFormErrors] = useState<Record<string, string>>({});

    const fallbackSatkerId =
        defaultSatkerId ??
        auth.user?.satker_id ??
        (satkers.length > 0 ? satkers[0].id : null);

    const resolveDefaultListMakerId = (targetSatkerId: string): string => {
        const currentUserId = auth.user?.id;
        if (!currentUserId) return 'none';
        const match = operators.find(
            (op) =>
                op.id === currentUserId &&
                (!targetSatkerId ||
                    op.satker_id === null ||
                    String(op.satker_id) === targetSatkerId),
        );
        return match ? String(match.id) : 'none';
    };

    const createInitialFormState = (): EventFormState => {
        const initialSatkerId = fallbackSatkerId
            ? String(fallbackSatkerId)
            : '';

        return {
            satker_id: initialSatkerId,
            title: '',
            description: '',
            event_date: new Date().toISOString().slice(0, 10),
            start_time: '09:00',
            end_time: '12:00',
            location: '',
            unit_id: 'none',
            list_maker_id: resolveDefaultListMakerId(initialSatkerId),
            attendance_pdf_place: '',
            attendance_pdf_date: '',
            max_participants: '',
            invitation_mode: 'DIRECT',
            lock_institutions: true,
            requires_signature: true,
            institution_quotas: [],
            status: 'ACTIVE',
            requirements: buildDefaultRequirements(),
        };
    };

    const [formData, setFormData] = useState<EventFormState>(
        createInitialFormState,
    );

    const filteredUnits = units.filter(
        (u) =>
            !formData.satker_id || String(u.satker_id) === formData.satker_id,
    );

    const filteredOperators = operators.filter(
        (op) =>
            !formData.satker_id ||
            op.satker_id === null ||
            String(op.satker_id) === formData.satker_id,
    );

    const applyFilters = (overrides?: {
        search?: string;
        status?: string;
        event_date?: string;
    }) => {
        const next = {
            search: overrides?.search ?? search,
            status: overrides?.status ?? statusFilter,
            event_date: overrides?.event_date ?? eventDateFilter,
        };

        router.get(
            index.url({
                query: {
                    search: next.search || undefined,
                    status: next.status !== 'all' ? next.status : undefined,
                    event_date: next.event_date || undefined,
                },
            }),
            {},
            { preserveState: true, replace: true },
        );
    };

    const openCreate = () => {
        setEditingItem(null);
        setFormData(createInitialFormState());
        setFormErrors({});
        setModalOpen(true);
    };

    const openEdit = (item: EventItem) => {
        setEditingItem(item);
        const mappedRequirements: RequirementDraft[] = (
            item.requirements ?? []
        ).map((req) => ({
            key: `req-${req.id}`,
            id: req.id,
            title: req.title,
            category: req.category,
            stage: req.stage,
            is_required: req.is_required,
            notes: req.notes ?? '',
            external_url: req.external_url ?? '',
            file: null,
            files: [],
            existing_filename: req.original_filename,
            existing_files_count: req.files?.length ?? 0,
        }));

        setFormData({
            satker_id: String(item.satker_id),
            title: item.title,
            description: item.description ?? '',
            event_date: item.event_date,
            start_time: item.start_time,
            end_time: item.end_time ?? '',
            location: item.location,
            unit_id: item.unit_id ? String(item.unit_id) : 'none',
            list_maker_id: item.list_maker_id
                ? String(item.list_maker_id)
                : 'none',
            attendance_pdf_place: item.attendance_pdf_place ?? '',
            attendance_pdf_date: item.attendance_pdf_date ?? '',
            max_participants:
                item.max_participants !== null &&
                item.max_participants !== undefined
                    ? String(item.max_participants)
                    : '',
            invitation_mode: item.invitation_mode ?? 'DIRECT',
            lock_institutions: item.lock_institutions ?? true,
        requires_signature: item.requires_signature ?? true,
            institution_quotas: (item.institution_quotas ?? []).map((q) => ({
                key: `iq-${q.id}`,
                id: q.id,
                institution_name: q.institution_name,
                quota: String(q.quota),
            })),
            status: item.status,
            requirements: mappedRequirements,
        });
        setFormErrors({});
        setModalOpen(true);
    };

    const addPresetRequirement = (preset: (typeof PRESET_REQUIREMENTS)[0]) => {
        setFormData((prev) => {
            const exists = prev.requirements.some(
                (req) =>
                    req.title.trim().toLowerCase() ===
                    preset.title.trim().toLowerCase(),
            );
            if (exists) {
                return prev;
            }

            return {
                ...prev,
                requirements: [
                    ...prev.requirements,
                    {
                        key: makeDraftKey(),
                        id: null,
                        title: preset.title,
                        category: preset.category,
                        stage: preset.stage,
                        is_required: preset.is_required,
                        notes: '',
                        external_url: '',
                        file: null,
                        files: [],
                        existing_filename: null,
                        existing_files_count: 0,
                    },
                ],
            };
        });
    };

    const addCustomRequirement = () => {
        setFormData((prev) => ({
            ...prev,
            requirements: [
                ...prev.requirements,
                {
                    key: makeDraftKey(),
                    id: null,
                    title: '',
                    category: 'CUSTOM',
                    stage: 'PRE_EVENT',
                    is_required: true,
                    notes: '',
                    external_url: '',
                    file: null,
                    files: [],
                    existing_filename: null,
                    existing_files_count: 0,
                },
            ],
        }));
    };

    const updateRequirementField = <K extends keyof RequirementDraft>(
        key: string,
        field: K,
        value: RequirementDraft[K],
    ) => {
        setFormData((prev) => ({
            ...prev,
            requirements: prev.requirements.map((item) =>
                item.key === key ? { ...item, [field]: value } : item,
            ),
        }));
    };

    const removeRequirement = (key: string) => {
        setFormData((prev) => ({
            ...prev,
            requirements: prev.requirements.filter((item) => item.key !== key),
        }));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setProcessing(true);
        setFormErrors({});

        const fd = new FormData();
        if (editingItem) {
            fd.append('_method', 'put');
        }
        if (formData.satker_id) {
            fd.append('satker_id', formData.satker_id);
        }
        fd.append('title', formData.title);
        fd.append('description', formData.description);
        fd.append('event_date', formData.event_date);
        fd.append('start_time', formData.start_time);
        if (formData.end_time) {
            fd.append('end_time', formData.end_time);
        }
        fd.append('location', formData.location);
        if (formData.unit_id !== 'none') {
            fd.append('unit_id', formData.unit_id);
        }
        fd.append(
            'list_maker_id',
            formData.list_maker_id !== 'none' ? formData.list_maker_id : '',
        );
        fd.append(
            'attendance_pdf_place',
            formData.attendance_pdf_place.trim(),
        );
        fd.append('attendance_pdf_date', formData.attendance_pdf_date);
        if (formData.max_participants.trim() !== '') {
            fd.append('max_participants', formData.max_participants.trim());
        }
        fd.append('invitation_mode', formData.invitation_mode);
        fd.append('lock_institutions', formData.lock_institutions ? '1' : '0');
        fd.append(
            'requires_signature',
            formData.requires_signature ? '1' : '0',
        );
        fd.append('status', formData.status);

        formData.institution_quotas.forEach((q, idx) => {
            if (q.institution_name.trim() === '') return;
            if (q.id !== null) {
                fd.append(`institution_quotas[${idx}][id]`, String(q.id));
            }
            fd.append(
                `institution_quotas[${idx}][institution_name]`,
                q.institution_name.trim(),
            );
            fd.append(
                `institution_quotas[${idx}][quota]`,
                String(Math.max(1, Number(q.quota) || 1)),
            );
        });

        formData.requirements.forEach((req, idx) => {
            if (req.id !== null) {
                fd.append(`requirements[${idx}][id]`, String(req.id));
            }
            fd.append(`requirements[${idx}][title]`, req.title);
            fd.append(`requirements[${idx}][category]`, req.category);
            fd.append(`requirements[${idx}][stage]`, req.stage);
            fd.append(
                `requirements[${idx}][is_required]`,
                req.is_required ? '1' : '0',
            );
            fd.append(`requirements[${idx}][notes]`, req.notes);

            const allowFileNow =
                req.stage !== 'POST_EVENT' || formData.status === 'COMPLETED';
            if (allowFileNow) {
                if (req.external_url.trim() !== '') {
                    fd.append(
                        `requirements[${idx}][external_url]`,
                        req.external_url.trim(),
                    );
                }
                if (req.file) {
                    fd.append(`requirements[${idx}][file]`, req.file);
                }
                req.files.forEach((file) => {
                    fd.append(`requirements[${idx}][files][]`, file);
                });
            }
        });

        const targetUrl = editingItem
            ? update.url(editingItem.id)
            : store.url();

        router.post(targetUrl, fd, {
            forceFormData: true,
            preserveScroll: true,
            onError: (errors) => {
                setFormErrors(errors);
            },
            onSuccess: () => {
                setModalOpen(false);
            },
            onFinish: () => {
                setProcessing(false);
            },
        });
    };

    const stats = overview ?? {
        totalEvents: events.total,
        activeEvents: events.data.filter((e) => e.status === 'ACTIVE').length,
        completedEvents: events.data.filter((e) => e.status === 'COMPLETED')
            .length,
        pendingPostEventDocs: 0,
    };

    return (
        <>
            <Head title="Agenda & Undangan Kegiatan" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-mayura-navy dark:text-white">
                            <CalendarDays className="size-6 text-mayura-teal" />
                            <span>Agenda &amp; Undangan Kegiatan</span>
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Kelola agenda kegiatan, dokumen kelengkapan dinamis
                            (KAK, undangan resmi, notula), daftar undangan
                            QR/WA, serta scan kehadiran per event.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" asChild>
                            <Link href={invitationVisits()}>
                                <UserCheck className="mr-1.5 size-4 text-mayura-gold" />
                                Kunjungan Undangan
                            </Link>
                        </Button>
                        {canCreate && (
                            <Button
                                onClick={openCreate}
                                className="bg-mayura-navy text-white hover:bg-mayura-navy/90 dark:bg-mayura-teal dark:hover:bg-teal-600"
                                data-test="add-event-btn"
                            >
                                <Plus className="mr-1.5 size-4" />
                                Buat Event Baru
                            </Button>
                        )}
                    </div>
                </div>

                {/* Ringkasan KPI */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card className="border-mayura-navy/15">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                                Total Kegiatan
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-2xl font-bold text-mayura-navy dark:text-white">
                            {stats.totalEvents}
                        </CardContent>
                    </Card>
                    <Card className="border-emerald-200/80 dark:border-emerald-900/60">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                                Event Aktif (Buka Scan)
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                            {stats.activeEvents}
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                                Event Selesai
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-2xl font-bold text-slate-700 dark:text-slate-200">
                            {stats.completedEvents}
                        </CardContent>
                    </Card>
                    <Card
                        className={
                            stats.pendingPostEventDocs > 0
                                ? 'border-amber-300 bg-amber-50/40 dark:border-amber-800 dark:bg-amber-950/20'
                                : ''
                        }
                    >
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                                Notula / Dok. Selesai Tertunda
                            </CardTitle>
                        </CardHeader>
                        <CardContent
                            className={`text-2xl font-bold ${
                                stats.pendingPostEventDocs > 0
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                        >
                            {stats.pendingPostEventDocs}
                        </CardContent>
                    </Card>
                </div>

                {/* Filter Bar */}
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
                                    placeholder="Cari kode event, judul, atau lokasi..."
                                    className="pl-9"
                                />
                            </div>
                            <Select
                                value={statusFilter}
                                onValueChange={(value) => {
                                    setStatusFilter(value);
                                    applyFilters({ status: value });
                                }}
                            >
                                <SelectTrigger className="w-full sm:w-44">
                                    <SelectValue placeholder="Status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        Semua Status
                                    </SelectItem>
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
                            <Input
                                type="date"
                                value={eventDateFilter}
                                onChange={(e) => {
                                    setEventDateFilter(e.target.value);
                                    applyFilters({
                                        event_date: e.target.value,
                                    });
                                }}
                                className="w-full sm:w-44"
                            />
                            <Button type="submit" variant="secondary">
                                Cari
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                {/* Tabel Daftar Kegiatan */}
                <Card>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b bg-muted/50 text-xs text-muted-foreground uppercase">
                                <tr>
                                    <th className="px-4 py-3">Kode Event</th>
                                    <th className="px-4 py-3">
                                        Judul &amp; Lokasi
                                    </th>
                                    <th className="px-4 py-3">
                                        Tanggal &amp; Jam
                                    </th>
                                    {showSatkerField && (
                                        <th className="px-4 py-3">Satker</th>
                                    )}
                                    <th className="px-4 py-3">
                                        Kelengkapan Dok.
                                    </th>
                                    <th className="px-4 py-3">Kehadiran</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">
                                        Aksi
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {events.data.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={showSatkerField ? 8 : 7}
                                            className="px-4 py-8 text-center text-muted-foreground"
                                        >
                                            Belum ada agenda event yang sesuai.
                                        </td>
                                    </tr>
                                ) : (
                                    events.data.map((item) => {
                                        const reqTotal =
                                            item.requirements_total ?? 0;
                                        const reqUploaded =
                                            item.requirements_uploaded ?? 0;
                                        const postPending =
                                            item.post_event_pending_count ?? 0;
                                        const docsComplete =
                                            reqTotal > 0 &&
                                            reqUploaded >= reqTotal;

                                        return (
                                            <tr
                                                key={item.id}
                                                className="hover:bg-muted/30"
                                            >
                                                <td className="px-4 py-3 font-mono text-xs font-semibold">
                                                    {item.event_code}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <Link
                                                        href={show(item.id)}
                                                        className="font-medium text-mayura-navy hover:underline dark:text-white"
                                                    >
                                                        {item.title}
                                                    </Link>
                                                    <div className="text-xs text-muted-foreground">
                                                        {item.location}
                                                        {item.unit
                                                            ? ` · ${item.unit.code}`
                                                            : ''}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-xs">
                                                    <div className="font-medium">
                                                        {item.event_date}
                                                    </div>
                                                    <div className="text-muted-foreground">
                                                        {item.start_time}
                                                        {item.end_time
                                                            ? ` - ${item.end_time}`
                                                            : ''}{' '}
                                                        WITA
                                                    </div>
                                                </td>
                                                {showSatkerField && (
                                                    <td className="px-4 py-3 text-xs text-muted-foreground">
                                                        {item.satker
                                                            ? `${item.satker.code} · ${item.satker.name}`
                                                            : '—'}
                                                    </td>
                                                )}
                                                <td className="px-4 py-3 text-xs">
                                                    {reqTotal === 0 ? (
                                                        <span className="text-muted-foreground">
                                                            Belum diatur
                                                        </span>
                                                    ) : (
                                                        <div className="space-y-1">
                                                            <Badge
                                                                variant={
                                                                    docsComplete
                                                                        ? 'default'
                                                                        : 'outline'
                                                                }
                                                                className={
                                                                    docsComplete
                                                                        ? 'bg-emerald-600 text-white'
                                                                        : ''
                                                                }
                                                            >
                                                                {docsComplete ? (
                                                                    <CheckCircle2 className="mr-1 size-3" />
                                                                ) : (
                                                                    <FileText className="mr-1 size-3" />
                                                                )}
                                                                {reqUploaded}/
                                                                {reqTotal} dok
                                                            </Badge>
                                                            {item.status ===
                                                                'COMPLETED' &&
                                                                postPending >
                                                                    0 && (
                                                                    <div className="flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                                                                        <AlertTriangle className="size-3" />
                                                                        <span>
                                                                            {
                                                                                postPending
                                                                            }{' '}
                                                                            dok.
                                                                            selesai
                                                                            belum
                                                                            diunggah
                                                                        </span>
                                                                    </div>
                                                                )}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-xs">
                                                    <span className="font-semibold">
                                                        {item.attended_count ??
                                                            0}
                                                    </span>{' '}
                                                    /{' '}
                                                    {item.invitations_count ??
                                                        0}{' '}
                                                    hadir
                                                </td>
                                                <td className="px-4 py-3">
                                                    <Badge
                                                        variant={eventStatusVariant(
                                                            item.status,
                                                        )}
                                                    >
                                                        {eventStatusLabel(
                                                            item.status,
                                                        )}
                                                    </Badge>
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <div className="flex justify-end gap-1">
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            asChild
                                                        >
                                                            <Link
                                                                href={show(
                                                                    item.id,
                                                                )}
                                                            >
                                                                <QrCode className="mr-1.5 size-3.5 text-mayura-teal" />
                                                                Kelola &amp;
                                                                Scan
                                                            </Link>
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            asChild
                                                            title="Cetak PDF Daftar Hadir"
                                                        >
                                                            <a
                                                                href={attendancePdf.url(
                                                                    item.id,
                                                                )}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                            >
                                                                <FileDown className="size-4" />
                                                            </a>
                                                        </Button>
                                                        {canUpdate && (
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                onClick={() =>
                                                                    openEdit(
                                                                        item,
                                                                    )
                                                                }
                                                                title="Edit Event & Dokumen"
                                                            >
                                                                <Pencil className="size-4" />
                                                            </Button>
                                                        )}
                                                        {canDelete && (
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                onClick={() =>
                                                                    setDeletingItem(
                                                                        item,
                                                                    )
                                                                }
                                                                title="Hapus Event"
                                                            >
                                                                <Trash2 className="size-4 text-destructive" />
                                                            </Button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                    <PaginationBar data={events} />
                </Card>
            </div>

            {/* Modal Tambah / Edit Event dengan Kebutuhan Dokumen Dinamis */}
            <Dialog open={modalOpen} onOpenChange={setModalOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <CalendarDays className="size-5 text-mayura-teal" />
                            <span>
                                {editingItem
                                    ? `Edit Event — ${editingItem.event_code}`
                                    : 'Buat Event / Kegiatan Baru'}
                            </span>
                        </DialogTitle>
                        <DialogDescription>
                            Atur detail kegiatan serta daftar kebutuhan dokumen
                            dinamis (KAK, undangan resmi, notula kegiatan saat
                            selesai, dll.).
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-5">
                        {/* Bagian 1: Informasi Kegiatan */}
                        <div className="space-y-4 rounded-xl border bg-muted/20 p-4">
                            <p className="text-xs font-semibold tracking-wide text-mayura-navy uppercase dark:text-teal-300">
                                1. Informasi Kegiatan
                            </p>

                            {showSatkerField && !editingItem && (
                                <div className="grid gap-2">
                                    <Label htmlFor="ev-satker">Satker</Label>
                                    <Select
                                        value={formData.satker_id}
                                        onValueChange={(value) =>
                                            setFormData((prev) => ({
                                                ...prev,
                                                satker_id: value,
                                                unit_id: 'none',
                                                list_maker_id:
                                                    resolveDefaultListMakerId(
                                                        value,
                                                    ),
                                            }))
                                        }
                                    >
                                        <SelectTrigger id="ev-satker">
                                            <SelectValue placeholder="Pilih Satker" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {satkers.map((satker) => (
                                                <SelectItem
                                                    key={satker.id}
                                                    value={String(satker.id)}
                                                >
                                                    {satker.code} —{' '}
                                                    {satker.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError
                                        message={formErrors.satker_id}
                                    />
                                </div>
                            )}

                            <div className="grid gap-2">
                                <Label htmlFor="ev-title">
                                    Judul Kegiatan *
                                </Label>
                                <Input
                                    id="ev-title"
                                    value={formData.title}
                                    onChange={(e) =>
                                        setFormData((prev) => ({
                                            ...prev,
                                            title: e.target.value,
                                        }))
                                    }
                                    placeholder="FGD Publikasi Mataram Dalam Angka 2026"
                                    maxLength={200}
                                    required
                                />
                                <InputError message={formErrors.title} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="ev-description">
                                    Deskripsi / Ringkasan Kegiatan (Opsional)
                                </Label>
                                <textarea
                                    id="ev-description"
                                    rows={2}
                                    value={formData.description}
                                    onChange={(e) =>
                                        setFormData((prev) => ({
                                            ...prev,
                                            description: e.target.value,
                                        }))
                                    }
                                    placeholder="Tujuan kegiatan, sasaran peserta, atau agenda singkat..."
                                    maxLength={2000}
                                    className="flex min-h-[68px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
                                />
                                <InputError message={formErrors.description} />
                            </div>

                            <div className="grid gap-4 sm:grid-cols-3">
                                <div className="grid gap-2">
                                    <Label htmlFor="ev-date">Tanggal *</Label>
                                    <Input
                                        id="ev-date"
                                        type="date"
                                        value={formData.event_date}
                                        onChange={(e) =>
                                            setFormData((prev) => ({
                                                ...prev,
                                                event_date: e.target.value,
                                            }))
                                        }
                                        required
                                    />
                                    <InputError
                                        message={formErrors.event_date}
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="ev-start">
                                        Jam Mulai *
                                    </Label>
                                    <Input
                                        id="ev-start"
                                        type="time"
                                        value={formData.start_time}
                                        onChange={(e) =>
                                            setFormData((prev) => ({
                                                ...prev,
                                                start_time: e.target.value,
                                            }))
                                        }
                                        required
                                    />
                                    <InputError
                                        message={formErrors.start_time}
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="ev-end">Jam Selesai</Label>
                                    <Input
                                        id="ev-end"
                                        type="time"
                                        value={formData.end_time}
                                        onChange={(e) =>
                                            setFormData((prev) => ({
                                                ...prev,
                                                end_time: e.target.value,
                                            }))
                                        }
                                    />
                                    <InputError message={formErrors.end_time} />
                                </div>
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="ev-location">Lokasi *</Label>
                                <Input
                                    id="ev-location"
                                    value={formData.location}
                                    onChange={(e) =>
                                        setFormData((prev) => ({
                                            ...prev,
                                            location: e.target.value,
                                        }))
                                    }
                                    placeholder="Aula Lt. 2 BPS Kota Mataram"
                                    maxLength={150}
                                    required
                                />
                                <InputError message={formErrors.location} />
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="ev-unit">
                                        Unit Penyelenggara
                                    </Label>
                                    <Select
                                        value={formData.unit_id}
                                        onValueChange={(value) =>
                                            setFormData((prev) => ({
                                                ...prev,
                                                unit_id: value,
                                            }))
                                        }
                                    >
                                        <SelectTrigger id="ev-unit">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">
                                                Lintas Unit / Kantor
                                            </SelectItem>
                                            {filteredUnits.map((unit) => (
                                                <SelectItem
                                                    key={unit.id}
                                                    value={String(unit.id)}
                                                >
                                                    {unit.code} — {unit.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={formErrors.unit_id} />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="ev-status">
                                        Status Event
                                    </Label>
                                    <Select
                                        value={formData.status}
                                        onValueChange={(value) =>
                                            setFormData((prev) => ({
                                                ...prev,
                                                status: value as EventStatus,
                                            }))
                                        }
                                    >
                                        <SelectTrigger id="ev-status">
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
                                    <InputError message={formErrors.status} />
                                </div>
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="ev-list-maker">
                                    Pembuat Daftar (PDF Daftar Hadir)
                                </Label>
                                <Select
                                    value={formData.list_maker_id}
                                    onValueChange={(value) =>
                                        setFormData((prev) => ({
                                            ...prev,
                                            list_maker_id: value,
                                        }))
                                    }
                                >
                                    <SelectTrigger
                                        id="ev-list-maker"
                                        data-test="select-event-list-maker"
                                    >
                                        <SelectValue placeholder="Pilih Operator Pembuat Daftar" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">
                                            Otomatis (Operator yang mencetak)
                                        </SelectItem>
                                        {filteredOperators.map((op) => (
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
                                <p className="text-xs text-muted-foreground">
                                    Nama dan NIP operator terpilih akan
                                    ditampilkan pada bagian tanda tangan Pembuat
                                    Daftar di PDF Daftar Hadir.
                                </p>
                                <InputError
                                    message={formErrors.list_maker_id}
                                />
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="ev-pdf-place">
                                        Tempat (PDF Daftar Hadir)
                                    </Label>
                                    <Input
                                        id="ev-pdf-place"
                                        value={formData.attendance_pdf_place}
                                        onChange={(e) =>
                                            setFormData((prev) => ({
                                                ...prev,
                                                attendance_pdf_place:
                                                    e.target.value,
                                            }))
                                        }
                                        placeholder="Contoh: Mataram"
                                        maxLength={120}
                                        data-test="input-event-pdf-place"
                                    />
                                    <InputError
                                        message={
                                            formErrors.attendance_pdf_place
                                        }
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="ev-pdf-date">
                                        Tanggal (PDF Daftar Hadir)
                                    </Label>
                                    <Input
                                        id="ev-pdf-date"
                                        type="date"
                                        value={formData.attendance_pdf_date}
                                        onChange={(e) =>
                                            setFormData((prev) => ({
                                                ...prev,
                                                attendance_pdf_date:
                                                    e.target.value,
                                            }))
                                        }
                                        data-test="input-event-pdf-date"
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        Kosongkan untuk mengikuti tanggal
                                        kegiatan. Contoh tampil: Mataram, 16
                                        Desember 2026.
                                    </p>
                                    <InputError
                                        message={formErrors.attendance_pdf_date}
                                    />
                                </div>
                            </div>

                            {/* Pengaturan Kuota Peserta & Tipe Undangan */}
                            <div className="space-y-3 rounded-xl border bg-muted/25 p-3.5">
                                <p className="text-xs font-semibold tracking-wide text-mayura-navy uppercase dark:text-teal-300">
                                    Kuota Peserta &amp; Tipe Undangan
                                </p>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="ev-max-participants">
                                            Jumlah Maksimal Peserta Undangan
                                        </Label>
                                        <Input
                                            id="ev-max-participants"
                                            type="number"
                                            min={1}
                                            value={formData.max_participants}
                                            onChange={(e) =>
                                                setFormData((prev) => ({
                                                    ...prev,
                                                    max_participants:
                                                        e.target.value,
                                                }))
                                            }
                                            placeholder="Kosongkan jika tidak dibatasi"
                                            data-test="input-event-max-participants"
                                        />
                                        <InputError
                                            message={
                                                formErrors.max_participants
                                            }
                                        />
                                    </div>

                                    <div className="grid gap-1.5">
                                        <Label htmlFor="ev-invitation-mode">
                                            Tipe Undangan
                                        </Label>
                                        <Select
                                            value={formData.invitation_mode}
                                            onValueChange={(value) =>
                                                setFormData((prev) => ({
                                                    ...prev,
                                                    invitation_mode:
                                                        value as EventInvitationMode,
                                                }))
                                            }
                                        >
                                            <SelectTrigger
                                                id="ev-invitation-mode"
                                                data-test="select-invitation-mode"
                                            >
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="DIRECT">
                                                    Tanpa Perlu Konfirmasi
                                                </SelectItem>
                                                <SelectItem value="CONFIRMATION">
                                                    Butuh Konfirmasi Kehadiran
                                                </SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <InputError
                                            message={formErrors.invitation_mode}
                                        />
                                    </div>
                                </div>

                                <div className="border-t pt-3">
                                    <label className="flex items-start gap-2.5 text-xs">
                                        <Checkbox
                                            checked={
                                                formData.requires_signature
                                            }
                                            onCheckedChange={(checked) =>
                                                setFormData((prev) => ({
                                                    ...prev,
                                                    requires_signature:
                                                        checked === true,
                                                }))
                                            }
                                            data-test="event-requires-signature-checkbox"
                                        />
                                        <span>
                                            <strong>
                                                Perlu Tanda Tangan (TTD) saat
                                                Kehadiran
                                            </strong>{' '}
                                            — jika dicentang, peserta diminta
                                            membubuhkan TTD saat scan/check-in.
                                            Hilangkan centang jika kehadiran
                                            cukup dengan scan tanpa TTD.
                                        </span>
                                    </label>
                                </div>

                                {formData.invitation_mode ===
                                    'CONFIRMATION' && (
                                    <div className="space-y-3 border-t pt-3">
                                        <label className="flex items-center gap-2 text-xs">
                                            <Checkbox
                                                checked={
                                                    formData.lock_institutions
                                                }
                                                onCheckedChange={(checked) =>
                                                    setFormData((prev) => ({
                                                        ...prev,
                                                        lock_institutions:
                                                            checked === true,
                                                    }))
                                                }
                                            />
                                            <span>
                                                <strong>
                                                    Kunci Daftar Instansi
                                                </strong>{' '}
                                                — peserta hanya dapat memilih
                                                instansi di bawah sesuai
                                                kuotanya (bisa dibuka nanti di
                                                halaman detail event).
                                            </span>
                                        </label>

                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-medium">
                                                    Kuota Undangan per Instansi
                                                </span>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    className="h-7 px-2 text-xs"
                                                    onClick={() =>
                                                        setFormData((prev) => ({
                                                            ...prev,
                                                            institution_quotas:
                                                                [
                                                                    ...prev.institution_quotas,
                                                                    {
                                                                        key: makeDraftKey(),
                                                                        id: null,
                                                                        institution_name:
                                                                            '',
                                                                        quota: '2',
                                                                    },
                                                                ],
                                                        }))
                                                    }
                                                >
                                                    <Plus className="mr-1 size-3" />
                                                    Tambah Instansi
                                                </Button>
                                            </div>

                                            {formData.institution_quotas
                                                .length === 0 ? (
                                                <p className="text-xs text-muted-foreground">
                                                    Tambahkan daftar instansi
                                                    dan jumlah kuota masing-masing
                                                    (bisa juga ditambahkan nanti
                                                    di halaman detail event).
                                                </p>
                                            ) : (
                                                <div className="space-y-1.5">
                                                    {formData.institution_quotas.map(
                                                        (q) => (
                                                            <div
                                                                key={q.key}
                                                                className="flex items-center gap-2"
                                                            >
                                                                <Input
                                                                    value={
                                                                        q.institution_name
                                                                    }
                                                                    onChange={(
                                                                        e,
                                                                    ) =>
                                                                        setFormData(
                                                                            (
                                                                                prev,
                                                                            ) => ({
                                                                                ...prev,
                                                                                institution_quotas:
                                                                                    prev.institution_quotas.map(
                                                                                        (
                                                                                            item,
                                                                                        ) =>
                                                                                            item.key ===
                                                                                            q.key
                                                                                                ? {
                                                                                                      ...item,
                                                                                                      institution_name:
                                                                                                          e
                                                                                                              .target
                                                                                                              .value,
                                                                                                  }
                                                                                                : item,
                                                                                    ),
                                                                            }),
                                                                        )
                                                                    }
                                                                    placeholder="Nama Instansi / OPD"
                                                                    className="h-8 flex-1 text-xs"
                                                                />
                                                                <Input
                                                                    type="number"
                                                                    min={1}
                                                                    value={
                                                                        q.quota
                                                                    }
                                                                    onChange={(
                                                                        e,
                                                                    ) =>
                                                                        setFormData(
                                                                            (
                                                                                prev,
                                                                            ) => ({
                                                                                ...prev,
                                                                                institution_quotas:
                                                                                    prev.institution_quotas.map(
                                                                                        (
                                                                                            item,
                                                                                        ) =>
                                                                                            item.key ===
                                                                                            q.key
                                                                                                ? {
                                                                                                      ...item,
                                                                                                      quota: e
                                                                                                          .target
                                                                                                          .value,
                                                                                                  }
                                                                                                : item,
                                                                                    ),
                                                                            }),
                                                                        )
                                                                    }
                                                                    className="h-8 w-20 font-mono text-xs"
                                                                    title="Kuota peserta"
                                                                />
                                                                <Button
                                                                    type="button"
                                                                    size="icon"
                                                                    variant="ghost"
                                                                    className="size-8 text-destructive"
                                                                    onClick={() =>
                                                                        setFormData(
                                                                            (
                                                                                prev,
                                                                            ) => ({
                                                                                ...prev,
                                                                                institution_quotas:
                                                                                    prev.institution_quotas.filter(
                                                                                        (
                                                                                            item,
                                                                                        ) =>
                                                                                            item.key !==
                                                                                            q.key,
                                                                                    ),
                                                                            }),
                                                                        )
                                                                    }
                                                                >
                                                                    <Trash2 className="size-3.5" />
                                                                </Button>
                                                            </div>
                                                        ),
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Bagian 2: Kelengkapan & Dokumen Event (Dinamis) */}
                        <div className="space-y-3 rounded-xl border border-mayura-teal/30 bg-teal-50/25 p-4 dark:bg-teal-950/15">
                            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                                <div>
                                    <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-mayura-navy uppercase dark:text-teal-300">
                                        <FileCheck2 className="size-4 text-mayura-teal" />
                                        <span>
                                            2. Kebutuhan Dokumen Event (Dinamis)
                                        </span>
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        Sesuaikan kebutuhan dokumen tiap event.
                                        Dokumen tahap{' '}
                                        <strong>Pasca Event</strong> (misal
                                        Notula) diunggah saat event dinyatakan
                                        selesai.
                                    </p>
                                </div>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={addCustomRequirement}
                                    data-test="add-custom-requirement-btn"
                                >
                                    <FolderPlus className="mr-1.5 size-3.5" />
                                    Tambah Kustom
                                </Button>
                            </div>

                            {/* Quick-add preset chips */}
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                                    <Sparkles className="size-3 text-mayura-gold" />
                                    Tambah cepat:
                                </span>
                                {PRESET_REQUIREMENTS.map((preset) => {
                                    const alreadyAdded =
                                        formData.requirements.some(
                                            (r) =>
                                                r.title.trim().toLowerCase() ===
                                                preset.title
                                                    .trim()
                                                    .toLowerCase(),
                                        );

                                    return (
                                        <Button
                                            key={preset.category}
                                            type="button"
                                            size="sm"
                                            variant={
                                                alreadyAdded
                                                    ? 'secondary'
                                                    : 'outline'
                                            }
                                            className="h-7 px-2 text-xs"
                                            disabled={alreadyAdded}
                                            onClick={() =>
                                                addPresetRequirement(preset)
                                            }
                                        >
                                            + {preset.title}
                                        </Button>
                                    );
                                })}
                            </div>

                            {/* Daftar dinamis kebutuhan */}
                            {formData.requirements.length === 0 ? (
                                <div className="rounded-lg border border-dashed bg-background/60 p-4 text-center text-xs text-muted-foreground">
                                    Belum ada kebutuhan dokumen ditambahkan.
                                    Klik tombol tambah cepat di atas atau{' '}
                                    <strong>Tambah Kustom</strong>.
                                </div>
                            ) : (
                                <div className="space-y-2.5">
                                    {formData.requirements.map((req, idx) => {
                                        const isPostEventLocked =
                                            req.stage === 'POST_EVENT' &&
                                            formData.status !== 'COMPLETED';
                                        const isDocRow =
                                            req.category === 'DOKUMENTASI' ||
                                            req.title
                                                .toLowerCase()
                                                .includes('dokumentasi') ||
                                            req.title
                                                .toLowerCase()
                                                .includes('foto');
                                        const isMaterialRow =
                                            req.category === 'MATERI' ||
                                            req.title
                                                .toLowerCase()
                                                .includes('materi') ||
                                            req.title
                                                .toLowerCase()
                                                .includes('paparan');
                                        const isFlexibleRow =
                                            isDocRow || isMaterialRow;

                                        return (
                                            <div
                                                key={req.key}
                                                className="space-y-2.5 rounded-lg border bg-background p-3 shadow-2xs"
                                                data-test={`requirement-row-${idx}`}
                                            >
                                                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                                    <Input
                                                        value={req.title}
                                                        onChange={(e) =>
                                                            updateRequirementField(
                                                                req.key,
                                                                'title',
                                                                e.target.value,
                                                            )
                                                        }
                                                        placeholder="Nama dokumen/kebutuhan (mis. KAK, Undangan Resmi, Notula)"
                                                        className="flex-1"
                                                        required
                                                    />
                                                    <Select
                                                        value={req.stage}
                                                        onValueChange={(val) =>
                                                            updateRequirementField(
                                                                req.key,
                                                                'stage',
                                                                val as EventRequirementStage,
                                                            )
                                                        }
                                                    >
                                                        <SelectTrigger className="w-full sm:w-48">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {requirementStages.map(
                                                                (st) => (
                                                                    <SelectItem
                                                                        key={
                                                                            st.value
                                                                        }
                                                                        value={
                                                                            st.value
                                                                        }
                                                                    >
                                                                        {
                                                                            st.label
                                                                        }
                                                                    </SelectItem>
                                                                ),
                                                            )}
                                                        </SelectContent>
                                                    </Select>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        className="shrink-0 text-destructive"
                                                        onClick={() =>
                                                            removeRequirement(
                                                                req.key,
                                                            )
                                                        }
                                                        title="Hapus kebutuhan"
                                                    >
                                                        <Trash2 className="size-4" />
                                                    </Button>
                                                </div>

                                                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                                                    <label className="flex items-center gap-2 text-xs text-muted-foreground">
                                                        <Checkbox
                                                            checked={
                                                                req.is_required
                                                            }
                                                            onCheckedChange={(
                                                                checked,
                                                            ) =>
                                                                updateRequirementField(
                                                                    req.key,
                                                                    'is_required',
                                                                    checked ===
                                                                        true,
                                                                )
                                                            }
                                                        />
                                                        <span>
                                                            Dokumen Wajib
                                                        </span>
                                                    </label>

                                                    {isPostEventLocked ? (
                                                        <span className="rounded bg-amber-100/80 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                                            Diunggah saat event
                                                            dinyatakan Selesai
                                                        </span>
                                                    ) : isFlexibleRow ? (
                                                        <div className="flex flex-1 flex-col gap-1.5 sm:max-w-sm">
                                                            <Input
                                                                type="url"
                                                                value={
                                                                    req.external_url
                                                                }
                                                                onChange={(e) =>
                                                                    updateRequirementField(
                                                                        req.key,
                                                                        'external_url',
                                                                        e.target
                                                                            .value,
                                                                    )
                                                                }
                                                                placeholder={
                                                                    isMaterialRow
                                                                        ? 'Link Google Drive / cloud materi (opsional)'
                                                                        : 'Link dokumentasi (opsional)'
                                                                }
                                                                className="h-8 text-xs"
                                                            />
                                                            <div className="flex items-center gap-2">
                                                                <Input
                                                                    type="file"
                                                                    multiple
                                                                    accept={
                                                                        isDocRow &&
                                                                        !isMaterialRow
                                                                            ? '.pdf,.jpg,.jpeg,.png,.webp'
                                                                            : '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.webp'
                                                                    }
                                                                    className="h-8 text-xs"
                                                                    onChange={(
                                                                        e,
                                                                    ) =>
                                                                        updateRequirementField(
                                                                            req.key,
                                                                            'files',
                                                                            Array.from(
                                                                                e
                                                                                    .target
                                                                                    .files ??
                                                                                    [],
                                                                            ),
                                                                        )
                                                                    }
                                                                />
                                                            </div>
                                                            {(req.files.length >
                                                                0 ||
                                                                req.existing_files_count >
                                                                    0) && (
                                                                <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
                                                                    {req.files
                                                                        .length >
                                                                    0
                                                                        ? `${req.files.length} file baru dipilih`
                                                                        : `${req.existing_files_count} file terunggah`}
                                                                </span>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <div className="flex flex-1 items-center justify-end gap-2">
                                                            {req.existing_filename &&
                                                                !req.file && (
                                                                    <span className="max-w-[160px] truncate text-[11px] text-emerald-700 dark:text-emerald-400">
                                                                        Terunggah:{' '}
                                                                        {
                                                                            req.existing_filename
                                                                        }
                                                                    </span>
                                                                )}
                                                            <Input
                                                                type="file"
                                                                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.webp"
                                                                className="h-8 max-w-xs text-xs"
                                                                onChange={(e) =>
                                                                    updateRequirementField(
                                                                        req.key,
                                                                        'file',
                                                                        e.target
                                                                            .files?.[0] ??
                                                                            null,
                                                                    )
                                                                }
                                                            />
                                                        </div>
                                                    )}
                                                </div>

                                                <InputError
                                                    message={
                                                        formErrors[
                                                            `requirements.${idx}.title`
                                                        ] ||
                                                        formErrors[
                                                            `requirements.${idx}.file`
                                                        ]
                                                    }
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setModalOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={processing}
                                data-test="save-event-btn"
                            >
                                {processing ? 'Menyimpan...' : 'Simpan Event'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <ConfirmDeleteDialog
                open={deletingItem !== null}
                onOpenChange={(open) => {
                    if (!open) setDeletingItem(null);
                }}
                title="Hapus Event"
                description={`Yakin ingin menghapus event ${deletingItem?.title ?? ''}?`}
                deleteUrl={deletingItem ? destroy.url(deletingItem.id) : null}
            />
        </>
    );
}

EventsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Agenda & Undangan', href: index() },
    ],
};
