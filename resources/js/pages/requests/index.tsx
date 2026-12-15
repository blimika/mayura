import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowUpRight,
    BellRing,
    CalendarClock,
    CheckCircle2,
    ClipboardCheck,
    Clock,
    Hand,
    Lock,
    MessageSquareHeart,
    PanelRightOpen,
    RefreshCw,
    Search,
    Send,
    Star,
    Ticket,
    Trash2,
    UserCog,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import InputError from '@/components/input-error';
import { PaginationBar } from '@/components/pagination-bar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import {
    REQUEST_CHANNEL_LABELS,
    formatRequestDate,
    formatRequestDateTime,
    requestStatusBadgeClass,
    slaBadgeClass,
} from '@/lib/service-request-badges';
import { dashboard } from '@/routes';
import {
    assign,
    claim,
    destroy as destroyRequest,
    index,
    remindFeedback,
    sendSkd,
    show,
    updateStatus,
} from '@/routes/requests';
import type {
    PaginatedData,
    PublicEmployeeOption,
    RequestStatus,
    SelectOption,
    ServiceRequestListItem,
    ServiceRequestStats,
} from '@/types';

type Props = {
    requests: PaginatedData<ServiceRequestListItem>;
    stats: ServiceRequestStats;
    filters: {
        search: string;
        status: string;
        sla: string;
    };
    statuses: SelectOption[];
    employees: PublicEmployeeOption[];
};

export default function ServiceRequestsIndex({
    requests,
    stats,
    filters,
    statuses,
    employees,
}: Props) {
    const [search, setSearch] = useState(filters.search);
    const [statusFilter, setStatusFilter] = useState(filters.status || 'all');
    const [deletingItem, setDeletingItem] =
        useState<ServiceRequestListItem | null>(null);
    const [slaFilter, setSlaFilter] = useState(filters.sla || 'all');

    const [drawerItem, setDrawerItem] = useState<ServiceRequestListItem | null>(
        null,
    );
    const [drawerSection, setDrawerSection] = useState<
        'overview' | 'assign' | 'status'
    >('overview');
    const [sendingSkdId, setSendingSkdId] = useState<number | null>(null);
    const [remindingFeedbackId, setRemindingFeedbackId] = useState<
        number | null
    >(null);
    const [claimingId, setClaimingId] = useState<number | null>(null);

    const handleRemindFeedback = (item: ServiceRequestListItem) => {
        setRemindingFeedbackId(item.id);
        router.post(
            remindFeedback.url(item.id),
            {},
            {
                preserveScroll: true,
                onError: (errors) => {
                    const first = Object.values(errors)[0];
                    if (first) toast.error(first);
                },
                onFinish: () => setRemindingFeedbackId(null),
            },
        );
    };

    const handleClaim = (item: ServiceRequestListItem) => {
        setClaimingId(item.id);
        router.post(
            claim.url(item.id),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    if (drawerItem?.id === item.id) {
                        setDrawerItem(null);
                    }
                },
                onError: (errors) => {
                    const first = Object.values(errors)[0];
                    if (first) toast.error(first);
                },
                onFinish: () => setClaimingId(null),
            },
        );
    };

    const handleSendSkd = (item: ServiceRequestListItem) => {
        setSendingSkdId(item.id);
        router.post(
            sendSkd.url(item.id),
            {},
            {
                preserveScroll: true,
                onError: (errors) => {
                    const first = Object.values(errors)[0];
                    if (first) toast.error(first);
                },
                onFinish: () => setSendingSkdId(null),
            },
        );
    };

    const assignForm = useForm({
        assigned_to: '',
        internal_note: '',
    });

    const statusForm = useForm({
        status: '' as RequestStatus | '',
        public_note: '',
        internal_note: '',
        is_visible_to_visitor: true,
        result_file: null as File | null,
    });

    const applyFilters = (
        overrides: Partial<{
            search: string;
            status: string;
            sla: string;
        }> = {},
    ) => {
        const nextSearch = overrides.search ?? search;
        const nextStatus = overrides.status ?? statusFilter;
        const nextSla = overrides.sla ?? slaFilter;

        router.get(
            index.url({
                query: {
                    ...(nextSearch.trim() ? { search: nextSearch.trim() } : {}),
                    ...(nextStatus !== 'all' ? { status: nextStatus } : {}),
                    ...(nextSla !== 'all' ? { sla: nextSla } : {}),
                },
            }),
            {},
            { preserveState: true, replace: true },
        );
    };

    const openDrawer = (
        item: ServiceRequestListItem,
        section: 'overview' | 'assign' | 'status' = 'overview',
    ) => {
        setDrawerItem(item);
        setDrawerSection(section);

        assignForm.setData({
            assigned_to: item.assignee ? String(item.assignee.id) : '',
            internal_note: '',
        });
        assignForm.clearErrors();

        const firstNext = item.allowed_next_statuses[0]?.value ?? '';
        statusForm.setData({
            status: (firstNext as RequestStatus) || '',
            public_note: '',
            internal_note: '',
            is_visible_to_visitor: true,
            result_file: null,
        });
        statusForm.clearErrors();
    };

    const handleAssignSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!drawerItem) {
            return;
        }

        assignForm.transform((data) => ({
            ...data,
            assigned_to: data.assigned_to ? Number(data.assigned_to) : null,
        }));

        assignForm.patch(assign.url(drawerItem.id), {
            preserveScroll: true,
            onSuccess: () => setDrawerItem(null),
        });
    };

    const handleStatusSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!drawerItem || !statusForm.data.status) {
            return;
        }

        statusForm.post(updateStatus.url(drawerItem.id), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => setDrawerItem(null),
        });
    };

    const drawerEmployees = drawerItem
        ? employees.filter(
              (emp) => !emp.satker_id || emp.satker_id === drawerItem.satker_id,
          )
        : [];

    const requiresPublicNote =
        statusForm.data.status === 'PERLU_REVISI' ||
        statusForm.data.status === 'DITOLAK';

    return (
        <>
            <Head title="Tiket Layanan PST" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-mayura-navy dark:text-white">
                            <Ticket className="size-6 text-mayura-teal" />
                            <span>Manajemen &amp; Disposisi Tiket Layanan</span>
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Pantau SLA tiket permintaan online maupun eskalasi
                            walk-in PST, serta lakukan disposisi atau pembaruan
                            status via Slide-Over Drawer.
                        </p>
                    </div>
                </div>

                {/* KPI SLA */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card className="border-t-4 border-t-mayura-navy shadow-xs">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
                                Total Tiket
                            </CardTitle>
                            <Ticket className="size-4 text-mayura-navy dark:text-teal-300" />
                        </CardHeader>
                        <CardContent className="font-mono text-2xl font-bold tabular-nums">
                            {stats.total}
                        </CardContent>
                    </Card>

                    <Card className="border-t-4 border-t-mayura-teal shadow-xs">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
                                Sedang Berjalan
                            </CardTitle>
                            <Clock className="size-4 text-mayura-teal" />
                        </CardHeader>
                        <CardContent className="font-mono text-2xl font-bold text-mayura-teal tabular-nums">
                            {stats.open}
                        </CardContent>
                    </Card>

                    <Card className="border-t-4 border-t-mayura-orange shadow-xs">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
                                Jatuh Tempo (H-1 / Hari Ini)
                            </CardTitle>
                            <AlertTriangle className="size-4 text-mayura-orange" />
                        </CardHeader>
                        <CardContent className="font-mono text-2xl font-bold text-mayura-orange tabular-nums">
                            {stats.slaWarning}
                        </CardContent>
                    </Card>

                    <Card className="border-t-4 border-t-red-600 shadow-xs">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
                                Melewati Batas SLA
                            </CardTitle>
                            <CheckCircle2 className="size-4 text-red-600" />
                        </CardHeader>
                        <CardContent className="font-mono text-2xl font-bold text-red-600 tabular-nums dark:text-red-400">
                            {stats.slaOverdue}
                        </CardContent>
                    </Card>
                </div>

                {/* Filter Bar */}
                <Card className="shadow-xs">
                    <CardContent className="p-4">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilters();
                            }}
                            className="grid gap-3 md:grid-cols-12"
                        >
                            <div className="relative md:col-span-5">
                                <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari nomor tiket, pemohon, no WA, atau subjek..."
                                    className="pl-9"
                                    data-test="request-search-input"
                                />
                            </div>

                            <div className="md:col-span-3">
                                <Select
                                    value={statusFilter}
                                    onValueChange={(value) => {
                                        setStatusFilter(value);
                                        applyFilters({ status: value });
                                    }}
                                >
                                    <SelectTrigger data-test="request-status-filter">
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
                            </div>

                            <div className="md:col-span-3">
                                <Select
                                    value={slaFilter}
                                    onValueChange={(value) => {
                                        setSlaFilter(value);
                                        applyFilters({ sla: value });
                                    }}
                                >
                                    <SelectTrigger data-test="request-sla-filter">
                                        <SelectValue placeholder="Indikator SLA" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            Semua SLA
                                        </SelectItem>
                                        <SelectItem value="RED">
                                            Merah (Terlambat)
                                        </SelectItem>
                                        <SelectItem value="YELLOW">
                                            Kuning (H-1 / Hari Ini)
                                        </SelectItem>
                                        <SelectItem value="GREEN">
                                            Hijau (Aman)
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="md:col-span-1">
                                <Button
                                    type="submit"
                                    variant="secondary"
                                    className="w-full"
                                >
                                    Filter
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>

                {/* Tabel Tiket */}
                <Card className="shadow-xs">
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/50 text-xs text-muted-foreground uppercase">
                                    <tr>
                                        <th className="px-4 py-3">
                                            Tiket &amp; Kanal
                                        </th>
                                        <th className="px-4 py-3">
                                            Pemohon &amp; Layanan
                                        </th>
                                        <th className="px-4 py-3">
                                            Penanggung Jawab (PIC)
                                        </th>
                                        <th className="px-4 py-3">
                                            Target SLA
                                        </th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">
                                            Aksi
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {requests.data.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={6}
                                                className="px-4 py-8 text-center text-muted-foreground"
                                            >
                                                Belum ada tiket permintaan
                                                layanan yang sesuai filter.
                                            </td>
                                        </tr>
                                    ) : (
                                        requests.data.map((item) => (
                                            <tr
                                                key={item.id}
                                                className="hover:bg-muted/20"
                                                data-test="request-row"
                                            >
                                                <td className="px-4 py-3 align-top">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            openDrawer(
                                                                item,
                                                                'overview',
                                                            )
                                                        }
                                                        className="font-mono text-xs font-bold text-mayura-navy hover:underline dark:text-teal-300"
                                                    >
                                                        {item.ticket_number}
                                                    </button>
                                                    <div className="mt-1 flex flex-wrap gap-1">
                                                        <Badge
                                                            variant="outline"
                                                            className="text-[11px]"
                                                        >
                                                            {
                                                                REQUEST_CHANNEL_LABELS[
                                                                    item.channel
                                                                ]
                                                            }
                                                        </Badge>
                                                    </div>
                                                </td>

                                                <td className="max-w-xs px-4 py-3 align-top">
                                                    <div className="font-medium">
                                                        {item.subject}
                                                    </div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {item.service_type
                                                            ?.name ?? '—'}
                                                    </div>
                                                    {item.visitor && (
                                                        <div className="mt-1 text-xs text-muted-foreground">
                                                            <strong>
                                                                {
                                                                    item.visitor
                                                                        .full_name
                                                                }
                                                            </strong>{' '}
                                                            ·{' '}
                                                            <span className="font-mono">
                                                                {
                                                                    item.visitor
                                                                        .phone_wa
                                                                }
                                                            </span>
                                                        </div>
                                                    )}
                                                </td>

                                                <td className="px-4 py-3 align-top text-xs">
                                                    {item.assignee ? (
                                                        <div className="font-medium">
                                                            {
                                                                item.assignee
                                                                    .full_name
                                                            }
                                                        </div>
                                                    ) : (
                                                        <Badge variant="outline">
                                                            Belum Disposisi
                                                        </Badge>
                                                    )}
                                                </td>

                                                <td className="px-4 py-3 align-top text-xs">
                                                    <div className="font-mono font-medium">
                                                        {formatRequestDate(
                                                            item.due_date,
                                                        )}
                                                    </div>
                                                    <Badge
                                                        variant="outline"
                                                        className={`mt-1 ${slaBadgeClass(item.sla)}`}
                                                        data-test="sla-badge"
                                                    >
                                                        {item.sla.label}
                                                    </Badge>
                                                </td>

                                                <td className="px-4 py-3 align-top">
                                                    <div className="flex flex-col items-start gap-1">
                                                        <Badge
                                                            variant="outline"
                                                            className={requestStatusBadgeClass(
                                                                item.current_status,
                                                            )}
                                                        >
                                                            {
                                                                item.current_status_label
                                                            }
                                                        </Badge>
                                                        {item.current_status ===
                                                            'SELESAI' &&
                                                            (item.feedback ? (
                                                                <Badge
                                                                    variant="outline"
                                                                    className="border-emerald-400/60 bg-emerald-50/70 text-[11px] text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
                                                                    data-test={`request-feedback-badge-${item.id}`}
                                                                >
                                                                    <Star className="mr-1 size-3 fill-amber-400 text-amber-500" />
                                                                    SKM{' '}
                                                                    {Number(
                                                                        item
                                                                            .feedback
                                                                            .rating,
                                                                    ).toFixed(
                                                                        1,
                                                                    )}
                                                                    /5
                                                                </Badge>
                                                            ) : (
                                                                <div className="space-y-0.5">
                                                                    <Badge
                                                                        variant="outline"
                                                                        className="border-amber-400/70 bg-amber-50/70 text-[11px] text-amber-800 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-300"
                                                                        data-test={`request-feedback-pending-${item.id}`}
                                                                    >
                                                                        SKM
                                                                        Belum
                                                                        Diisi
                                                                    </Badge>
                                                                    {item.feedback_reminded_at && (
                                                                        <div className="text-[11px] text-muted-foreground">
                                                                            Diingatkan:{' '}
                                                                            {formatRequestDateTime(
                                                                                item.feedback_reminded_at,
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        {item.is_skd_respondent && (
                                                            <Badge
                                                                variant="outline"
                                                                className="border-indigo-400/70 bg-indigo-50/80 text-[11px] text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-200"
                                                                data-test={`request-skd-badge-${item.id}`}
                                                            >
                                                                <ClipboardCheck className="mr-1 size-3" />
                                                                Responden SKD
                                                                {(item.skd_sent_count ?? 0) > 1
                                                                    ? ` (${item.skd_sent_count}x)`
                                                                    : ''}
                                                            </Badge>
                                                        )}
                                                    </div>
                                                </td>

                                                <td className="px-4 py-3 text-right align-top">
                                                    <div className="flex flex-wrap justify-end gap-1.5">
                                                        {item.can_claim && (
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                disabled={
                                                                    claimingId ===
                                                                    item.id
                                                                }
                                                                className="bg-mayura-teal text-white hover:bg-teal-600"
                                                                onClick={() =>
                                                                    handleClaim(
                                                                        item,
                                                                    )
                                                                }
                                                                data-test={`claim-btn-${item.id}`}
                                                            >
                                                                <Hand className="mr-1 size-3.5" />
                                                                {claimingId ===
                                                                item.id
                                                                    ? 'Mengambil...'
                                                                    : 'Ambil'}
                                                            </Button>
                                                        )}
                                                        {item.can_assign && (
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="sm"
                                                                onClick={() =>
                                                                    openDrawer(
                                                                        item,
                                                                        'assign',
                                                                    )
                                                                }
                                                                data-test={`assign-btn-${item.id}`}
                                                            >
                                                                <UserCog className="mr-1 size-3.5" />
                                                                Disposisi
                                                            </Button>
                                                        )}
                                                        {item.can_update_status &&
                                                            item
                                                                .allowed_next_statuses
                                                                .length > 0 && (
                                                                <Button
                                                                    type="button"
                                                                    variant="secondary"
                                                                    size="sm"
                                                                    onClick={() =>
                                                                        openDrawer(
                                                                            item,
                                                                            'status',
                                                                        )
                                                                    }
                                                                    data-test={`update-status-btn-${item.id}`}
                                                                >
                                                                    <RefreshCw className="mr-1 size-3.5" />
                                                                    Status
                                                                </Button>
                                                            )}
                                                        {item.can_remind_feedback &&
                                                            item.current_status ===
                                                                'SELESAI' &&
                                                            !item.feedback && (
                                                                <Button
                                                                    type="button"
                                                                    variant="outline"
                                                                    size="sm"
                                                                    disabled={
                                                                        remindingFeedbackId ===
                                                                        item.id
                                                                    }
                                                                    className="border-amber-400/70 bg-amber-50/80 text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
                                                                    onClick={() =>
                                                                        handleRemindFeedback(
                                                                            item,
                                                                        )
                                                                    }
                                                                    data-test={`remind-feedback-request-${item.id}`}
                                                                >
                                                                    <BellRing className="mr-1 size-3.5 text-amber-600 dark:text-amber-300" />
                                                                    {remindingFeedbackId ===
                                                                    item.id
                                                                        ? 'Mengirim...'
                                                                        : item.feedback_reminded_at
                                                                          ? 'Ingatkan Lagi'
                                                                          : 'Ingatkan SKM'}
                                                                </Button>
                                                            )}
                                                        {item.can_send_skd &&
                                                            item.current_status ===
                                                                'SELESAI' && (
                                                                <Button
                                                                    type="button"
                                                                    variant="outline"
                                                                    size="sm"
                                                                    disabled={
                                                                        sendingSkdId ===
                                                                        item.id
                                                                    }
                                                                    className="border-indigo-400/70 bg-indigo-50/80 text-indigo-900 hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-200"
                                                                    onClick={() =>
                                                                        handleSendSkd(
                                                                            item,
                                                                        )
                                                                    }
                                                                    data-test={`send-skd-request-${item.id}`}
                                                                >
                                                                    <Send className="mr-1 size-3.5 text-indigo-600 dark:text-indigo-300" />
                                                                    {sendingSkdId ===
                                                                    item.id
                                                                        ? 'Mengirim...'
                                                                        : item.is_skd_respondent
                                                                          ? 'Kirim Ulang SKD'
                                                                          : 'Kirim SKD'}
                                                                </Button>
                                                            )}
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() =>
                                                                openDrawer(
                                                                    item,
                                                                    'overview',
                                                                )
                                                            }
                                                            title="Buka Slide-Over Panel"
                                                            data-test={`drawer-btn-${item.id}`}
                                                        >
                                                            <PanelRightOpen className="size-3.5" />
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            asChild
                                                        >
                                                            <Link
                                                                href={show.url(
                                                                    item.id,
                                                                )}
                                                            >
                                                                Detail
                                                                <ArrowUpRight className="ml-1 size-3.5" />
                                                            </Link>
                                                        </Button>
                                                        {item.can_delete && (
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="icon"
                                                                onClick={() =>
                                                                    setDeletingItem(
                                                                        item,
                                                                    )
                                                                }
                                                                title="Hapus Tiket Layanan"
                                                                data-test={`delete-request-${item.id}`}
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
                        <div className="border-t px-4">
                            <PaginationBar data={requests} />
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Slide-Over Drawer: Ringkasan, Disposisi, & Update Status Inline */}
            <Sheet
                open={drawerItem !== null}
                onOpenChange={(open) => {
                    if (!open) setDrawerItem(null);
                }}
            >
                <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
                    {drawerItem && (
                        <>
                            <SheetHeader className="border-b pb-4">
                                <div className="flex flex-wrap items-center gap-2 pr-6">
                                    <span className="font-mono text-base font-bold text-mayura-navy dark:text-white">
                                        {drawerItem.ticket_number}
                                    </span>
                                    <Badge
                                        variant="outline"
                                        className={requestStatusBadgeClass(
                                            drawerItem.current_status,
                                        )}
                                    >
                                        {drawerItem.current_status_label}
                                    </Badge>
                                    <Badge
                                        variant="outline"
                                        className={slaBadgeClass(
                                            drawerItem.sla,
                                        )}
                                    >
                                        {drawerItem.sla.label}
                                    </Badge>
                                </div>
                                <SheetTitle className="pt-1 text-left text-lg">
                                    {drawerItem.subject}
                                </SheetTitle>
                                <SheetDescription className="text-left">
                                    {drawerItem.service_type?.name ??
                                        'Layanan PST'}{' '}
                                    · Target SLA:{' '}
                                    <span className="font-mono">
                                        {formatRequestDate(drawerItem.due_date)}
                                    </span>
                                </SheetDescription>
                            </SheetHeader>

                            <div className="space-y-5 p-4 text-sm">
                                {/* Section Switcher */}
                                <div className="flex flex-wrap gap-2 border-b pb-3">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={
                                            drawerSection === 'overview'
                                                ? 'default'
                                                : 'outline'
                                        }
                                        onClick={() =>
                                            setDrawerSection('overview')
                                        }
                                    >
                                        Ringkasan
                                    </Button>
                                    {drawerItem.can_claim && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={
                                                claimingId === drawerItem.id
                                            }
                                            className="bg-mayura-teal text-white hover:bg-teal-600"
                                            onClick={() =>
                                                handleClaim(drawerItem)
                                            }
                                            data-test={`drawer-claim-btn-${drawerItem.id}`}
                                        >
                                            <Hand className="mr-1.5 size-3.5" />
                                            {claimingId === drawerItem.id
                                                ? 'Mengambil...'
                                                : 'Ambil Tiket'}
                                        </Button>
                                    )}
                                    {drawerItem.can_assign && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant={
                                                drawerSection === 'assign'
                                                    ? 'default'
                                                    : 'outline'
                                            }
                                            onClick={() =>
                                                setDrawerSection('assign')
                                            }
                                        >
                                            <UserCog className="mr-1.5 size-3.5" />
                                            Disposisi PIC
                                        </Button>
                                    )}
                                    {drawerItem.can_update_status &&
                                        drawerItem.allowed_next_statuses
                                            .length > 0 && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant={
                                                    drawerSection === 'status'
                                                        ? 'default'
                                                        : 'outline'
                                                }
                                                onClick={() =>
                                                    setDrawerSection('status')
                                                }
                                            >
                                                <RefreshCw className="mr-1.5 size-3.5" />
                                                Perbarui Status
                                            </Button>
                                        )}
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="ml-auto"
                                        asChild
                                    >
                                        <Link href={show.url(drawerItem.id)}>
                                            Detail Penuh
                                            <ArrowUpRight className="ml-1 size-3.5" />
                                        </Link>
                                    </Button>
                                </div>

                                {drawerSection === 'overview' && (
                                    <dl className="grid gap-3 rounded-xl border bg-muted/30 p-4">
                                        <div>
                                            <dt className="text-xs text-muted-foreground">
                                                Pemohon &amp; WhatsApp
                                            </dt>
                                            <dd className="font-medium">
                                                {drawerItem.visitor
                                                    ?.full_name ?? '—'}{' '}
                                                ·{' '}
                                                <span className="font-mono">
                                                    {drawerItem.visitor
                                                        ?.phone_wa ?? '—'}
                                                </span>
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-muted-foreground">
                                                Instansi
                                            </dt>
                                            <dd className="font-medium">
                                                {drawerItem.visitor
                                                    ?.institution_name || '—'}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-muted-foreground">
                                                Penanggung Jawab (PIC)
                                            </dt>
                                            <dd className="font-medium">
                                                {drawerItem.assignee
                                                    ?.full_name ??
                                                    'Belum Disposisi'}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-muted-foreground">
                                                Diajukan Pada
                                            </dt>
                                            <dd className="flex items-center gap-1.5 font-mono text-xs">
                                                <CalendarClock className="size-3.5 text-mayura-teal" />
                                                <span>
                                                    {formatRequestDateTime(
                                                        drawerItem.created_at,
                                                    )}
                                                </span>
                                            </dd>
                                        </div>
                                        {drawerItem.current_status ===
                                            'SELESAI' && (
                                            <div className="border-t pt-3">
                                                <dt className="text-xs text-muted-foreground">
                                                    Survei Kepuasan Masyarakat
                                                    (SKM)
                                                </dt>
                                                <dd className="mt-1.5">
                                                    {drawerItem.feedback ? (
                                                        <div className="space-y-1.5 rounded-lg border border-emerald-400/50 bg-emerald-50/50 p-3 dark:bg-emerald-950/20">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                                                                    <MessageSquareHeart className="size-3.5" />
                                                                    Sudah Diisi
                                                                </span>
                                                                <Badge className="bg-emerald-600 text-white">
                                                                    <Star className="mr-1 size-3 fill-amber-300 text-amber-200" />
                                                                    {Number(
                                                                        drawerItem
                                                                            .feedback
                                                                            .rating,
                                                                    ).toFixed(
                                                                        1,
                                                                    )}{' '}
                                                                    / 5
                                                                </Badge>
                                                            </div>
                                                            <div className="grid grid-cols-2 gap-1 text-xs text-muted-foreground">
                                                                <div>
                                                                    Petugas:{' '}
                                                                    <strong className="text-foreground">
                                                                        {drawerItem
                                                                            .feedback
                                                                            .staff_rating ??
                                                                            drawerItem
                                                                                .feedback
                                                                                .rating}{' '}
                                                                        / 5
                                                                    </strong>
                                                                </div>
                                                                <div>
                                                                    Sarana:{' '}
                                                                    <strong className="text-foreground">
                                                                        {drawerItem
                                                                            .feedback
                                                                            .facility_rating ??
                                                                            drawerItem
                                                                                .feedback
                                                                                .rating}{' '}
                                                                        / 5
                                                                    </strong>
                                                                </div>
                                                            </div>
                                                            {drawerItem.feedback
                                                                .comment && (
                                                                <p className="text-xs text-muted-foreground italic">
                                                                    &ldquo;
                                                                    {
                                                                        drawerItem
                                                                            .feedback
                                                                            .comment
                                                                    }
                                                                    &rdquo;
                                                                </p>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                                            <div className="space-y-0.5">
                                                                <Badge
                                                                    variant="outline"
                                                                    className="border-amber-400/70 bg-amber-50/70 text-[11px] text-amber-800 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-300"
                                                                >
                                                                    SKM Belum
                                                                    Diisi
                                                                </Badge>
                                                                {drawerItem.feedback_reminded_at && (
                                                                    <div className="text-[11px] text-muted-foreground">
                                                                        Diingatkan:{' '}
                                                                        {formatRequestDateTime(
                                                                            drawerItem.feedback_reminded_at,
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                            {drawerItem.can_remind_feedback && (
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="outline"
                                                                    disabled={
                                                                        remindingFeedbackId ===
                                                                        drawerItem.id
                                                                    }
                                                                    className="border-amber-400/70 bg-amber-50/80 text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
                                                                    onClick={() =>
                                                                        handleRemindFeedback(
                                                                            drawerItem,
                                                                        )
                                                                    }
                                                                >
                                                                    <BellRing className="mr-1.5 size-3.5 text-amber-600 dark:text-amber-300" />
                                                                    {remindingFeedbackId ===
                                                                    drawerItem.id
                                                                        ? 'Mengirim...'
                                                                        : drawerItem.feedback_reminded_at
                                                                          ? 'Ingatkan Lagi'
                                                                          : 'Ingatkan SKM'}
                                                                </Button>
                                                            )}
                                                        </div>
                                                    )}
                                                </dd>
                                            </div>
                                        )}
                                        {drawerItem.current_status ===
                                            'SELESAI' && (
                                            <div className="border-t pt-3">
                                                <dt className="text-xs text-muted-foreground">
                                                    Survei Kebutuhan Data (SKD)
                                                </dt>
                                                <dd className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                                                    {drawerItem.is_skd_respondent ? (
                                                        <Badge
                                                            variant="outline"
                                                            className="border-indigo-400/70 bg-indigo-50/80 text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-200"
                                                        >
                                                            <ClipboardCheck className="mr-1 size-3.5" />
                                                            Responden SKD
                                                            {drawerItem.skd_sent_at
                                                                ? ` · ${formatRequestDateTime(drawerItem.skd_sent_at)}`
                                                                : ''}
                                                        </Badge>
                                                    ) : (
                                                        <span className="text-xs text-muted-foreground">
                                                            Belum dikirim link
                                                            SKD
                                                        </span>
                                                    )}
                                                    {drawerItem.can_send_skd && (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            disabled={
                                                                sendingSkdId ===
                                                                drawerItem.id
                                                            }
                                                            className="border-indigo-400/70 bg-indigo-50/80 text-indigo-900 hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-200"
                                                            onClick={() =>
                                                                handleSendSkd(
                                                                    drawerItem,
                                                                )
                                                            }
                                                        >
                                                            <Send className="mr-1.5 size-3.5" />
                                                            {sendingSkdId ===
                                                            drawerItem.id
                                                                ? 'Mengirim...'
                                                                : drawerItem.is_skd_respondent
                                                                  ? 'Kirim Ulang SKD'
                                                                  : 'Kirim Link SKD'}
                                                        </Button>
                                                    )}
                                                </dd>
                                            </div>
                                        )}
                                    </dl>
                                )}

                                {drawerSection === 'assign' &&
                                    drawerItem.can_assign && (
                                        <form
                                            onSubmit={handleAssignSubmit}
                                            className="space-y-4"
                                        >
                                            <div className="grid gap-2">
                                                <Label htmlFor="drawer-assign-pic">
                                                    Pegawai Penanggung Jawab
                                                    (PIC)
                                                </Label>
                                                <Select
                                                    value={
                                                        assignForm.data
                                                            .assigned_to ||
                                                        'none'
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
                                                    <SelectTrigger id="drawer-assign-pic">
                                                        <SelectValue placeholder="Pilih PIC" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="none">
                                                            Belum ditentukan
                                                        </SelectItem>
                                                        {drawerEmployees.map(
                                                            (emp) => (
                                                                <SelectItem
                                                                    key={emp.id}
                                                                    value={String(
                                                                        emp.id,
                                                                    )}
                                                                >
                                                                    {
                                                                        emp.full_name
                                                                    }
                                                                </SelectItem>
                                                            ),
                                                        )}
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
                                                <Label htmlFor="drawer-assign-note">
                                                    Catatan Disposisi Internal
                                                </Label>
                                                <textarea
                                                    id="drawer-assign-note"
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
                                                    rows={3}
                                                    placeholder="Arahan internal untuk PIC..."
                                                    className="flex w-full rounded-xl border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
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
                                                disabled={assignForm.processing}
                                                className="w-full bg-mayura-navy text-white hover:bg-mayura-navy/90"
                                            >
                                                {assignForm.processing
                                                    ? 'Menyimpan...'
                                                    : 'Simpan Disposisi'}
                                            </Button>
                                        </form>
                                    )}

                                {drawerSection === 'status' &&
                                    drawerItem.can_update_status &&
                                    drawerItem.allowed_next_statuses.length >
                                        0 && (
                                        <form
                                            onSubmit={handleStatusSubmit}
                                            className="space-y-4"
                                        >
                                            <div className="grid gap-2">
                                                <Label htmlFor="drawer-status">
                                                    Status Baru *
                                                </Label>
                                                <Select
                                                    value={
                                                        statusForm.data.status
                                                    }
                                                    onValueChange={(value) =>
                                                        statusForm.setData(
                                                            'status',
                                                            value as RequestStatus,
                                                        )
                                                    }
                                                >
                                                    <SelectTrigger id="drawer-status">
                                                        <SelectValue placeholder="Pilih status tujuan" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {drawerItem.allowed_next_statuses.map(
                                                            (opt) => (
                                                                <SelectItem
                                                                    key={
                                                                        opt.value
                                                                    }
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
                                                <Label htmlFor="drawer-public-note">
                                                    Catatan Publik (Tampil ke
                                                    Pemohon)
                                                    {requiresPublicNote
                                                        ? ' * (Wajib)'
                                                        : ''}
                                                </Label>
                                                <textarea
                                                    id="drawer-public-note"
                                                    value={
                                                        statusForm.data
                                                            .public_note
                                                    }
                                                    onChange={(e) =>
                                                        statusForm.setData(
                                                            'public_note',
                                                            e.target.value,
                                                        )
                                                    }
                                                    rows={3}
                                                    required={
                                                        requiresPublicNote
                                                    }
                                                    placeholder="Pesan progres untuk pemohon..."
                                                    className="flex w-full rounded-xl border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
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
                                                    htmlFor="drawer-internal-note"
                                                    className="flex items-center gap-1"
                                                >
                                                    <Lock className="size-3.5 text-mayura-gold" />
                                                    <span>
                                                        Catatan Internal Pegawai
                                                        BPS
                                                    </span>
                                                </Label>
                                                <textarea
                                                    id="drawer-internal-note"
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
                                                    placeholder="Catatan teknis antar petugas / pimpinan..."
                                                    className="flex w-full rounded-xl border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                                                />
                                                <InputError
                                                    message={
                                                        statusForm.errors
                                                            .internal_note
                                                    }
                                                />
                                            </div>

                                            {statusForm.data.status ===
                                                'SELESAI' && (
                                                <div className="grid gap-2 rounded-xl border border-mayura-teal/50 bg-teal-50/40 p-3 dark:bg-teal-950/20">
                                                    <Label htmlFor="drawer-result-file">
                                                        Unggah File Hasil
                                                        Layanan (maks. 10MB)
                                                    </Label>
                                                    <Input
                                                        id="drawer-result-file"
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
                                                disabled={statusForm.processing}
                                                className="w-full bg-mayura-teal text-white hover:bg-teal-600"
                                            >
                                                {statusForm.processing
                                                    ? 'Menyimpan...'
                                                    : 'Simpan Perubahan Status'}
                                            </Button>
                                        </form>
                                    )}
                            </div>
                        </>
                    )}
                </SheetContent>
            </Sheet>

            <ConfirmDeleteDialog
                open={deletingItem !== null}
                onOpenChange={(open) => {
                    if (!open) setDeletingItem(null);
                }}
                title="Hapus Tiket Layanan"
                description={`Yakin ingin menghapus tiket ${deletingItem?.ticket_number ?? ''} (${deletingItem?.subject ?? ''}) beserta seluruh riwayat pelacakannya?`}
                deleteUrl={
                    deletingItem ? destroyRequest.url(deletingItem.id) : null
                }
            />
        </>
    );
}

ServiceRequestsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Tiket Layanan', href: index() },
    ],
};
