import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    BellRing,
    BookOpenCheck,
    Calendar,
    CalendarOff,
    Camera,
    CheckCheck,
    ClipboardCheck,
    Clock,
    ExternalLink,
    Eye,
    FileText,
    Loader2,
    MessageSquareHeart,
    MonitorPlay,
    Play,
    Plus,
    Search,
    Send,
    Sparkles,
    Star,
    TicketPlus,
    Trash2,
    Users,
    Volume2,
    XCircle,
    ZoomIn,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import {
    CustomFieldsRenderer,
    formatCustomAnswersForDisplay,
} from '@/components/CustomFieldsRenderer';
import InputError from '@/components/input-error';
import { PaginationBar } from '@/components/pagination-bar';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { WhatsAppPhoneInput } from '@/components/WhatsAppPhoneInput';
import { useVisitorLookup } from '@/hooks/use-visitor-lookup';
import { dashboard } from '@/routes';
import { create as createPublicFeedback } from '@/routes/public/feedback';
import { show as queueDisplayShow } from '@/routes/public/queue-display';
import { show as showRequest } from '@/routes/requests';
import {
    lookup as internalVisitorLookup,
    show as showVisitor,
} from '@/routes/visitors';
import {
    destroy as destroyVisit,
    escalate,
    index,
    recall as recallVisit,
    remindFeedback,
    sendSkd,
    store,
    updateFollowUp,
    updateStatus,
} from '@/routes/visits';
import type {
    OfficeStatus,
    PaginatedData,
    PublicEmployeeOption,
    PublicServiceOption,
    PublicUnitOption,
    SatkerSummary,
    SelectOption,
    VisitFeedbackSummary,
    VisitItem,
    VisitStats,
    VisitorProfilePayload,
} from '@/types';

type Props = {
    visits: PaginatedData<VisitItem>;
    stats: VisitStats;
    filters: {
        search: string;
        category: string;
        status: string;
        date_from: string;
        date_to: string;
    };
    categories: SelectOption[];
    statuses: SelectOption[];
    genders: SelectOption[];
    occupations?: SelectOption[];
    educations?: SelectOption[];
    satkers: Pick<SatkerSummary, 'id' | 'code' | 'slug' | 'name'>[];
    serviceTypes: PublicServiceOption[];
    units: PublicUnitOption[];
    employees: PublicEmployeeOption[];
    handlers?: PublicEmployeeOption[];
    partyTypes?: SelectOption[];
    defaultSatkerId: number | null;
    officeStatus?: OfficeStatus | null;
};

const statusBadgeVariant = (
    status: VisitItem['status'],
): 'default' | 'secondary' | 'outline' | 'destructive' => {
    switch (status) {
        case 'MENUNGGU':
            return 'outline';
        case 'DILAYANI':
            return 'default';
        case 'SELESAI':
            return 'secondary';
        case 'BATAL':
            return 'destructive';
    }
};

const formatDateTime = (iso: string | null | undefined) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('id-ID', {
        dateStyle: 'short',
        timeStyle: 'short',
    });
};

const formatShortDate = (iso: string | null | undefined) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
};

const formatStageTime = (
    iso: string | null | undefined,
    baseIso?: string | null,
) => {
    if (!iso) return '—';
    const d = new Date(iso);
    const timeStr = d.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    });

    if (baseIso) {
        const base = new Date(baseIso);
        const sameDay =
            d.getFullYear() === base.getFullYear() &&
            d.getMonth() === base.getMonth() &&
            d.getDate() === base.getDate();
        if (sameDay) {
            return timeStr;
        }
        const shortDay = d.toLocaleDateString('id-ID', {
            day: '2-digit',
            month: '2-digit',
        });
        return `${shortDay} ${timeStr}`;
    }

    return timeStr;
};

const formatDurationLabel = (
    startIso: string | null | undefined,
    endIso: string | null | undefined,
): string | null => {
    if (!startIso || !endIso) return null;
    const diffMs = new Date(endIso).getTime() - new Date(startIso).getTime();
    if (!Number.isFinite(diffMs) || diffMs < 0) return null;
    const totalMinutes = Math.round(diffMs / 60000);
    if (totalMinutes < 1) return '< 1 mnt';
    if (totalMinutes < 60) return `${totalMinutes} mnt`;
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return mins > 0 ? `${hours}j ${mins}m` : `${hours} jam`;
};

const getServedAt = (visit: VisitItem): string | null =>
    visit.served_at ?? visit.called_at ?? null;

const getVisitFeedback = (visit: VisitItem): VisitFeedbackSummary | null => {
    if (visit.feedbacks && visit.feedbacks.length > 0) {
        return visit.feedbacks[0];
    }
    if (
        visit.linked_request?.feedbacks &&
        visit.linked_request.feedbacks.length > 0
    ) {
        return visit.linked_request.feedbacks[0];
    }
    return null;
};

export default function VisitsIndex({
    visits,
    stats,
    filters,
    categories,
    statuses,
    genders,
    occupations = [],
    educations = [],
    satkers,
    serviceTypes,
    units,
    employees,
    handlers = [],
    defaultSatkerId,
    officeStatus,
}: Props) {
    const { auth, satkerContext } = usePage().props;
    const permissions = auth.user?.permissions ?? [];
    const roles = auth.user?.roles ?? [];
    const isMultiSatker = satkerContext?.multiSatker ?? false;
    const isSuperAdmin = satkerContext?.isSuperAdmin ?? false;
    const showSatkerField = isMultiSatker && isSuperAdmin;
    const canCreate = permissions.includes('visits.create');
    const canUpdate = permissions.includes('visits.update');
    const canDelete = roles.includes('super_admin') || roles.includes('admin');
    const canEscalate =
        canUpdate && permissions.includes('service_requests.create');

    const [search, setSearch] = useState(filters.search);
    const [category, setCategory] = useState(filters.category || 'all');
    const [statusFilter, setStatusFilter] = useState(filters.status || 'all');
    const [dateFrom, setDateFrom] = useState(filters.date_from);
    const [dateTo, setDateTo] = useState(filters.date_to);

    const [manualOpen, setManualOpen] = useState(false);
    const [detailVisitId, setDetailVisitId] = useState<number | null>(null);
    const [completingVisit, setCompletingVisit] = useState<VisitItem | null>(
        null,
    );
    const [escalatingVisit, setEscalatingVisit] = useState<VisitItem | null>(
        null,
    );
    const [photoPreview, setPhotoPreview] = useState<{
        url: string;
        title: string;
        subtitle: string;
    } | null>(null);
    const [remindingVisitId, setRemindingVisitId] = useState<number | null>(
        null,
    );
    const [sendingSkdVisitId, setSendingSkdVisitId] = useState<number | null>(
        null,
    );
    const [deletingVisit, setDeletingVisit] = useState<VisitItem | null>(null);

    const detailVisit =
        detailVisitId !== null
            ? (visits.data.find((v) => v.id === detailVisitId) ?? null)
            : null;

    const displaySatkerSlug =
        satkerContext?.activeSatker?.slug ??
        auth.user?.satker?.slug ??
        satkerContext?.availableSatkers?.[0]?.slug ??
        satkers[0]?.slug ??
        null;

    const fallbackSatkerId =
        defaultSatkerId ??
        auth.user?.satker_id ??
        (satkers.length > 0 ? satkers[0].id : null);

    const currentYear = new Date().getFullYear();

    const manualForm = useForm({
        satker_id: fallbackSatkerId ? String(fallbackSatkerId) : '',
        phone_wa: '',
        full_name: '',
        birth_year: '',
        email: '',
        gender: '',
        education: '',
        occupation: '',
        institution_name: '',
        address: '',
        visit_category: 'PST' as 'PST' | 'URUSAN_KANTOR',
        visit_party_type: 'PERORANGAN' as 'PERORANGAN' | 'KELOMPOK',
        male_count: '0',
        female_count: '0',
        service_type_id: '',
        target_unit_id: '',
        target_employee_id: '',
        purpose_detail: '',
        custom_answers: {} as Record<string, string>,
        attachment: null as File | null,
    });

    const completeForm = useForm({
        status: 'SELESAI' as const,
        handled_by: '',
        follow_up_note: '',
    });

    const followUpForm = useForm({
        handled_by: '',
        follow_up_note: '',
    });

    const escalateForm = useForm({
        service_type_id: '',
        subject: '',
        description: '',
        assigned_unit_id: '',
        assigned_to: '',
    });

    const handleVisitorFound = useCallback(
        (visitor: VisitorProfilePayload) => {
            manualForm.setData((prev) => ({
                ...prev,
                full_name: visitor.full_name ?? prev.full_name,
                birth_year:
                    visitor.birth_year !== null &&
                    visitor.birth_year !== undefined
                        ? String(visitor.birth_year)
                        : '',
                email: visitor.email ?? '',
                gender: visitor.gender ?? '',
                education: visitor.education ?? '',
                occupation: visitor.occupation ?? '',
                institution_name: visitor.institution_name ?? '',
                address: visitor.address ?? '',
            }));
        },
        [manualForm],
    );

    const buildInternalLookupUrl = useCallback(
        (phone: string) =>
            internalVisitorLookup.url({
                query: {
                    phone_wa: phone,
                    satker_id: manualForm.data.satker_id || undefined,
                },
            }),
        [manualForm.data.satker_id],
    );

    const { lookupStatus, scheduleLookup, triggerLookup, resetLookup } =
        useVisitorLookup(buildInternalLookupUrl, handleVisitorFound);

    useEffect(() => {
        if (!manualOpen) {
            return undefined;
        }
        return scheduleLookup(manualForm.data.phone_wa);
    }, [manualOpen, manualForm.data.phone_wa, scheduleLookup]);

    const scopedServices = serviceTypes.filter(
        (item) =>
            (!manualForm.data.satker_id ||
                String(item.satker_id) === manualForm.data.satker_id) &&
            item.category === manualForm.data.visit_category,
    );

    const selectedManualService = scopedServices.find(
        (item) => String(item.id) === manualForm.data.service_type_id,
    );

    const scopedUnits = units.filter(
        (item) =>
            !manualForm.data.satker_id ||
            String(item.satker_id) === manualForm.data.satker_id,
    );

    const scopedEmployees = employees.filter(
        (item) =>
            (!manualForm.data.satker_id ||
                String(item.satker_id) === manualForm.data.satker_id) &&
            (!manualForm.data.target_unit_id ||
                String(item.unit_id ?? '') === manualForm.data.target_unit_id),
    );

    const applyFilters = (overrides?: {
        search?: string;
        category?: string;
        status?: string;
        date_from?: string;
        date_to?: string;
    }) => {
        const next = {
            search: overrides?.search ?? search,
            category: overrides?.category ?? category,
            status: overrides?.status ?? statusFilter,
            date_from: overrides?.date_from ?? dateFrom,
            date_to: overrides?.date_to ?? dateTo,
        };

        router.get(
            index.url({
                query: {
                    search: next.search || undefined,
                    category:
                        next.category !== 'all' ? next.category : undefined,
                    status: next.status !== 'all' ? next.status : undefined,
                    date_from: next.date_from || undefined,
                    date_to: next.date_to || undefined,
                },
            }),
            {},
            { preserveState: true, replace: true },
        );
    };

    const setTodayFilter = () => {
        const today = new Date().toISOString().slice(0, 10);
        setDateFrom(today);
        setDateTo(today);
        applyFilters({ date_from: today, date_to: today });
    };

    const resetAllFilters = () => {
        setSearch('');
        setCategory('all');
        setStatusFilter('all');
        setDateFrom('');
        setDateTo('');
        router.get(index.url(), {}, { preserveState: true, replace: true });
    };

    const openManualModal = () => {
        resetLookup();
        const initialSatkerId = fallbackSatkerId
            ? String(fallbackSatkerId)
            : '';
        const defaultService = serviceTypes.find(
            (s) =>
                (!initialSatkerId || String(s.satker_id) === initialSatkerId) &&
                s.category === 'PST',
        );

        manualForm.setData({
            satker_id: initialSatkerId,
            phone_wa: '',
            full_name: '',
            birth_year: '',
            email: '',
            gender: '',
            education: '',
            occupation: '',
            institution_name: '',
            address: '',
            visit_category: 'PST',
            visit_party_type: 'PERORANGAN',
            male_count: '0',
            female_count: '0',
            service_type_id: defaultService ? String(defaultService.id) : '',
            target_unit_id: '',
            target_employee_id: '',
            purpose_detail: '',
            custom_answers: {},
            attachment: null,
        });
        manualForm.clearErrors();
        setManualOpen(true);
    };

    const handleManualSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        manualForm.transform((data) => ({
            ...data,
            satker_id: data.satker_id ? Number(data.satker_id) : null,
            birth_year: data.birth_year ? Number(data.birth_year) : null,
            gender: data.gender || null,
            education: data.education || null,
            occupation: data.occupation || null,
            address: data.address || null,
            male_count:
                data.visit_party_type === 'KELOMPOK'
                    ? Number(data.male_count || 0)
                    : 0,
            female_count:
                data.visit_party_type === 'KELOMPOK'
                    ? Number(data.female_count || 0)
                    : 0,
            service_type_id: data.service_type_id
                ? Number(data.service_type_id)
                : null,
            target_unit_id: data.target_unit_id
                ? Number(data.target_unit_id)
                : null,
            target_employee_id: data.target_employee_id
                ? Number(data.target_employee_id)
                : null,
        }));

        manualForm.post(store.url(), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => setManualOpen(false),
        });
    };

    const handleStatusChange = (
        visit: VisitItem,
        nextStatus: 'DILAYANI' | 'SELESAI' | 'BATAL',
    ) => {
        router.patch(
            updateStatus.url(visit.id),
            { status: nextStatus },
            {
                preserveScroll: true,
                onSuccess: () => setDetailVisitId(null),
            },
        );
    };

    const getHandlersForSatker = (satkerId: number | undefined) => {
        if (!satkerId) return handlers;
        const scoped = handlers.filter(
            (h) => !h.satker_id || h.satker_id === satkerId,
        );
        return scoped.length > 0 ? scoped : handlers;
    };

    const openDetailDrawer = (visit: VisitItem) => {
        followUpForm.setData({
            handled_by: visit.handled_by
                ? String(visit.handled_by)
                : auth.user
                  ? String(auth.user.id)
                  : '',
            follow_up_note: visit.follow_up_note ?? '',
        });
        followUpForm.clearErrors();
        setDetailVisitId(visit.id);
    };

    const openPhotoPreview = (visit: VisitItem) => {
        if (!visit.photo_url) {
            return;
        }

        setPhotoPreview({
            url: visit.photo_url,
            title: visit.visitor?.full_name ?? visit.visit_code,
            subtitle: `${visit.visit_code} · Check-In ${formatDateTime(visit.checkin_at)}`,
        });
    };

    const handleRemindFeedback = (visit: VisitItem) => {
        setRemindingVisitId(visit.id);
        router.post(
            remindFeedback.url(visit.id),
            {},
            {
                preserveScroll: true,
                onError: (errors) => {
                    const first = Object.values(errors)[0];
                    if (first) toast.error(first);
                },
                onFinish: () => setRemindingVisitId(null),
            },
        );
    };

    const handleSendSkd = (visit: VisitItem) => {
        setSendingSkdVisitId(visit.id);
        router.post(
            sendSkd.url(visit.id),
            {},
            {
                preserveScroll: true,
                onError: (errors) => {
                    const first = Object.values(errors)[0];
                    if (first) toast.error(first);
                },
                onFinish: () => setSendingSkdVisitId(null),
            },
        );
    };

    const openCompleteModal = (visit: VisitItem) => {
        completeForm.setData({
            status: 'SELESAI',
            handled_by: visit.handled_by
                ? String(visit.handled_by)
                : auth.user
                  ? String(auth.user.id)
                  : '',
            follow_up_note: visit.follow_up_note ?? '',
        });
        completeForm.clearErrors();
        setCompletingVisit(visit);
    };

    const handleCompleteSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!completingVisit) {
            return;
        }

        completeForm.transform((data) => ({
            status: data.status,
            handled_by: data.handled_by ? Number(data.handled_by) : null,
            follow_up_note: data.follow_up_note.trim() || null,
        }));

        completeForm.patch(updateStatus.url(completingVisit.id), {
            preserveScroll: true,
            onSuccess: () => {
                setCompletingVisit(null);
                setDetailVisitId(null);
            },
        });
    };

    const handleFollowUpSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!detailVisit) {
            return;
        }

        followUpForm.transform((data) => ({
            handled_by: data.handled_by ? Number(data.handled_by) : null,
            follow_up_note: data.follow_up_note.trim() || null,
        }));

        followUpForm.patch(updateFollowUp.url(detailVisit.id), {
            preserveScroll: true,
        });
    };

    const handleRecall = (visit: VisitItem) => {
        router.post(
            recallVisit.url(visit.id),
            {},
            {
                preserveScroll: true,
            },
        );
    };

    const openEscalateModal = (visit: VisitItem) => {
        setEscalatingVisit(visit);
        escalateForm.setData({
            service_type_id: visit.service_type_id
                ? String(visit.service_type_id)
                : '',
            subject: visit.service_type?.name ?? '',
            description: visit.purpose_detail ?? '',
            assigned_unit_id: visit.target_unit_id
                ? String(visit.target_unit_id)
                : '',
            assigned_to: auth.user ? String(auth.user.id) : '',
        });
        escalateForm.clearErrors();
    };

    const handleEscalateSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!escalatingVisit) {
            return;
        }

        escalateForm.transform((data) => ({
            service_type_id: data.service_type_id
                ? Number(data.service_type_id)
                : null,
            subject: data.subject || null,
            description: data.description || null,
            assigned_unit_id: data.assigned_unit_id
                ? Number(data.assigned_unit_id)
                : null,
            assigned_to: data.assigned_to ? Number(data.assigned_to) : null,
        }));

        escalateForm.post(escalate.url(escalatingVisit.id), {
            preserveScroll: true,
            onSuccess: () => setEscalatingVisit(null),
        });
    };

    const escalateServices = escalatingVisit
        ? serviceTypes.filter(
              (s) =>
                  s.satker_id === escalatingVisit.satker_id &&
                  s.category === 'PST',
          )
        : [];
    const escalateUnits = escalatingVisit
        ? units.filter((u) => u.satker_id === escalatingVisit.satker_id)
        : [];
    const escalateEmployees = escalatingVisit
        ? employees.filter((emp) => emp.satker_id === escalatingVisit.satker_id)
        : [];

    return (
        <>
            <Head title="Operasional Kunjungan" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
                            <BookOpenCheck className="size-6" />
                            <span>Operasional Kunjungan Langsung</span>
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Pantau antrean tamu PST, urusan kantor, input manual
                            resepsionis, serta eskalasi tiket layanan.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {displaySatkerSlug && (
                            <Button
                                variant="outline"
                                asChild
                                data-test="open-queue-display-btn"
                            >
                                <a
                                    href={queueDisplayShow.url(
                                        displaySatkerSlug,
                                    )}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    <MonitorPlay className="mr-1.5 size-4 text-mayura-teal" />
                                    Buka Layar Display TV
                                </a>
                            </Button>
                        )}
                        {canCreate && (
                            <Button
                                onClick={openManualModal}
                                disabled={
                                    officeStatus ? !officeStatus.is_open : false
                                }
                                title={
                                    officeStatus && !officeStatus.is_open
                                        ? officeStatus.message
                                        : undefined
                                }
                                data-test="add-manual-visit-btn"
                            >
                                <Plus className="mr-1.5 size-4" />
                                Input Kunjungan Manual
                            </Button>
                        )}
                    </div>
                </div>

                {officeStatus && !officeStatus.is_open && (
                    <Alert
                        className="border-amber-300 bg-amber-50/80 text-amber-950 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-100"
                        data-test="visits-office-closed-banner"
                    >
                        <CalendarOff className="size-4 text-amber-600 dark:text-amber-400" />
                        <AlertTitle>
                            {officeStatus.is_outside_service_hours
                                ? `Di Luar Jam Layanan — ${officeStatus.service_hours_label ?? officeStatus.reason}`
                                : `Kantor Tutup — ${officeStatus.reason}`}
                        </AlertTitle>
                        <AlertDescription className="text-xs leading-relaxed">
                            {officeStatus.message}
                        </AlertDescription>
                    </Alert>
                )}

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                                Kunjungan Hari Ini
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-2xl font-bold">
                            {stats.todayTotal}
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                                Menunggu Layanan
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                            {stats.waiting}
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                                Sedang Dilayani
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-2xl font-bold text-primary">
                            {stats.serving}
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                                Selesai Hari Ini
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                            {stats.completedToday}
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardContent className="p-4">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilters();
                            }}
                            className="grid gap-3 md:grid-cols-6"
                        >
                            <div className="relative md:col-span-2">
                                <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari kode, nama tamu, WA, atau keperluan..."
                                    className="pl-9"
                                />
                            </div>

                            <Select
                                value={category}
                                onValueChange={(value) => {
                                    setCategory(value);
                                    applyFilters({ category: value });
                                }}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Kategori" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        Semua Kategori
                                    </SelectItem>
                                    {categories.map((item) => (
                                        <SelectItem
                                            key={item.value}
                                            value={item.value}
                                        >
                                            {item.value}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            <Select
                                value={statusFilter}
                                onValueChange={(value) => {
                                    setStatusFilter(value);
                                    applyFilters({ status: value });
                                }}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        Semua Status
                                    </SelectItem>
                                    {statuses.map((item) => (
                                        <SelectItem
                                            key={item.value}
                                            value={item.value}
                                        >
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            <Input
                                type="date"
                                value={dateFrom}
                                onChange={(e) => {
                                    setDateFrom(e.target.value);
                                    applyFilters({ date_from: e.target.value });
                                }}
                                aria-label="Tanggal mulai"
                            />

                            <Input
                                type="date"
                                value={dateTo}
                                onChange={(e) => {
                                    setDateTo(e.target.value);
                                    applyFilters({ date_to: e.target.value });
                                }}
                                aria-label="Tanggal selesai"
                            />

                            <div className="flex flex-wrap gap-2 md:col-span-6">
                                <Button type="submit" size="sm">
                                    Terapkan Filter
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={setTodayFilter}
                                >
                                    <Calendar className="mr-1.5 size-3.5" />
                                    Hari Ini
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={resetAllFilters}
                                >
                                    Reset
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>

                <Card>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b bg-muted/50 text-xs text-muted-foreground uppercase">
                                <tr>
                                    <th className="px-3 py-3 whitespace-nowrap">
                                        Antrian &amp; Kode
                                    </th>
                                    <th className="px-3 py-3 whitespace-nowrap">
                                        Waktu Layanan
                                    </th>
                                    <th className="px-3 py-3">Pengunjung</th>
                                    <th className="px-3 py-3">
                                        Jalur &amp; Keperluan
                                    </th>
                                    {showSatkerField && (
                                        <th className="px-3 py-3">Satker</th>
                                    )}
                                    <th className="px-3 py-3">
                                        Status &amp; Tiket
                                    </th>
                                    <th className="sticky right-0 z-10 border-l bg-muted/95 px-3 py-3 text-right backdrop-blur-xs">
                                        Aksi Layanan
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {visits.data.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={showSatkerField ? 7 : 6}
                                            className="px-4 py-8 text-center text-muted-foreground"
                                        >
                                            Belum ada kunjungan sesuai filter.
                                        </td>
                                    </tr>
                                ) : (
                                    visits.data.map((visit) => {
                                        const visitFeedback =
                                            getVisitFeedback(visit);
                                        const servedAt = getServedAt(visit);
                                        const waitDuration =
                                            formatDurationLabel(
                                                visit.checkin_at,
                                                servedAt,
                                            );
                                        const serviceDuration =
                                            formatDurationLabel(
                                                servedAt ?? visit.checkin_at,
                                                visit.checkout_at,
                                            );
                                        return (
                                            <tr
                                                key={visit.id}
                                                className="align-top hover:bg-muted/30"
                                            >
                                                <td className="px-3 py-2.5 whitespace-nowrap">
                                                    <div className="flex items-center gap-1.5">
                                                        {visit.queue_number && (
                                                            <Badge
                                                                variant="outline"
                                                                className={`font-mono text-xs font-bold tracking-wider ${
                                                                    visit.visit_category ===
                                                                    'PST'
                                                                        ? 'border-mayura-teal/50 bg-teal-50 text-mayura-teal dark:bg-teal-950/40 dark:text-teal-300'
                                                                        : 'border-mayura-orange/50 bg-orange-50 text-mayura-orange dark:bg-orange-950/40 dark:text-orange-300'
                                                                }`}
                                                                data-test={`visit-queue-${visit.id}`}
                                                            >
                                                                {
                                                                    visit.queue_number
                                                                }
                                                            </Badge>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                openDetailDrawer(
                                                                    visit,
                                                                )
                                                            }
                                                            className="font-mono text-xs font-semibold text-mayura-navy hover:underline dark:text-teal-300"
                                                        >
                                                            {visit.visit_code}
                                                        </button>
                                                    </div>
                                                    <div className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                                                        <Calendar className="size-3 shrink-0 opacity-70" />
                                                        <span>
                                                            {formatShortDate(
                                                                visit.checkin_at,
                                                            )}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td
                                                    className="px-3 py-2.5 whitespace-nowrap"
                                                    data-test={`visit-times-${visit.id}`}
                                                >
                                                    <div className="space-y-1 text-[11px]">
                                                        <div
                                                            className="flex items-center justify-between gap-3"
                                                            title={`Datang (selesai buku tamu): ${formatDateTime(visit.checkin_at)}`}
                                                        >
                                                            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                                                                <span className="size-1.5 rounded-full bg-slate-500 dark:bg-slate-400" />
                                                                Datang
                                                            </span>
                                                            <span
                                                                className="font-mono font-semibold text-foreground"
                                                                data-test={`visit-time-datang-${visit.id}`}
                                                            >
                                                                {formatStageTime(
                                                                    visit.checkin_at,
                                                                    visit.checkin_at,
                                                                )}
                                                            </span>
                                                        </div>
                                                        <div
                                                            className="flex items-center justify-between gap-3"
                                                            title={`Dilayani (mulai dilayani): ${formatDateTime(servedAt)}`}
                                                        >
                                                            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                                                                <span
                                                                    className={`size-1.5 rounded-full ${
                                                                        servedAt
                                                                            ? 'bg-mayura-teal'
                                                                            : 'bg-muted-foreground/30'
                                                                    }`}
                                                                />
                                                                Dilayani
                                                            </span>
                                                            <span
                                                                className={`font-mono ${
                                                                    servedAt
                                                                        ? 'font-semibold text-mayura-teal dark:text-teal-300'
                                                                        : 'text-muted-foreground/60'
                                                                }`}
                                                                data-test={`visit-time-dilayani-${visit.id}`}
                                                            >
                                                                {formatStageTime(
                                                                    servedAt,
                                                                    visit.checkin_at,
                                                                )}
                                                            </span>
                                                        </div>
                                                        <div
                                                            className="flex items-center justify-between gap-3"
                                                            title={`Selesai (selesai dilayani): ${formatDateTime(visit.checkout_at)}`}
                                                        >
                                                            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                                                                <span
                                                                    className={`size-1.5 rounded-full ${
                                                                        visit.checkout_at
                                                                            ? 'bg-emerald-500'
                                                                            : 'bg-muted-foreground/30'
                                                                    }`}
                                                                />
                                                                Selesai
                                                            </span>
                                                            <span
                                                                className={`font-mono ${
                                                                    visit.checkout_at
                                                                        ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                                                                        : 'text-muted-foreground/60'
                                                                }`}
                                                                data-test={`visit-time-selesai-${visit.id}`}
                                                            >
                                                                {formatStageTime(
                                                                    visit.checkout_at,
                                                                    visit.checkin_at,
                                                                )}
                                                            </span>
                                                        </div>
                                                    </div>
                                                    {(waitDuration ||
                                                        serviceDuration) && (
                                                        <div className="mt-1.5 flex flex-wrap gap-1 border-t border-dashed pt-1 text-[10px] text-muted-foreground">
                                                            {waitDuration && (
                                                                <span>
                                                                    Tunggu{' '}
                                                                    <strong className="font-mono text-foreground">
                                                                        {
                                                                            waitDuration
                                                                        }
                                                                    </strong>
                                                                </span>
                                                            )}
                                                            {waitDuration &&
                                                                serviceDuration && (
                                                                    <span>
                                                                        ·
                                                                    </span>
                                                                )}
                                                            {serviceDuration && (
                                                                <span>
                                                                    Layanan{' '}
                                                                    <strong className="font-mono text-foreground">
                                                                        {
                                                                            serviceDuration
                                                                        }
                                                                    </strong>
                                                                </span>
                                                            )}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="max-w-[200px] px-3 py-2.5">
                                                    {visit.visitor ? (
                                                        <>
                                                            <Link
                                                                href={showVisitor(
                                                                    visit
                                                                        .visitor
                                                                        .id,
                                                                )}
                                                                className="block truncate font-medium hover:underline"
                                                                title={
                                                                    visit
                                                                        .visitor
                                                                        .full_name
                                                                }
                                                            >
                                                                {
                                                                    visit
                                                                        .visitor
                                                                        .full_name
                                                                }
                                                            </Link>
                                                            <div className="font-mono text-xs text-muted-foreground">
                                                                {
                                                                    visit
                                                                        .visitor
                                                                        .phone_wa
                                                                }
                                                            </div>
                                                            {visit.visitor
                                                                .institution_name && (
                                                                <div className="truncate text-xs text-muted-foreground">
                                                                    {
                                                                        visit
                                                                            .visitor
                                                                            .institution_name
                                                                    }
                                                                </div>
                                                            )}
                                                        </>
                                                    ) : (
                                                        '—'
                                                    )}
                                                </td>
                                                <td className="max-w-[260px] px-3 py-2.5 text-xs">
                                                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                                                        <Badge
                                                            variant="outline"
                                                            className={
                                                                visit.visit_category ===
                                                                'PST'
                                                                    ? 'border-mayura-teal text-mayura-teal'
                                                                    : visit.visit_category ===
                                                                        'URUSAN_KANTOR'
                                                                      ? 'border-mayura-orange text-mayura-orange'
                                                                      : 'border-mayura-gold text-mayura-gold'
                                                            }
                                                        >
                                                            {
                                                                visit.visit_category
                                                            }
                                                        </Badge>
                                                        {visit.service_type && (
                                                            <span className="font-medium">
                                                                {
                                                                    visit
                                                                        .service_type
                                                                        .name
                                                                }
                                                            </span>
                                                        )}
                                                        {visit.visit_party_type ===
                                                            'KELOMPOK' && (
                                                            <Badge
                                                                variant="secondary"
                                                                className="text-[10px]"
                                                            >
                                                                <Users className="mr-1 size-3" />
                                                                Kelompok (
                                                                {(visit.male_count ??
                                                                    0) +
                                                                    (visit.female_count ??
                                                                        0)}{' '}
                                                                org:{' '}
                                                                {visit.male_count ??
                                                                    0}
                                                                L /{' '}
                                                                {visit.female_count ??
                                                                    0}
                                                                P)
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    {(visit.target_unit ||
                                                        visit.target_employee) && (
                                                        <div className="truncate text-muted-foreground">
                                                            Tujuan:{' '}
                                                            {visit.target_unit
                                                                ? `${visit.target_unit.code} (${visit.target_unit.name})`
                                                                : ''}
                                                            {visit.target_employee
                                                                ? ` · ${visit.target_employee.full_name}`
                                                                : ''}
                                                        </div>
                                                    )}
                                                    {visit.purpose_detail && (
                                                        <p className="mt-1 line-clamp-2 text-muted-foreground">
                                                            {
                                                                visit.purpose_detail
                                                            }
                                                        </p>
                                                    )}
                                                    <div className="mt-1 flex flex-wrap items-center gap-2">
                                                        {visit.attachment_url && (
                                                            <a
                                                                href={
                                                                    visit.attachment_url
                                                                }
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="inline-flex items-center gap-1 text-primary underline"
                                                            >
                                                                <FileText className="size-3" />
                                                                Lampiran
                                                            </a>
                                                        )}
                                                        {visit.photo_url && (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    openPhotoPreview(
                                                                        visit,
                                                                    )
                                                                }
                                                                className="group inline-flex items-center gap-1.5 rounded-md border border-mayura-teal/35 bg-teal-50/50 px-2 py-0.5 text-xs font-medium text-mayura-teal transition hover:bg-teal-100/70 dark:bg-teal-950/30"
                                                                data-test={`visit-photo-preview-${visit.id}`}
                                                            >
                                                                <img
                                                                    src={
                                                                        visit.photo_url
                                                                    }
                                                                    alt={`Foto ${visit.visitor?.full_name ?? visit.visit_code}`}
                                                                    className="size-5 rounded object-cover"
                                                                />
                                                                <span>
                                                                    Foto
                                                                </span>
                                                                <ZoomIn className="size-3 transition-transform group-hover:scale-110" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                                {showSatkerField && (
                                                    <td className="px-3 py-2.5 text-xs text-muted-foreground">
                                                        {visit.satker
                                                            ? `${visit.satker.code} · ${visit.satker.name}`
                                                            : '—'}
                                                    </td>
                                                )}
                                                <td className="max-w-[190px] px-3 py-2.5">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <Badge
                                                            variant={statusBadgeVariant(
                                                                visit.status,
                                                            )}
                                                        >
                                                            {visit.status}
                                                        </Badge>
                                                        {(visit.call_count ??
                                                            0) > 0 && (
                                                            <Badge
                                                                variant="outline"
                                                                className="border-mayura-gold/50 bg-amber-50 font-mono text-[11px] font-semibold text-mayura-gold dark:bg-amber-950/30"
                                                                data-test={`visit-call-count-${visit.id}`}
                                                            >
                                                                Dipanggil{' '}
                                                                {
                                                                    visit.call_count
                                                                }
                                                                x
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    {visit.handler && (
                                                        <div className="mt-1 truncate text-xs text-muted-foreground">
                                                            Operator:{' '}
                                                            {
                                                                visit.handler
                                                                    .full_name
                                                            }
                                                        </div>
                                                    )}
                                                    {visit.follow_up_note && (
                                                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                                                            Tindak lanjut:{' '}
                                                            {
                                                                visit.follow_up_note
                                                            }
                                                        </p>
                                                    )}
                                                    {visit.status ===
                                                        'SELESAI' &&
                                                        (visitFeedback ? (
                                                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                                                <Badge
                                                                    variant="outline"
                                                                    className="border-emerald-400/60 bg-emerald-50/70 text-[11px] text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
                                                                    data-test={`visit-feedback-badge-${visit.id}`}
                                                                >
                                                                    <Star className="mr-1 size-3 fill-amber-400 text-amber-500" />
                                                                    SKM{' '}
                                                                    {Number(
                                                                        visitFeedback.rating,
                                                                    ).toFixed(
                                                                        1,
                                                                    )}
                                                                    /5
                                                                </Badge>
                                                            </div>
                                                        ) : (
                                                            <div className="mt-1.5 space-y-0.5">
                                                                <Badge
                                                                    variant="outline"
                                                                    className="border-amber-400/70 bg-amber-50/70 text-[11px] text-amber-800 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-300"
                                                                    data-test={`visit-feedback-pending-${visit.id}`}
                                                                >
                                                                    SKM Belum
                                                                    Diisi
                                                                </Badge>
                                                                {visit.feedback_reminded_at && (
                                                                    <div className="text-[11px] text-muted-foreground">
                                                                        Diingatkan:{' '}
                                                                        {formatDateTime(
                                                                            visit.feedback_reminded_at,
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ))}
                                                    {visit.is_skd_respondent && (
                                                        <div className="mt-1.5 space-y-0.5">
                                                            <Badge
                                                                variant="outline"
                                                                className="border-indigo-400/70 bg-indigo-50/80 text-[11px] text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-200"
                                                                data-test={`visit-skd-badge-${visit.id}`}
                                                            >
                                                                <ClipboardCheck className="mr-1 size-3" />
                                                                Responden SKD
                                                                {(visit.skd_sent_count ?? 0) > 1
                                                                    ? ` (${visit.skd_sent_count}x)`
                                                                    : ''}
                                                            </Badge>
                                                            {visit.skd_sent_at && (
                                                                <div className="text-[11px] text-muted-foreground">
                                                                    SKD:{' '}
                                                                    {formatDateTime(
                                                                        visit.skd_sent_at,
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                    {visit.linked_request && (
                                                        <div className="mt-1.5 rounded border bg-muted/40 px-2 py-1 text-xs">
                                                            <div className="font-mono font-medium">
                                                                <Link
                                                                    href={showRequest.url(
                                                                        visit
                                                                            .linked_request
                                                                            .id,
                                                                    )}
                                                                    className="text-primary hover:underline"
                                                                >
                                                                    {
                                                                        visit
                                                                            .linked_request
                                                                            .ticket_number
                                                                    }
                                                                </Link>
                                                            </div>
                                                            <div className="text-muted-foreground">
                                                                PIN:{' '}
                                                                {
                                                                    visit
                                                                        .linked_request
                                                                        .tracking_pin
                                                                }{' '}
                                                                ·{' '}
                                                                {
                                                                    visit
                                                                        .linked_request
                                                                        .current_status
                                                                }
                                                            </div>
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="sticky right-0 z-10 border-l bg-card/95 px-3 py-2.5 text-right backdrop-blur-xs">
                                                    <div className="flex flex-wrap justify-end gap-1.5">
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            className="h-7 px-2 text-xs"
                                                            onClick={() =>
                                                                openDetailDrawer(
                                                                    visit,
                                                                )
                                                            }
                                                            data-test={`visit-drawer-${visit.id}`}
                                                        >
                                                            <Eye className="mr-1 size-3.5" />
                                                            Detail
                                                        </Button>

                                                        {canUpdate &&
                                                            visit.visit_category ===
                                                                'PST' &&
                                                            visit.status ===
                                                                'DILAYANI' && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="outline"
                                                                    className="h-7 border-mayura-gold/60 bg-amber-50/70 px-2 text-xs text-amber-800 hover:bg-amber-100 dark:bg-amber-950/30 dark:text-amber-300"
                                                                    onClick={() =>
                                                                        handleRecall(
                                                                            visit,
                                                                        )
                                                                    }
                                                                    data-test={`recall-visit-${visit.id}`}
                                                                >
                                                                    <Volume2 className="mr-1 size-3.5 text-mayura-gold" />
                                                                    Panggil
                                                                    Ulang
                                                                </Button>
                                                            )}

                                                        {canUpdate &&
                                                            visit.status ===
                                                                'MENUNGGU' && (
                                                                <Button
                                                                    size="sm"
                                                                    className="h-7 bg-mayura-navy px-2 text-xs text-white hover:bg-mayura-navy/90"
                                                                    onClick={() =>
                                                                        handleStatusChange(
                                                                            visit,
                                                                            'DILAYANI',
                                                                        )
                                                                    }
                                                                >
                                                                    <Play className="mr-1 size-3.5" />
                                                                    Layani
                                                                </Button>
                                                            )}

                                                        {canUpdate &&
                                                            (visit.status ===
                                                                'MENUNGGU' ||
                                                                visit.status ===
                                                                    'DILAYANI') && (
                                                                <>
                                                                    <Button
                                                                        size="sm"
                                                                        variant="secondary"
                                                                        className="h-7 px-2 text-xs"
                                                                        onClick={() =>
                                                                            openCompleteModal(
                                                                                visit,
                                                                            )
                                                                        }
                                                                        data-test={`complete-visit-${visit.id}`}
                                                                    >
                                                                        <CheckCheck className="mr-1 size-3.5" />
                                                                        Selesai
                                                                    </Button>

                                                                    {canEscalate &&
                                                                        visit.visit_category ===
                                                                            'PST' &&
                                                                        visit.linked_request_id ===
                                                                            null && (
                                                                            <Button
                                                                                size="sm"
                                                                                className="h-7 bg-mayura-teal px-2 text-xs text-white hover:bg-teal-600"
                                                                                onClick={() =>
                                                                                    openEscalateModal(
                                                                                        visit,
                                                                                    )
                                                                                }
                                                                                data-test={`escalate-visit-${visit.id}`}
                                                                            >
                                                                                <TicketPlus className="mr-1 size-3.5" />
                                                                                Tiket
                                                                            </Button>
                                                                        )}

                                                                    <Button
                                                                        size="sm"
                                                                        variant="ghost"
                                                                        className="h-7 px-1.5"
                                                                        onClick={() =>
                                                                            handleStatusChange(
                                                                                visit,
                                                                                'BATAL',
                                                                            )
                                                                        }
                                                                        title="Batalkan Kunjungan"
                                                                    >
                                                                        <XCircle className="size-4 text-destructive" />
                                                                    </Button>
                                                                </>
                                                            )}

                                                        {canUpdate &&
                                                            visit.status ===
                                                                'SELESAI' && (
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="secondary"
                                                                    className="h-7 px-2 text-xs"
                                                                    onClick={() =>
                                                                        openDetailDrawer(
                                                                            visit,
                                                                        )
                                                                    }
                                                                    data-test={`followup-visit-${visit.id}`}
                                                                >
                                                                    <ClipboardCheck className="mr-1 size-3.5 text-mayura-teal" />
                                                                    Tindak
                                                                    Lanjut
                                                                </Button>
                                                            )}

                                                        {canUpdate &&
                                                            visit.status ===
                                                                'SELESAI' &&
                                                            !visitFeedback && (
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="outline"
                                                                    disabled={
                                                                        remindingVisitId ===
                                                                        visit.id
                                                                    }
                                                                    className="h-7 border-amber-400/70 bg-amber-50/80 px-2 text-xs text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
                                                                    onClick={() =>
                                                                        handleRemindFeedback(
                                                                            visit,
                                                                        )
                                                                    }
                                                                    data-test={`remind-feedback-${visit.id}`}
                                                                >
                                                                    <BellRing className="mr-1 size-3.5 text-amber-600" />
                                                                    {remindingVisitId ===
                                                                    visit.id
                                                                        ? 'Mengirim...'
                                                                        : visit.feedback_reminded_at
                                                                          ? 'Ingatkan Lagi'
                                                                          : 'Ingatkan SKM'}
                                                                </Button>
                                                            )}

                                                        {canUpdate &&
                                                            visit.status ===
                                                                'SELESAI' && (
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="outline"
                                                                    disabled={
                                                                        sendingSkdVisitId ===
                                                                        visit.id
                                                                    }
                                                                    className="h-7 border-indigo-400/70 bg-indigo-50/80 px-2 text-xs text-indigo-900 hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-200"
                                                                    onClick={() =>
                                                                        handleSendSkd(
                                                                            visit,
                                                                        )
                                                                    }
                                                                    data-test={`send-skd-visit-${visit.id}`}
                                                                >
                                                                    <Send className="mr-1 size-3.5 text-indigo-600 dark:text-indigo-300" />
                                                                    {sendingSkdVisitId ===
                                                                    visit.id
                                                                        ? 'Mengirim...'
                                                                        : visit.is_skd_respondent
                                                                          ? 'Kirim Ulang SKD'
                                                                          : 'Kirim SKD'}
                                                                </Button>
                                                            )}

                                                        {canDelete &&
                                                            visit.linked_request_id ===
                                                                null && (
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    className="h-7 px-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                                                    onClick={() =>
                                                                        setDeletingVisit(
                                                                            visit,
                                                                        )
                                                                    }
                                                                    title="Hapus Data Kunjungan"
                                                                    data-test={`delete-visit-${visit.id}`}
                                                                >
                                                                    <Trash2 className="size-3.5" />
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
                    <PaginationBar data={visits} />
                </Card>
            </div>

            {/* Slide-Over Drawer Detail & Aksi Cepat Kunjungan */}
            <Sheet
                open={detailVisit !== null}
                onOpenChange={(open) => {
                    if (!open) setDetailVisitId(null);
                }}
            >
                <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
                    {detailVisit && (
                        <>
                            <SheetHeader className="border-b pb-4">
                                <div className="flex flex-wrap items-center gap-2 pr-6">
                                    {detailVisit.queue_number && (
                                        <Badge
                                            variant="outline"
                                            className={`font-mono text-sm font-bold ${
                                                detailVisit.visit_category ===
                                                'PST'
                                                    ? 'border-mayura-teal bg-teal-50 text-mayura-teal dark:bg-teal-950/40'
                                                    : 'border-mayura-orange bg-orange-50 text-mayura-orange dark:bg-orange-950/40'
                                            }`}
                                        >
                                            Antrian: {detailVisit.queue_number}
                                        </Badge>
                                    )}
                                    <span className="font-mono text-sm font-semibold text-mayura-navy dark:text-white">
                                        {detailVisit.visit_code}
                                    </span>
                                    <Badge
                                        variant={statusBadgeVariant(
                                            detailVisit.status,
                                        )}
                                    >
                                        {detailVisit.status}
                                    </Badge>
                                    {(detailVisit.call_count ?? 0) > 0 && (
                                        <Badge
                                            variant="outline"
                                            className="border-mayura-gold/50 bg-amber-50 font-mono text-xs font-semibold text-mayura-gold"
                                        >
                                            Dipanggil {detailVisit.call_count}x
                                        </Badge>
                                    )}
                                    <Badge variant="outline">
                                        {detailVisit.visit_category}
                                    </Badge>
                                </div>
                                <SheetTitle className="pt-1 text-left">
                                    {detailVisit.visitor?.full_name ??
                                        'Detail Kunjungan Tamu'}
                                </SheetTitle>
                                <SheetDescription className="text-left">
                                    Tanggal Kunjungan:{' '}
                                    {formatShortDate(detailVisit.checkin_at)}
                                </SheetDescription>
                            </SheetHeader>

                            <div className="space-y-5 p-4 text-sm">
                                {/* Ringkasan 3 Tahap Waktu Layanan */}
                                <div className="rounded-xl border bg-card p-3.5">
                                    <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase">
                                        <Clock className="size-3.5 text-mayura-teal" />
                                        <span>Linimasa Waktu Layanan</span>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2">
                                        <div className="rounded-lg border bg-muted/30 p-2.5">
                                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                                                <span className="size-1.5 rounded-full bg-slate-500" />
                                                Datang
                                            </div>
                                            <div className="mt-1 font-mono text-xs font-semibold text-foreground">
                                                {formatDateTime(
                                                    detailVisit.checkin_at,
                                                )}
                                            </div>
                                            <div className="mt-0.5 text-[10px] text-muted-foreground">
                                                Selesai buku tamu
                                            </div>
                                        </div>
                                        <div className="rounded-lg border bg-teal-50/40 p-2.5 dark:bg-teal-950/20">
                                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-mayura-teal dark:text-teal-300">
                                                <span className="size-1.5 rounded-full bg-mayura-teal" />
                                                Dilayani
                                            </div>
                                            <div className="mt-1 font-mono text-xs font-semibold text-foreground">
                                                {formatDateTime(
                                                    getServedAt(detailVisit),
                                                )}
                                            </div>
                                            <div className="mt-0.5 text-[10px] text-muted-foreground">
                                                {formatDurationLabel(
                                                    detailVisit.checkin_at,
                                                    getServedAt(detailVisit),
                                                )
                                                    ? `Tunggu ${formatDurationLabel(detailVisit.checkin_at, getServedAt(detailVisit))}`
                                                    : 'Mulai dilayani'}
                                            </div>
                                        </div>
                                        <div className="rounded-lg border bg-emerald-50/40 p-2.5 dark:bg-emerald-950/20">
                                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                                                <span className="size-1.5 rounded-full bg-emerald-500" />
                                                Selesai
                                            </div>
                                            <div className="mt-1 font-mono text-xs font-semibold text-foreground">
                                                {formatDateTime(
                                                    detailVisit.checkout_at,
                                                )}
                                            </div>
                                            <div className="mt-0.5 text-[10px] text-muted-foreground">
                                                {formatDurationLabel(
                                                    getServedAt(detailVisit) ??
                                                        detailVisit.checkin_at,
                                                    detailVisit.checkout_at,
                                                )
                                                    ? `Durasi ${formatDurationLabel(getServedAt(detailVisit) ?? detailVisit.checkin_at, detailVisit.checkout_at)}`
                                                    : 'Selesai dilayani'}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <dl className="grid gap-3 rounded-xl border bg-muted/30 p-4 sm:grid-cols-2">
                                    <div className="sm:col-span-2">
                                        <dt className="text-xs text-muted-foreground">
                                            Pengunjung &amp; WA
                                        </dt>
                                        <dd className="font-medium">
                                            {detailVisit.visitor ? (
                                                <Link
                                                    href={showVisitor(
                                                        detailVisit.visitor.id,
                                                    )}
                                                    className="text-mayura-navy hover:underline dark:text-teal-300"
                                                >
                                                    {
                                                        detailVisit.visitor
                                                            .full_name
                                                    }{' '}
                                                    (
                                                    <span className="font-mono">
                                                        {
                                                            detailVisit.visitor
                                                                .phone_wa
                                                        }
                                                    </span>
                                                    )
                                                </Link>
                                            ) : (
                                                '—'
                                            )}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-xs text-muted-foreground">
                                            Tahun Lahir &amp; Gender
                                        </dt>
                                        <dd className="font-medium">
                                            <span className="font-mono">
                                                {detailVisit.visitor
                                                    ?.birth_year ?? '—'}
                                            </span>
                                            {' · '}
                                            {detailVisit.visitor?.gender === 'L'
                                                ? 'Laki-laki'
                                                : detailVisit.visitor
                                                        ?.gender === 'P'
                                                  ? 'Perempuan'
                                                  : '—'}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-xs text-muted-foreground">
                                            Email
                                        </dt>
                                        <dd className="truncate font-medium">
                                            {detailVisit.visitor?.email ?? '—'}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-xs text-muted-foreground">
                                            Pendidikan Terakhir
                                        </dt>
                                        <dd className="font-medium">
                                            {detailVisit.visitor?.education ??
                                                '—'}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-xs text-muted-foreground">
                                            Pekerjaan
                                        </dt>
                                        <dd className="font-medium">
                                            {detailVisit.visitor?.occupation ??
                                                '—'}
                                        </dd>
                                    </div>
                                    <div className="sm:col-span-2">
                                        <dt className="text-xs text-muted-foreground">
                                            Instansi
                                        </dt>
                                        <dd className="font-medium">
                                            {detailVisit.visitor
                                                ?.institution_name || '—'}
                                        </dd>
                                    </div>
                                    {detailVisit.visitor?.address && (
                                        <div className="sm:col-span-2">
                                            <dt className="text-xs text-muted-foreground">
                                                Alamat
                                            </dt>
                                            <dd className="font-medium">
                                                {detailVisit.visitor.address}
                                            </dd>
                                        </div>
                                    )}
                                    <div className="sm:col-span-2">
                                        <dt className="text-xs text-muted-foreground">
                                            Layanan / Keperluan
                                        </dt>
                                        <dd className="font-medium">
                                            {detailVisit.service_type?.name ??
                                                detailVisit.visit_category}
                                        </dd>
                                    </div>
                                    <div className="sm:col-span-2">
                                        <dt className="text-xs text-muted-foreground">
                                            Jenis Kunjungan
                                        </dt>
                                        <dd className="font-medium">
                                            {detailVisit.visit_party_type ===
                                            'KELOMPOK'
                                                ? `Kelompok (${detailVisit.male_count ?? 0} Laki-laki, ${detailVisit.female_count ?? 0} Perempuan · Total ${(detailVisit.male_count ?? 0) + (detailVisit.female_count ?? 0)} orang)`
                                                : 'Perorangan'}
                                        </dd>
                                    </div>
                                    {(detailVisit.target_unit ||
                                        detailVisit.target_employee) && (
                                        <div className="sm:col-span-2">
                                            <dt className="text-xs text-muted-foreground">
                                                Unit / Pegawai Tujuan
                                            </dt>
                                            <dd className="font-medium">
                                                {detailVisit.target_unit
                                                    ? `${detailVisit.target_unit.code} · ${detailVisit.target_unit.name}`
                                                    : ''}
                                                {detailVisit.target_employee
                                                    ? ` · ${detailVisit.target_employee.full_name}`
                                                    : ''}
                                            </dd>
                                        </div>
                                    )}
                                    {detailVisit.handler && (
                                        <div className="sm:col-span-2">
                                            <dt className="text-xs text-muted-foreground">
                                                Operator yang Melayani
                                            </dt>
                                            <dd className="font-medium">
                                                {detailVisit.handler.full_name}
                                            </dd>
                                        </div>
                                    )}
                                </dl>

                                {detailVisit.photo_url && (
                                    <div className="rounded-xl border p-3.5">
                                        <div className="mb-2 flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground uppercase">
                                            <span className="flex items-center gap-1.5">
                                                <Camera className="size-3.5 text-mayura-teal" />
                                                <span>Foto Pengunjung</span>
                                            </span>
                                            <span className="flex items-center gap-1 text-[11px] font-normal text-mayura-teal normal-case">
                                                <ZoomIn className="size-3" />
                                                Klik foto untuk perbesar
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                openPhotoPreview(detailVisit)
                                            }
                                            className="group relative block overflow-hidden rounded-lg border focus-visible:ring-2 focus-visible:ring-ring"
                                            data-test="drawer-photo-preview-btn"
                                        >
                                            <img
                                                src={detailVisit.photo_url}
                                                alt={`Foto ${detailVisit.visitor?.full_name ?? detailVisit.visit_code}`}
                                                className="max-h-56 w-auto rounded-lg object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                                            />
                                            <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-black/65 px-2 py-1 text-[11px] font-medium text-white">
                                                <ZoomIn className="size-3" />
                                                Perbesar
                                            </span>
                                        </button>
                                    </div>
                                )}

                                {(() => {
                                    const customPairs =
                                        formatCustomAnswersForDisplay(
                                            detailVisit.custom_answers,
                                            detailVisit.service_type
                                                ?.custom_fields,
                                        );
                                    if (customPairs.length === 0) {
                                        return null;
                                    }

                                    return (
                                        <div
                                            className="space-y-2.5 rounded-xl border border-mayura-teal/35 bg-teal-50/40 p-3.5 dark:bg-teal-950/20"
                                            data-test="drawer-custom-answers"
                                        >
                                            <div className="text-xs font-semibold text-mayura-teal uppercase">
                                                Jawaban Isian Khusus Layanan
                                            </div>
                                            <dl className="space-y-2">
                                                {customPairs.map((item) => (
                                                    <div key={item.key}>
                                                        <dt className="text-xs text-muted-foreground">
                                                            {item.label}
                                                        </dt>
                                                        <dd className="font-medium whitespace-pre-line text-foreground">
                                                            {item.value}
                                                        </dd>
                                                    </div>
                                                ))}
                                            </dl>
                                        </div>
                                    );
                                })()}

                                {detailVisit.purpose_detail && (
                                    <div className="rounded-xl border p-3.5">
                                        <div className="mb-1 text-xs font-semibold text-muted-foreground uppercase">
                                            Keterangan Keperluan
                                        </div>
                                        <p className="whitespace-pre-line">
                                            {detailVisit.purpose_detail}
                                        </p>
                                    </div>
                                )}

                                {detailVisit.attachment_url && (
                                    <Button variant="outline" size="sm" asChild>
                                        <a
                                            href={detailVisit.attachment_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            <FileText className="mr-1.5 size-4" />
                                            Lihat Surat Pengantar
                                        </a>
                                    </Button>
                                )}

                                {detailVisit.linked_request && (
                                    <div className="rounded-xl border border-mayura-teal/40 bg-teal-50/50 p-3.5 dark:bg-teal-950/20">
                                        <div className="text-xs text-muted-foreground">
                                            Tiket Layanan Tertaut
                                        </div>
                                        <Link
                                            href={showRequest.url(
                                                detailVisit.linked_request.id,
                                            )}
                                            className="mt-1 inline-block font-mono text-sm font-bold text-mayura-teal hover:underline"
                                        >
                                            {
                                                detailVisit.linked_request
                                                    .ticket_number
                                            }
                                        </Link>
                                        <div className="text-xs text-muted-foreground">
                                            PIN:{' '}
                                            <span className="font-mono font-semibold">
                                                {
                                                    detailVisit.linked_request
                                                        .tracking_pin
                                                }
                                            </span>{' '}
                                            ·{' '}
                                            {
                                                detailVisit.linked_request
                                                    .current_status
                                            }
                                        </div>
                                    </div>
                                )}

                                {canUpdate &&
                                    detailVisit.status !== 'BATAL' && (
                                        <form
                                            onSubmit={handleFollowUpSubmit}
                                            className="space-y-3 rounded-xl border bg-muted/25 p-4"
                                            data-test="drawer-followup-form"
                                        >
                                            <div className="flex items-center gap-1.5 text-xs font-semibold text-mayura-navy uppercase dark:text-teal-300">
                                                <ClipboardCheck className="size-4 text-mayura-teal" />
                                                <span>
                                                    Operator &amp; Tindak Lanjut
                                                </span>
                                            </div>
                                            <div className="grid gap-1.5">
                                                <Label
                                                    htmlFor="drawer-handler"
                                                    className="text-xs"
                                                >
                                                    Operator yang Melayani
                                                </Label>
                                                <Select
                                                    value={
                                                        followUpForm.data
                                                            .handled_by ||
                                                        'none'
                                                    }
                                                    onValueChange={(value) =>
                                                        followUpForm.setData(
                                                            'handled_by',
                                                            value === 'none'
                                                                ? ''
                                                                : value,
                                                        )
                                                    }
                                                >
                                                    <SelectTrigger
                                                        id="drawer-handler"
                                                        className="bg-card"
                                                    >
                                                        <SelectValue placeholder="Pilih operator" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="none">
                                                            Belum ditentukan
                                                        </SelectItem>
                                                        {getHandlersForSatker(
                                                            detailVisit.satker_id,
                                                        ).map((op) => (
                                                            <SelectItem
                                                                key={op.id}
                                                                value={String(
                                                                    op.id,
                                                                )}
                                                            >
                                                                {op.full_name}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                                <InputError
                                                    message={
                                                        followUpForm.errors
                                                            .handled_by
                                                    }
                                                />
                                            </div>
                                            <div className="grid gap-1.5">
                                                <Label
                                                    htmlFor="drawer-follow-up"
                                                    className="text-xs"
                                                >
                                                    Catatan Tindak Lanjut
                                                </Label>
                                                <textarea
                                                    id="drawer-follow-up"
                                                    rows={3}
                                                    value={
                                                        followUpForm.data
                                                            .follow_up_note
                                                    }
                                                    onChange={(e) =>
                                                        followUpForm.setData(
                                                            'follow_up_note',
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Catat hasil pelayanan, data yang diberikan, atau tindak lanjut lainnya..."
                                                    className="flex w-full rounded-md border border-input bg-card px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                                                />
                                                <InputError
                                                    message={
                                                        followUpForm.errors
                                                            .follow_up_note
                                                    }
                                                />
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <Button
                                                    type="submit"
                                                    size="sm"
                                                    disabled={
                                                        followUpForm.processing
                                                    }
                                                    data-test="save-followup-btn"
                                                >
                                                    {followUpForm.processing
                                                        ? 'Menyimpan...'
                                                        : 'Simpan Tindak Lanjut'}
                                                </Button>
                                                {followUpForm.recentlySuccessful && (
                                                    <span className="text-xs text-emerald-600">
                                                        Tersimpan.
                                                    </span>
                                                )}
                                            </div>
                                        </form>
                                    )}

                                {detailVisit.status === 'SELESAI' &&
                                    (() => {
                                        const detailFeedback =
                                            getVisitFeedback(detailVisit);
                                        const targetSlug =
                                            detailVisit.satker?.slug ??
                                            displaySatkerSlug;

                                        if (detailFeedback) {
                                            const staffScore =
                                                detailFeedback.staff_rating ??
                                                detailFeedback.rating;
                                            const facilityScore =
                                                detailFeedback.facility_rating ??
                                                detailFeedback.rating;

                                            return (
                                                <div
                                                    className="space-y-2 rounded-xl border border-emerald-400/50 bg-emerald-50/40 p-4 dark:bg-emerald-950/20"
                                                    data-test="drawer-feedback-filled"
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 uppercase dark:text-emerald-300">
                                                            <MessageSquareHeart className="size-4" />
                                                            <span>
                                                                Survei Kepuasan
                                                                Masyarakat
                                                            </span>
                                                        </div>
                                                        <Badge className="bg-emerald-600 text-white">
                                                            <Star className="mr-1 size-3 fill-amber-300 text-amber-200" />
                                                            {Number(
                                                                detailFeedback.rating,
                                                            ).toFixed(1)}{' '}
                                                            / 5
                                                        </Badge>
                                                    </div>
                                                    <div className="grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                                                        <div>
                                                            Petugas:{' '}
                                                            <strong className="text-foreground">
                                                                {staffScore} / 5
                                                            </strong>
                                                        </div>
                                                        <div>
                                                            Sarana &amp;
                                                            Prasarana:{' '}
                                                            <strong className="text-foreground">
                                                                {facilityScore}{' '}
                                                                / 5
                                                            </strong>
                                                        </div>
                                                    </div>
                                                    {detailFeedback.comment && (
                                                        <p className="text-xs text-muted-foreground italic">
                                                            &ldquo;
                                                            {
                                                                detailFeedback.comment
                                                            }
                                                            &rdquo;
                                                        </p>
                                                    )}
                                                </div>
                                            );
                                        }

                                        return (
                                            <div
                                                className="space-y-3 rounded-xl border border-amber-400/60 bg-amber-50/50 p-4 dark:border-amber-700 dark:bg-amber-950/20"
                                                data-test="drawer-feedback-pending"
                                            >
                                                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 uppercase dark:text-amber-300">
                                                    <MessageSquareHeart className="size-4" />
                                                    <span>
                                                        Survei Kepuasan Belum
                                                        Diisi
                                                    </span>
                                                </div>
                                                <p className="text-xs text-muted-foreground">
                                                    Pengunjung belum memberikan
                                                    penilaian petugas serta
                                                    sarana dan prasarana untuk
                                                    kunjungan ini.
                                                </p>
                                                {detailVisit.feedback_reminded_at && (
                                                    <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                                                        Pengingat terakhir
                                                        dikirim:{' '}
                                                        {formatDateTime(
                                                            detailVisit.feedback_reminded_at,
                                                        )}
                                                    </p>
                                                )}
                                                <div className="flex flex-wrap gap-2">
                                                    {canUpdate && (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            disabled={
                                                                remindingVisitId ===
                                                                detailVisit.id
                                                            }
                                                            className="bg-amber-600 text-white hover:bg-amber-700"
                                                            onClick={() =>
                                                                handleRemindFeedback(
                                                                    detailVisit,
                                                                )
                                                            }
                                                            data-test={`drawer-remind-feedback-${detailVisit.id}`}
                                                        >
                                                            <BellRing className="mr-1.5 size-3.5" />
                                                            {remindingVisitId ===
                                                            detailVisit.id
                                                                ? 'Mengirim Pengingat...'
                                                                : detailVisit.feedback_reminded_at
                                                                  ? 'Ingatkan Kembali'
                                                                  : 'Ingatkan Isi Penilaian'}
                                                        </Button>
                                                    )}
                                                    {targetSlug && (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            asChild
                                                        >
                                                            <a
                                                                href={createPublicFeedback.url(
                                                                    targetSlug,
                                                                    {
                                                                        query: {
                                                                            visit: detailVisit.visit_code,
                                                                        },
                                                                    },
                                                                )}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                            >
                                                                <ExternalLink className="mr-1.5 size-3.5" />
                                                                Buka Tautan SKM
                                                            </a>
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })()}

                                {detailVisit.status === 'SELESAI' && (
                                    <div
                                        className="space-y-3 rounded-xl border border-indigo-400/50 bg-indigo-50/40 p-4 dark:border-indigo-800 dark:bg-indigo-950/20"
                                        data-test="drawer-skd-section"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-800 uppercase dark:text-indigo-300">
                                                <ClipboardCheck className="size-4" />
                                                <span>
                                                    Survei Kebutuhan Data (SKD)
                                                </span>
                                            </div>
                                            {detailVisit.is_skd_respondent && (
                                                <Badge className="bg-indigo-600 text-white">
                                                    Responden SKD
                                                    {(detailVisit.skd_sent_count ?? 0) > 1
                                                        ? ` (${detailVisit.skd_sent_count}x)`
                                                        : ''}
                                                </Badge>
                                            )}
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            {detailVisit.is_skd_respondent
                                                ? `Link SKD terakhir dikirim: ${detailVisit.skd_sent_at ? formatDateTime(detailVisit.skd_sent_at) : '-'}.`
                                                : 'Kirim tautan Survei Kebutuhan Data (SKD) melalui WhatsApp & Email untuk menandai kunjungan ini sebagai Responden SKD.'}
                                        </p>
                                        {canUpdate && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                disabled={
                                                    sendingSkdVisitId ===
                                                    detailVisit.id
                                                }
                                                className="bg-indigo-600 text-white hover:bg-indigo-700"
                                                onClick={() =>
                                                    handleSendSkd(detailVisit)
                                                }
                                                data-test={`drawer-send-skd-visit-${detailVisit.id}`}
                                            >
                                                <Send className="mr-1.5 size-3.5" />
                                                {sendingSkdVisitId ===
                                                detailVisit.id
                                                    ? 'Mengirim Link SKD...'
                                                    : detailVisit.is_skd_respondent
                                                      ? 'Kirim Ulang Link SKD'
                                                      : 'Kirim Link SKD'}
                                            </Button>
                                        )}
                                    </div>
                                )}

                                {(!canUpdate ||
                                    detailVisit.status === 'BATAL') &&
                                    detailVisit.follow_up_note && (
                                        <div className="rounded-xl border p-3.5">
                                            <div className="mb-1 text-xs font-semibold text-muted-foreground uppercase">
                                                Tindak Lanjut
                                            </div>
                                            <p className="whitespace-pre-line">
                                                {detailVisit.follow_up_note}
                                            </p>
                                        </div>
                                    )}

                                {canUpdate &&
                                    (detailVisit.status === 'MENUNGGU' ||
                                        detailVisit.status === 'DILAYANI') && (
                                        <div className="space-y-2 border-t pt-4">
                                            <div className="text-xs font-semibold text-muted-foreground uppercase">
                                                Aksi Cepat Petugas
                                            </div>
                                            <div className="flex flex-wrap gap-2">
                                                {detailVisit.status ===
                                                    'MENUNGGU' && (
                                                    <Button
                                                        size="sm"
                                                        className="bg-mayura-navy text-white hover:bg-mayura-navy/90"
                                                        onClick={() =>
                                                            handleStatusChange(
                                                                detailVisit,
                                                                'DILAYANI',
                                                            )
                                                        }
                                                    >
                                                        <Play className="mr-1 size-3.5" />
                                                        Panggil / Layani
                                                    </Button>
                                                )}
                                                {detailVisit.status ===
                                                    'DILAYANI' &&
                                                    detailVisit.visit_category ===
                                                        'PST' && (
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            className="border-mayura-gold/60 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                                            onClick={() =>
                                                                handleRecall(
                                                                    detailVisit,
                                                                )
                                                            }
                                                            data-test={`drawer-recall-visit-${detailVisit.id}`}
                                                        >
                                                            <Volume2 className="mr-1 size-3.5 text-mayura-gold" />
                                                            Panggil Ulang
                                                        </Button>
                                                    )}
                                                <Button
                                                    size="sm"
                                                    variant="secondary"
                                                    onClick={() =>
                                                        openCompleteModal(
                                                            detailVisit,
                                                        )
                                                    }
                                                    data-test={`drawer-complete-visit-${detailVisit.id}`}
                                                >
                                                    <CheckCheck className="mr-1 size-3.5" />
                                                    Tandai Selesai
                                                </Button>
                                                {canEscalate &&
                                                    detailVisit.visit_category ===
                                                        'PST' &&
                                                    detailVisit.linked_request_id ===
                                                        null && (
                                                        <Button
                                                            size="sm"
                                                            className="bg-mayura-teal text-white hover:bg-teal-600"
                                                            onClick={() => {
                                                                const target =
                                                                    detailVisit;
                                                                setDetailVisitId(
                                                                    null,
                                                                );
                                                                openEscalateModal(
                                                                    target,
                                                                );
                                                            }}
                                                        >
                                                            <TicketPlus className="mr-1 size-3.5" />
                                                            Buat Tiket Lanjutan
                                                        </Button>
                                                    )}
                                            </div>
                                        </div>
                                    )}
                            </div>
                        </>
                    )}
                </SheetContent>
            </Sheet>

            {/* Modal Input Manual Resepsionis */}
            <Dialog open={manualOpen} onOpenChange={setManualOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Input Kunjungan Manual Lobi</DialogTitle>
                        <DialogDescription>
                            Catat tamu walk-in langsung oleh petugas resepsionis
                            (auto-fill profil berdasarkan nomor WA).
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleManualSubmit} className="space-y-4">
                        {showSatkerField && (
                            <div className="grid gap-2">
                                <Label htmlFor="m-satker">Satker</Label>
                                <Select
                                    value={manualForm.data.satker_id}
                                    onValueChange={(value) =>
                                        manualForm.setData((prev) => ({
                                            ...prev,
                                            satker_id: value,
                                            service_type_id: '',
                                            target_unit_id: '',
                                            target_employee_id: '',
                                        }))
                                    }
                                >
                                    <SelectTrigger id="m-satker">
                                        <SelectValue placeholder="Pilih Satker" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {satkers.map((satker) => (
                                            <SelectItem
                                                key={satker.id}
                                                value={String(satker.id)}
                                            >
                                                {satker.code} — {satker.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError
                                    message={manualForm.errors.satker_id}
                                />
                            </div>
                        )}

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="m-wa">Nomor WhatsApp *</Label>
                                <div className="flex gap-2">
                                    <WhatsAppPhoneInput
                                        id="m-wa"
                                        value={manualForm.data.phone_wa}
                                        onChange={(val) =>
                                            manualForm.setData('phone_wa', val)
                                        }
                                        required
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="icon"
                                        onClick={() =>
                                            void triggerLookup(
                                                manualForm.data.phone_wa,
                                                true,
                                            )
                                        }
                                    >
                                        {lookupStatus === 'loading' ? (
                                            <Loader2 className="size-4 animate-spin" />
                                        ) : (
                                            <Search className="size-4" />
                                        )}
                                    </Button>
                                </div>
                                <p className="text-[11px] text-muted-foreground">
                                    Mendukung nomor Indonesia (08...) maupun
                                    internasional (+60, +65, +81, dll.).
                                </p>
                                {lookupStatus === 'found' && (
                                    <p className="flex items-center gap-1 text-xs text-emerald-600">
                                        <Sparkles className="size-3" />
                                        Pengunjung ditemukan &amp; terisi
                                        otomatis
                                    </p>
                                )}
                                <InputError
                                    message={manualForm.errors.phone_wa}
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="m-name">Nama Lengkap *</Label>
                                <Input
                                    id="m-name"
                                    value={manualForm.data.full_name}
                                    onChange={(e) =>
                                        manualForm.setData(
                                            'full_name',
                                            e.target.value,
                                        )
                                    }
                                    required
                                />
                                <InputError
                                    message={manualForm.errors.full_name}
                                />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-3">
                            <div className="grid gap-2">
                                <Label htmlFor="m-birth-year">
                                    Tahun Lahir
                                </Label>
                                <Input
                                    id="m-birth-year"
                                    type="number"
                                    min={1920}
                                    max={currentYear}
                                    placeholder="1995"
                                    value={manualForm.data.birth_year}
                                    onChange={(e) =>
                                        manualForm.setData(
                                            'birth_year',
                                            e.target.value,
                                        )
                                    }
                                    className="font-mono"
                                />
                                <InputError
                                    message={manualForm.errors.birth_year}
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="m-gender">Jenis Kelamin</Label>
                                <Select
                                    value={manualForm.data.gender || undefined}
                                    onValueChange={(value) =>
                                        manualForm.setData('gender', value)
                                    }
                                >
                                    <SelectTrigger id="m-gender">
                                        <SelectValue placeholder="Pilih jenis kelamin" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {genders.map((g) => (
                                            <SelectItem
                                                key={g.value}
                                                value={g.value}
                                            >
                                                {g.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError
                                    message={manualForm.errors.gender}
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="m-education">
                                    Pendidikan Terakhir
                                </Label>
                                <Select
                                    value={
                                        manualForm.data.education || undefined
                                    }
                                    onValueChange={(value) =>
                                        manualForm.setData('education', value)
                                    }
                                >
                                    <SelectTrigger id="m-education">
                                        <SelectValue placeholder="Pilih pendidikan" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {educations.map((ed) => (
                                            <SelectItem
                                                key={ed.value}
                                                value={ed.value}
                                            >
                                                {ed.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError
                                    message={manualForm.errors.education}
                                />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid min-w-0 gap-2">
                                <Label htmlFor="m-occ">Pekerjaan</Label>
                                <Select
                                    value={
                                        manualForm.data.occupation || undefined
                                    }
                                    onValueChange={(value) =>
                                        manualForm.setData('occupation', value)
                                    }
                                >
                                    <SelectTrigger id="m-occ">
                                        <SelectValue placeholder="Pilih pekerjaan" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {occupations.map((occ) => (
                                            <SelectItem
                                                key={occ.value}
                                                value={occ.value}
                                            >
                                                {occ.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError
                                    message={manualForm.errors.occupation}
                                />
                            </div>

                            <div className="grid min-w-0 gap-2">
                                <Label htmlFor="m-inst-name">
                                    Nama Instansi
                                </Label>
                                <Input
                                    id="m-inst-name"
                                    value={manualForm.data.institution_name}
                                    onChange={(e) =>
                                        manualForm.setData(
                                            'institution_name',
                                            e.target.value,
                                        )
                                    }
                                />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="m-email">Email</Label>
                                <Input
                                    id="m-email"
                                    type="email"
                                    value={manualForm.data.email}
                                    onChange={(e) =>
                                        manualForm.setData(
                                            'email',
                                            e.target.value,
                                        )
                                    }
                                />
                                <InputError message={manualForm.errors.email} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="m-address">Alamat</Label>
                                <Input
                                    id="m-address"
                                    value={manualForm.data.address}
                                    onChange={(e) =>
                                        manualForm.setData(
                                            'address',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Alamat singkat pengunjung"
                                />
                                <InputError
                                    message={manualForm.errors.address}
                                />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="m-cat">Jalur Kunjungan *</Label>
                                <Select
                                    value={manualForm.data.visit_category}
                                    onValueChange={(value) => {
                                        const cat = value as
                                            | 'PST'
                                            | 'URUSAN_KANTOR';
                                        const firstSvc = serviceTypes.find(
                                            (s) =>
                                                (!manualForm.data.satker_id ||
                                                    String(s.satker_id) ===
                                                        manualForm.data
                                                            .satker_id) &&
                                                s.category === cat,
                                        );
                                        manualForm.setData((prev) => ({
                                            ...prev,
                                            visit_category: cat,
                                            service_type_id: firstSvc
                                                ? String(firstSvc.id)
                                                : '',
                                            custom_answers: {},
                                            target_unit_id: '',
                                            target_employee_id: '',
                                        }));
                                    }}
                                >
                                    <SelectTrigger id="m-cat">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="PST">PST</SelectItem>
                                        <SelectItem value="URUSAN_KANTOR">
                                            URUSAN_KANTOR
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError
                                    message={manualForm.errors.visit_category}
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="m-service">
                                    Jenis Layanan / Keperluan *
                                </Label>
                                <Select
                                    value={manualForm.data.service_type_id}
                                    onValueChange={(value) =>
                                        manualForm.setData((prev) => ({
                                            ...prev,
                                            service_type_id: value,
                                            custom_answers: {},
                                        }))
                                    }
                                >
                                    <SelectTrigger id="m-service">
                                        <SelectValue placeholder="Pilih layanan" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {scopedServices.map((svc) => (
                                            <SelectItem
                                                key={svc.id}
                                                value={String(svc.id)}
                                            >
                                                {svc.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError
                                    message={manualForm.errors.service_type_id}
                                />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-3">
                            <div className="grid gap-2">
                                <Label htmlFor="m-party-type">
                                    Jenis Kunjungan *
                                </Label>
                                <Select
                                    value={manualForm.data.visit_party_type}
                                    onValueChange={(value) => {
                                        const pt = value as
                                            | 'PERORANGAN'
                                            | 'KELOMPOK';
                                        manualForm.setData((prev) => ({
                                            ...prev,
                                            visit_party_type: pt,
                                            male_count:
                                                pt === 'PERORANGAN'
                                                    ? '0'
                                                    : prev.male_count,
                                            female_count:
                                                pt === 'PERORANGAN'
                                                    ? '0'
                                                    : prev.female_count,
                                        }));
                                    }}
                                >
                                    <SelectTrigger id="m-party-type">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="PERORANGAN">
                                            Perorangan
                                        </SelectItem>
                                        <SelectItem value="KELOMPOK">
                                            Kelompok / Rombongan
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError
                                    message={manualForm.errors.visit_party_type}
                                />
                            </div>

                            {manualForm.data.visit_party_type ===
                                'KELOMPOK' && (
                                <>
                                    <div className="grid gap-2">
                                        <Label htmlFor="m-male-count">
                                            Jumlah Laki-laki *
                                        </Label>
                                        <Input
                                            id="m-male-count"
                                            type="number"
                                            min={0}
                                            max={500}
                                            value={manualForm.data.male_count}
                                            onChange={(e) =>
                                                manualForm.setData(
                                                    'male_count',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                        <InputError
                                            message={
                                                manualForm.errors.male_count
                                            }
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="m-female-count">
                                            Jumlah Perempuan *
                                        </Label>
                                        <Input
                                            id="m-female-count"
                                            type="number"
                                            min={0}
                                            max={500}
                                            value={manualForm.data.female_count}
                                            onChange={(e) =>
                                                manualForm.setData(
                                                    'female_count',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                        <InputError
                                            message={
                                                manualForm.errors.female_count
                                            }
                                        />
                                    </div>
                                </>
                            )}
                        </div>

                        <CustomFieldsRenderer
                            serviceName={selectedManualService?.name}
                            fields={selectedManualService?.custom_fields}
                            values={manualForm.data.custom_answers}
                            onChange={(key, value) =>
                                manualForm.setData((prev) => ({
                                    ...prev,
                                    custom_answers: {
                                        ...prev.custom_answers,
                                        [key]: value,
                                    },
                                }))
                            }
                            errors={manualForm.errors}
                            idPrefix="m-cf"
                        />

                        {manualForm.data.visit_category === 'URUSAN_KANTOR' && (
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="m-unit">Unit Tujuan</Label>
                                    <Select
                                        value={
                                            manualForm.data.target_unit_id ||
                                            'none'
                                        }
                                        onValueChange={(value) =>
                                            manualForm.setData((prev) => ({
                                                ...prev,
                                                target_unit_id:
                                                    value === 'none'
                                                        ? ''
                                                        : value,
                                                target_employee_id: '',
                                            }))
                                        }
                                    >
                                        <SelectTrigger id="m-unit">
                                            <SelectValue placeholder="Pilih unit" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">
                                                Pilih Unit
                                            </SelectItem>
                                            {scopedUnits.map((unit) => (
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
                                        message={
                                            manualForm.errors.target_unit_id
                                        }
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="m-emp">
                                        Pegawai Tujuan
                                    </Label>
                                    <Select
                                        value={
                                            manualForm.data
                                                .target_employee_id || 'none'
                                        }
                                        onValueChange={(value) =>
                                            manualForm.setData(
                                                'target_employee_id',
                                                value === 'none' ? '' : value,
                                            )
                                        }
                                    >
                                        <SelectTrigger id="m-emp">
                                            <SelectValue placeholder="Pilih pegawai" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">
                                                Siapa saja di unit
                                            </SelectItem>
                                            {scopedEmployees.map((emp) => (
                                                <SelectItem
                                                    key={emp.id}
                                                    value={String(emp.id)}
                                                >
                                                    {emp.full_name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError
                                        message={
                                            manualForm.errors.target_employee_id
                                        }
                                    />
                                </div>
                            </div>
                        )}

                        <div className="grid gap-2">
                            <Label htmlFor="m-purpose">
                                Keterangan Keperluan *
                            </Label>
                            <textarea
                                id="m-purpose"
                                rows={3}
                                required
                                value={manualForm.data.purpose_detail}
                                onChange={(e) =>
                                    manualForm.setData(
                                        'purpose_detail',
                                        e.target.value,
                                    )
                                }
                                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                            />
                            <InputError
                                message={manualForm.errors.purpose_detail}
                            />
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setManualOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={manualForm.processing}
                            >
                                {manualForm.processing
                                    ? 'Menyimpan...'
                                    : 'Simpan Kunjungan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal Eskalasi PST ke Tiket Tracking */}
            <Dialog
                open={escalatingVisit !== null}
                onOpenChange={(open) => {
                    if (!open) setEscalatingVisit(null);
                }}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Buat Tiket Layanan Lanjutan</DialogTitle>
                        <DialogDescription>
                            Eskalasi kunjungan{' '}
                            <span className="font-mono font-semibold text-foreground">
                                {escalatingVisit?.visit_code}
                            </span>{' '}
                            ({escalatingVisit?.visitor?.full_name}) menjadi
                            tiket layanan lanjutan (Walk-in PST). PIN lacak
                            otomatis menggunakan 4 digit akhir WhatsApp
                            pengunjung.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleEscalateSubmit} className="space-y-4">
                        <div className="grid min-w-0 gap-2">
                            <Label htmlFor="esc-service">
                                Jenis Layanan PST
                            </Label>
                            <Select
                                value={escalateForm.data.service_type_id}
                                onValueChange={(value) =>
                                    escalateForm.setData(
                                        'service_type_id',
                                        value,
                                    )
                                }
                            >
                                <SelectTrigger
                                    id="esc-service"
                                    className="w-full"
                                >
                                    <SelectValue placeholder="Pilih layanan PST" />
                                </SelectTrigger>
                                <SelectContent>
                                    {escalateServices.map((svc) => (
                                        <SelectItem
                                            key={svc.id}
                                            value={String(svc.id)}
                                        >
                                            {svc.name} (SLA {svc.sla_days} hari kerja)
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError
                                message={escalateForm.errors.service_type_id}
                            />
                        </div>

                        <div className="grid min-w-0 gap-2">
                            <Label htmlFor="esc-subject">
                                Subjek Permohonan
                            </Label>
                            <Input
                                id="esc-subject"
                                value={escalateForm.data.subject}
                                onChange={(e) =>
                                    escalateForm.setData(
                                        'subject',
                                        e.target.value,
                                    )
                                }
                                placeholder="Contoh: Permintaan Tabel Mikro SUSENAS 2025"
                            />
                            <InputError message={escalateForm.errors.subject} />
                        </div>

                        <div className="grid min-w-0 gap-2">
                            <Label htmlFor="esc-desc">Rincian Kebutuhan</Label>
                            <textarea
                                id="esc-desc"
                                rows={3}
                                value={escalateForm.data.description}
                                onChange={(e) =>
                                    escalateForm.setData(
                                        'description',
                                        e.target.value,
                                    )
                                }
                                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                            />
                            <InputError
                                message={escalateForm.errors.description}
                            />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid min-w-0 gap-2">
                                <Label htmlFor="esc-unit">Unit Pelaksana</Label>
                                <Select
                                    value={
                                        escalateForm.data.assigned_unit_id ||
                                        'none'
                                    }
                                    onValueChange={(value) =>
                                        escalateForm.setData(
                                            'assigned_unit_id',
                                            value === 'none' ? '' : value,
                                        )
                                    }
                                >
                                    <SelectTrigger
                                        id="esc-unit"
                                        className="w-full"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">
                                            Belum ditentukan
                                        </SelectItem>
                                        {escalateUnits.map((u) => (
                                            <SelectItem
                                                key={u.id}
                                                value={String(u.id)}
                                            >
                                                {u.code} — {u.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError
                                    message={
                                        escalateForm.errors.assigned_unit_id
                                    }
                                />
                            </div>

                            <div className="grid min-w-0 gap-2">
                                <Label htmlFor="esc-assignee">
                                    Petugas Penanggung Jawab
                                </Label>
                                <Select
                                    value={
                                        escalateForm.data.assigned_to || 'none'
                                    }
                                    onValueChange={(value) =>
                                        escalateForm.setData(
                                            'assigned_to',
                                            value === 'none' ? '' : value,
                                        )
                                    }
                                >
                                    <SelectTrigger
                                        id="esc-assignee"
                                        className="w-full"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">
                                            Belum ditugaskan
                                        </SelectItem>
                                        {escalateEmployees.map((emp) => (
                                            <SelectItem
                                                key={emp.id}
                                                value={String(emp.id)}
                                            >
                                                {emp.full_name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError
                                    message={escalateForm.errors.assigned_to}
                                />
                            </div>
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEscalatingVisit(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={escalateForm.processing}
                                data-test="confirm-escalate-btn"
                            >
                                {escalateForm.processing
                                    ? 'Membuat Tiket...'
                                    : 'Konfirmasi & Buat Tiket'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal Selesaikan Kunjungan + Catat Operator & Tindak Lanjut */}
            <Dialog
                open={completingVisit !== null}
                onOpenChange={(open) => {
                    if (!open) setCompletingVisit(null);
                }}
            >
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <ClipboardCheck className="size-5 text-mayura-teal" />
                            <span>Selesaikan Pelayanan Kunjungan</span>
                        </DialogTitle>
                        <DialogDescription>
                            Pilih operator yang melayani dan catat tindak lanjut
                            untuk kunjungan{' '}
                            <span className="font-mono font-semibold">
                                {completingVisit?.visit_code}
                            </span>{' '}
                            ({completingVisit?.visitor?.full_name}). Anda tetap
                            dapat memperbarui tindak lanjut kapan saja dari
                            panel detail.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleCompleteSubmit} className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="complete-handler">
                                Operator yang Melayani
                            </Label>
                            <Select
                                value={completeForm.data.handled_by || 'none'}
                                onValueChange={(value) =>
                                    completeForm.setData(
                                        'handled_by',
                                        value === 'none' ? '' : value,
                                    )
                                }
                            >
                                <SelectTrigger id="complete-handler">
                                    <SelectValue placeholder="Pilih operator" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="none">
                                        Otomatis (Petugas saat ini)
                                    </SelectItem>
                                    {getHandlersForSatker(
                                        completingVisit?.satker_id,
                                    ).map((op) => (
                                        <SelectItem
                                            key={op.id}
                                            value={String(op.id)}
                                        >
                                            {op.full_name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError
                                message={completeForm.errors.handled_by}
                            />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="complete-followup">
                                Tindak Lanjut yang Diberikan (Opsional)
                            </Label>
                            <textarea
                                id="complete-followup"
                                rows={4}
                                value={completeForm.data.follow_up_note}
                                onChange={(e) =>
                                    completeForm.setData(
                                        'follow_up_note',
                                        e.target.value,
                                    )
                                }
                                placeholder="Contoh: Data inflasi bulanan telah diberikan via tautan publikasi BPS, pengunjung diarahkan membuat tiket konsultasi..."
                                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                            />
                            <InputError
                                message={completeForm.errors.follow_up_note}
                            />
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setCompletingVisit(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={completeForm.processing}
                                data-test="confirm-complete-visit-btn"
                            >
                                {completeForm.processing
                                    ? 'Menyimpan...'
                                    : 'Tandai Selesai'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Lightbox Perbesar Foto Pengunjung */}
            <Dialog
                open={photoPreview !== null}
                onOpenChange={(open) => {
                    if (!open) setPhotoPreview(null);
                }}
            >
                <DialogContent
                    className="sm:max-w-2xl"
                    data-test="visit-photo-lightbox"
                >
                    {photoPreview && (
                        <>
                            <DialogHeader>
                                <DialogTitle className="flex items-center gap-2">
                                    <Camera className="size-5 text-mayura-teal" />
                                    <span>
                                        Foto Pengunjung — {photoPreview.title}
                                    </span>
                                </DialogTitle>
                                <DialogDescription>
                                    {photoPreview.subtitle}
                                </DialogDescription>
                            </DialogHeader>
                            <div className="flex items-center justify-center rounded-xl border bg-muted/25 p-2">
                                <img
                                    src={photoPreview.url}
                                    alt={`Foto ${photoPreview.title}`}
                                    className="max-h-[70vh] w-full rounded-lg object-contain"
                                />
                            </div>
                            <DialogFooter>
                                <Button variant="outline" asChild>
                                    <a
                                        href={photoPreview.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <ExternalLink className="mr-1.5 size-4" />
                                        Buka di Tab Baru
                                    </a>
                                </Button>
                                <Button
                                    type="button"
                                    onClick={() => setPhotoPreview(null)}
                                >
                                    Tutup
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </DialogContent>
            </Dialog>

            <ConfirmDeleteDialog
                open={deletingVisit !== null}
                onOpenChange={(open) => {
                    if (!open) setDeletingVisit(null);
                }}
                title="Hapus Data Kunjungan?"
                description={
                    deletingVisit
                        ? `Yakin ingin menghapus data kunjungan ${deletingVisit.visit_code} (${deletingVisit.visitor?.full_name ?? 'Tamu'})?`
                        : ''
                }
                deleteUrl={
                    deletingVisit ? destroyVisit.url(deletingVisit.id) : null
                }
            />
        </>
    );
}

VisitsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Operasional Kunjungan', href: index() },
    ],
};
