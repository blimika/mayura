import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    BellRing,
    CalendarDays,
    CheckCircle2,
    Clock,
    ExternalLink,
    QrCode,
    Search,
    Star,
    Trash2,
    UserCheck,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import { PaginationBar } from '@/components/pagination-bar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { formatRequestDateTime } from '@/lib/service-request-badges';
import { dashboard } from '@/routes';
import {
    index as eventsIndex,
    invitationVisits,
    show as showEvent,
} from '@/routes/events';
import { verify as invitationsVerify } from '@/routes/invitations';
import { show as showVisitor } from '@/routes/visitors';
import { destroy as destroyVisit, remindFeedback } from '@/routes/visits';
import type {
    EventStatus,
    InvitationVisitItem,
    InvitationVisitStats,
    PaginatedData,
} from '@/types';

type EventOption = {
    id: number;
    event_code: string;
    title: string;
    event_date: string;
    status?: EventStatus;
    status_label?: string;
};

type Props = {
    visits: PaginatedData<InvitationVisitItem>;
    stats: InvitationVisitStats;
    events: EventOption[];
    filters: {
        search: string;
        event_id: string;
        feedback_status?: string;
        date_from: string;
        date_to: string;
    };
};

const eventStatusBadgeClass = (status?: EventStatus): string => {
    switch (status) {
        case 'COMPLETED':
            return 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300';
        case 'ACTIVE':
            return 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300';
        case 'CANCELLED':
            return 'border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300';
        default:
            return 'border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300';
    }
};

export default function InvitationVisitsIndex({
    visits,
    stats,
    events,
    filters,
}: Props) {
    const { auth, satkerContext } = usePage().props;
    const permissions = auth.user?.permissions ?? [];
    const roles = auth.user?.roles ?? [];
    const isMultiSatker = satkerContext?.multiSatker ?? false;
    const isSuperAdmin = satkerContext?.isSuperAdmin ?? false;
    const showSatkerColumn = isMultiSatker && isSuperAdmin;
    const canVerify = permissions.includes('invitations.verify');
    const canViewVisitors = permissions.includes('visitors.view');
    const canRemindFeedback = permissions.includes('visits.update');
    const canDelete = roles.includes('super_admin') || roles.includes('admin');

    const [search, setSearch] = useState(filters.search);
    const [eventId, setEventId] = useState(filters.event_id || 'all');
    const [feedbackStatus, setFeedbackStatus] = useState(
        filters.feedback_status || 'all',
    );
    const [dateFrom, setDateFrom] = useState(filters.date_from);
    const [dateTo, setDateTo] = useState(filters.date_to);
    const [deletingVisit, setDeletingVisit] =
        useState<InvitationVisitItem | null>(null);
    const [remindingVisitId, setRemindingVisitId] = useState<number | null>(
        null,
    );

    const hasActiveFilters =
        filters.search !== '' ||
        filters.event_id !== '' ||
        (filters.feedback_status ?? '') !== '' ||
        filters.date_from !== '' ||
        filters.date_to !== '';

    const applyFilters = (overrides?: {
        search?: string;
        event_id?: string;
        feedback_status?: string;
        date_from?: string;
        date_to?: string;
    }) => {
        const next = {
            search: overrides?.search ?? search,
            event_id: overrides?.event_id ?? eventId,
            feedback_status: overrides?.feedback_status ?? feedbackStatus,
            date_from: overrides?.date_from ?? dateFrom,
            date_to: overrides?.date_to ?? dateTo,
        };

        router.get(
            invitationVisits.url({
                query: {
                    search: next.search || undefined,
                    event_id:
                        next.event_id !== 'all' ? next.event_id : undefined,
                    feedback_status:
                        next.feedback_status !== 'all'
                            ? next.feedback_status
                            : undefined,
                    date_from: next.date_from || undefined,
                    date_to: next.date_to || undefined,
                },
            }),
            {},
            { preserveState: true, replace: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setEventId('all');
        setFeedbackStatus('all');
        setDateFrom('');
        setDateTo('');
        applyFilters({
            search: '',
            event_id: 'all',
            feedback_status: 'all',
            date_from: '',
            date_to: '',
        });
    };

    const handleRemindFeedback = (visit: InvitationVisitItem) => {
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

    const feedbackSubmitted = stats.feedbackSubmitted ?? 0;
    const feedbackPending = stats.feedbackPending ?? 0;

    return (
        <>
            <Head title="Kunjungan Undangan" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
                            <UserCheck className="size-6 text-mayura-gold" />
                            <span>Daftar Kunjungan Undangan</span>
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Riwayat kehadiran tamu undangan kegiatan beserta
                            status pengisian feedback/SKM untuk kegiatan yang
                            telah selesai.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" asChild>
                            <Link href={eventsIndex()}>
                                <CalendarDays className="mr-1.5 size-4" />
                                Agenda &amp; Undangan
                            </Link>
                        </Button>
                        {canVerify && (
                            <Button asChild>
                                <Link href={invitationsVerify()}>
                                    <QrCode className="mr-1.5 size-4" />
                                    Verifikasi Undangan
                                </Link>
                            </Button>
                        )}
                    </div>
                </div>

                {/* KPI Ringkasan */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                                Total Kehadiran Undangan
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">
                                {stats.total}
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Hari ini: {stats.todayTotal} · Bulan ini:{' '}
                                {stats.thisMonth}
                            </p>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                                Event Dihadiri
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-mayura-gold">
                                {stats.eventsCount}
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Total kegiatan tercatat
                            </p>
                        </CardContent>
                    </Card>
                    <Card
                        className="cursor-pointer border-emerald-200/80 transition hover:border-emerald-400 dark:border-emerald-900/60"
                        onClick={() => {
                            const next =
                                feedbackStatus === 'SUBMITTED'
                                    ? 'all'
                                    : 'SUBMITTED';
                            setFeedbackStatus(next);
                            applyFilters({ feedback_status: next });
                        }}
                        data-test="stat-feedback-submitted-card"
                    >
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                                Sudah Isi SKM / Feedback
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                                {feedbackSubmitted}
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Klik untuk filter peserta sudah isi
                            </p>
                        </CardContent>
                    </Card>
                    <Card
                        className={`cursor-pointer transition ${
                            feedbackPending > 0
                                ? 'border-amber-300 bg-amber-50/40 hover:border-amber-500 dark:border-amber-800 dark:bg-amber-950/20'
                                : 'hover:border-muted-foreground/40'
                        }`}
                        onClick={() => {
                            const next =
                                feedbackStatus === 'PENDING_COMPLETED'
                                    ? 'all'
                                    : 'PENDING_COMPLETED';
                            setFeedbackStatus(next);
                            applyFilters({ feedback_status: next });
                        }}
                        data-test="stat-feedback-pending-card"
                    >
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                                Belum Isi SKM (Event Selesai)
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div
                                className={`text-2xl font-bold ${
                                    feedbackPending > 0
                                        ? 'text-amber-600 dark:text-amber-400'
                                        : 'text-emerald-600 dark:text-emerald-400'
                                }`}
                            >
                                {feedbackPending}
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Klik untuk filter &amp; kirim pengingat
                            </p>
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
                            className="grid gap-3 md:grid-cols-12"
                        >
                            <div className="relative md:col-span-3">
                                <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari kode, nama tamu, instansi, WA, event..."
                                    className="pl-9"
                                />
                            </div>

                            <div className="md:col-span-3">
                                <Select
                                    value={eventId}
                                    onValueChange={(value) => {
                                        setEventId(value);
                                        applyFilters({ event_id: value });
                                    }}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Semua Event" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            Semua Event / Kegiatan
                                        </SelectItem>
                                        {events.map((ev) => (
                                            <SelectItem
                                                key={ev.id}
                                                value={String(ev.id)}
                                            >
                                                {ev.event_code} — {ev.title}
                                                {ev.status === 'COMPLETED'
                                                    ? ' (Selesai)'
                                                    : ''}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="md:col-span-2">
                                <Select
                                    value={feedbackStatus}
                                    onValueChange={(value) => {
                                        setFeedbackStatus(value);
                                        applyFilters({
                                            feedback_status: value,
                                        });
                                    }}
                                >
                                    <SelectTrigger data-test="filter-feedback-status">
                                        <SelectValue placeholder="Status SKM" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            Semua Status SKM
                                        </SelectItem>
                                        <SelectItem value="SUBMITTED">
                                            Sudah Isi SKM
                                        </SelectItem>
                                        <SelectItem value="PENDING_COMPLETED">
                                            Belum Isi (Event Selesai)
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="md:col-span-3">
                                <div className="grid grid-cols-2 gap-2">
                                    <Input
                                        type="date"
                                        value={dateFrom}
                                        onChange={(e) => {
                                            setDateFrom(e.target.value);
                                            applyFilters({
                                                date_from: e.target.value,
                                            });
                                        }}
                                        title="Tanggal mulai check-in"
                                    />
                                    <Input
                                        type="date"
                                        value={dateTo}
                                        onChange={(e) => {
                                            setDateTo(e.target.value);
                                            applyFilters({
                                                date_to: e.target.value,
                                            });
                                        }}
                                        title="Tanggal akhir check-in"
                                    />
                                </div>
                            </div>

                            <div className="flex gap-1.5 md:col-span-1">
                                <Button
                                    type="submit"
                                    variant="secondary"
                                    className="flex-1"
                                >
                                    Cari
                                </Button>
                            </div>
                        </form>
                        {hasActiveFilters && (
                            <div className="mt-2 flex justify-end">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={resetFilters}
                                    className="h-7 text-xs"
                                >
                                    Reset Filter
                                </Button>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Tabel Daftar Kunjungan Undangan */}
                <Card>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b bg-muted/50 text-xs text-muted-foreground uppercase">
                                <tr>
                                    <th className="px-4 py-3">
                                        Kode Kunjungan
                                    </th>
                                    <th className="px-4 py-3">Tamu Undangan</th>
                                    <th className="px-4 py-3">
                                        Event / Kegiatan
                                    </th>
                                    {showSatkerColumn && (
                                        <th className="px-4 py-3">Satker</th>
                                    )}
                                    <th className="px-4 py-3">
                                        Waktu Check-In
                                    </th>
                                    <th className="px-4 py-3">Verifikator</th>
                                    <th className="px-4 py-3">
                                        Feedback / SKM
                                    </th>
                                    <th className="px-4 py-3 text-right">
                                        Aksi
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {visits.data.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={showSatkerColumn ? 8 : 7}
                                            className="px-4 py-10 text-center text-muted-foreground"
                                        >
                                            Belum ada data kunjungan tamu
                                            undangan yang sesuai filter.
                                        </td>
                                    </tr>
                                ) : (
                                    visits.data.map((item) => {
                                        const guestName =
                                            item.invitation?.invitee_name ??
                                            item.visitor?.full_name ??
                                            '—';
                                        const guestInstitution =
                                            item.invitation
                                                ?.invitee_institution ??
                                            item.visitor?.institution_name;
                                        const guestPhone =
                                            item.invitation?.invitee_phone_wa ??
                                            item.visitor?.phone_wa;
                                        const isEventCompleted =
                                            item.event?.status === 'COMPLETED';
                                        const hasFeedback = Boolean(
                                            item.has_feedback && item.feedback,
                                        );

                                        return (
                                            <tr
                                                key={item.id}
                                                className="hover:bg-muted/30"
                                            >
                                                <td className="px-4 py-3 align-top whitespace-nowrap">
                                                    <div className="font-mono text-xs font-semibold">
                                                        {item.visit_code}
                                                    </div>
                                                    {item.invitation
                                                        ?.invite_code && (
                                                        <div className="font-mono text-[11px] text-muted-foreground">
                                                            Undangan:{' '}
                                                            {
                                                                item.invitation
                                                                    .invite_code
                                                            }
                                                        </div>
                                                    )}
                                                    {item.invitation
                                                        ?.has_signature && (
                                                        <Badge
                                                            variant="outline"
                                                            className="mt-1 border-emerald-300 bg-emerald-50 text-[10px] text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                                                        >
                                                            <CheckCircle2 className="mr-1 size-3" />
                                                            Bertanda Tangan
                                                        </Badge>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 align-top">
                                                    {canViewVisitors &&
                                                    item.visitor ? (
                                                        <Link
                                                            href={showVisitor(
                                                                item.visitor.id,
                                                            )}
                                                            className="font-medium text-mayura-navy hover:underline dark:text-white"
                                                        >
                                                            {guestName}
                                                        </Link>
                                                    ) : (
                                                        <div className="font-medium">
                                                            {guestName}
                                                        </div>
                                                    )}
                                                    {guestInstitution && (
                                                        <div className="text-xs text-muted-foreground">
                                                            {guestInstitution}
                                                            {item.invitation
                                                                ?.invitee_position
                                                                ? ` · ${item.invitation.invitee_position}`
                                                                : ''}
                                                        </div>
                                                    )}
                                                    {guestPhone && (
                                                        <div className="font-mono text-xs text-muted-foreground">
                                                            {guestPhone}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 align-top text-xs">
                                                    {item.event ? (
                                                        <>
                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                                <Link
                                                                    href={showEvent(
                                                                        item
                                                                            .event
                                                                            .id,
                                                                    )}
                                                                    className="font-medium text-mayura-navy hover:underline dark:text-white"
                                                                >
                                                                    {
                                                                        item
                                                                            .event
                                                                            .title
                                                                    }
                                                                </Link>
                                                                {item.event
                                                                    .status && (
                                                                    <Badge
                                                                        variant="outline"
                                                                        className={`px-1.5 py-0 text-[10px] ${eventStatusBadgeClass(item.event.status)}`}
                                                                    >
                                                                        {item
                                                                            .event
                                                                            .status_label ??
                                                                            item
                                                                                .event
                                                                                .status}
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                            <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                                                                {
                                                                    item.event
                                                                        .event_code
                                                                }{' '}
                                                                ·{' '}
                                                                {
                                                                    item.event
                                                                        .event_date
                                                                }
                                                            </div>
                                                            <div className="text-muted-foreground">
                                                                {
                                                                    item.event
                                                                        .location
                                                                }
                                                            </div>
                                                        </>
                                                    ) : (
                                                        <span className="text-muted-foreground">
                                                            {item.purpose_detail ??
                                                                '—'}
                                                        </span>
                                                    )}
                                                </td>
                                                {showSatkerColumn && (
                                                    <td className="px-4 py-3 align-top text-xs text-muted-foreground">
                                                        {item.satker
                                                            ? `${item.satker.code} · ${item.satker.name}`
                                                            : '—'}
                                                    </td>
                                                )}
                                                <td className="px-4 py-3 align-top text-xs whitespace-nowrap">
                                                    {formatRequestDateTime(
                                                        item.checkin_at,
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 align-top text-xs text-muted-foreground">
                                                    {item.handler?.full_name ??
                                                        'Presensi Mandiri'}
                                                </td>
                                                <td
                                                    className="px-4 py-3 align-top text-xs"
                                                    data-test={`feedback-cell-${item.id}`}
                                                >
                                                    {hasFeedback &&
                                                    item.feedback ? (
                                                        <div className="space-y-1">
                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                                <Badge
                                                                    variant="outline"
                                                                    className="border-emerald-300 bg-emerald-50 text-[10px] text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                                                                >
                                                                    <CheckCircle2 className="mr-1 size-3" />
                                                                    Sudah Isi SKM
                                                                </Badge>
                                                                <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600 dark:text-amber-400">
                                                                    <Star className="size-3 fill-amber-500 text-amber-500" />
                                                                    {
                                                                        item
                                                                            .feedback
                                                                            .rating
                                                                    }
                                                                    /5
                                                                </span>
                                                            </div>
                                                            {item.feedback
                                                                .created_at && (
                                                                <div className="text-[11px] text-muted-foreground">
                                                                    {formatRequestDateTime(
                                                                        item
                                                                            .feedback
                                                                            .created_at,
                                                                    )}
                                                                </div>
                                                            )}
                                                            {item.feedback
                                                                .comment && (
                                                                <p
                                                                    className="max-w-48 truncate text-[11px] text-muted-foreground italic"
                                                                    title={
                                                                        item
                                                                            .feedback
                                                                            .comment
                                                                    }
                                                                >
                                                                    &ldquo;
                                                                    {
                                                                        item
                                                                            .feedback
                                                                            .comment
                                                                    }
                                                                    &rdquo;
                                                                </p>
                                                            )}
                                                        </div>
                                                    ) : isEventCompleted ? (
                                                        <div className="space-y-1">
                                                            <Badge
                                                                variant="outline"
                                                                className="border-amber-300 bg-amber-50 text-[10px] text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                                                            >
                                                                <Clock className="mr-1 size-3" />
                                                                Belum Isi SKM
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
                                                    ) : (
                                                        <Badge
                                                            variant="outline"
                                                            className="text-[10px] text-muted-foreground"
                                                        >
                                                            Menunggu Event
                                                            Selesai
                                                        </Badge>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 align-top text-right">
                                                    <div className="flex flex-wrap items-center justify-end gap-1">
                                                        {canRemindFeedback &&
                                                            isEventCompleted &&
                                                            !hasFeedback && (
                                                                <Button
                                                                    type="button"
                                                                    variant="outline"
                                                                    size="sm"
                                                                    disabled={
                                                                        remindingVisitId ===
                                                                        item.id
                                                                    }
                                                                    className="h-7 border-amber-400/70 bg-amber-50/80 px-2 text-xs text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
                                                                    onClick={() =>
                                                                        handleRemindFeedback(
                                                                            item,
                                                                        )
                                                                    }
                                                                    data-test={`remind-feedback-${item.id}`}
                                                                >
                                                                    <BellRing className="mr-1 size-3.5 text-amber-600" />
                                                                    {remindingVisitId ===
                                                                    item.id
                                                                        ? 'Mengirim...'
                                                                        : item.feedback_reminded_at
                                                                          ? 'Ingatkan Lagi'
                                                                          : 'Ingatkan SKM'}
                                                                </Button>
                                                            )}
                                                        {item.event && (
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                asChild
                                                                title="Lihat Detail Event"
                                                            >
                                                                <Link
                                                                    href={showEvent(
                                                                        item
                                                                            .event
                                                                            .id,
                                                                    )}
                                                                >
                                                                    <ExternalLink className="size-4" />
                                                                </Link>
                                                            </Button>
                                                        )}
                                                        {canDelete && (
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                onClick={() =>
                                                                    setDeletingVisit(
                                                                        item,
                                                                    )
                                                                }
                                                                title="Hapus Data Kunjungan Undangan"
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
                    <PaginationBar data={visits} />
                </Card>
            </div>

            <ConfirmDeleteDialog
                open={deletingVisit !== null}
                onOpenChange={(open) => {
                    if (!open) setDeletingVisit(null);
                }}
                title="Hapus Data Kunjungan Undangan"
                description={`Yakin ingin menghapus catatan kunjungan ${deletingVisit?.visit_code ?? ''}?`}
                deleteUrl={
                    deletingVisit ? destroyVisit.url(deletingVisit.id) : null
                }
            />
        </>
    );
}

InvitationVisitsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Agenda & Undangan', href: eventsIndex() },
        { title: 'Kunjungan Undangan', href: invitationVisits() },
    ],
};
