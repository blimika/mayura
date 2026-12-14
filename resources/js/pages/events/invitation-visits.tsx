import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    CalendarDays,
    CheckCircle2,
    ExternalLink,
    QrCode,
    Search,
    Trash2,
    UserCheck,
} from 'lucide-react';
import { useState } from 'react';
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
import { destroy as destroyVisit } from '@/routes/visits';
import type {
    InvitationVisitItem,
    InvitationVisitStats,
    PaginatedData,
} from '@/types';

type EventOption = {
    id: number;
    event_code: string;
    title: string;
    event_date: string;
};

type Props = {
    visits: PaginatedData<InvitationVisitItem>;
    stats: InvitationVisitStats;
    events: EventOption[];
    filters: {
        search: string;
        event_id: string;
        date_from: string;
        date_to: string;
    };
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
    const canDelete = roles.includes('super_admin') || roles.includes('admin');

    const [search, setSearch] = useState(filters.search);
    const [eventId, setEventId] = useState(filters.event_id || 'all');
    const [dateFrom, setDateFrom] = useState(filters.date_from);
    const [dateTo, setDateTo] = useState(filters.date_to);
    const [deletingVisit, setDeletingVisit] =
        useState<InvitationVisitItem | null>(null);

    const hasActiveFilters =
        filters.search !== '' ||
        filters.event_id !== '' ||
        filters.date_from !== '' ||
        filters.date_to !== '';

    const applyFilters = (overrides?: {
        search?: string;
        event_id?: string;
        date_from?: string;
        date_to?: string;
    }) => {
        const next = {
            search: overrides?.search ?? search,
            event_id: overrides?.event_id ?? eventId,
            date_from: overrides?.date_from ?? dateFrom,
            date_to: overrides?.date_to ?? dateTo,
        };

        router.get(
            invitationVisits.url({
                query: {
                    search: next.search || undefined,
                    event_id:
                        next.event_id !== 'all' ? next.event_id : undefined,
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
        setDateFrom('');
        setDateTo('');
        applyFilters({
            search: '',
            event_id: 'all',
            date_from: '',
            date_to: '',
        });
    };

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
                            Riwayat kehadiran tamu undangan event &amp; kegiatan
                            yang terverifikasi check-in, terpisah dari
                            operasional kunjungan langsung PST &amp; urusan
                            kantor.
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

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                                Total Kehadiran Undangan
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-2xl font-bold">
                            {stats.total}
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                                Check-In Hari Ini
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                            {stats.todayTotal}
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                                Bulan Ini
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-2xl font-bold text-primary">
                            {stats.thisMonth}
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                                Event Dihadiri
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-2xl font-bold text-mayura-gold">
                            {stats.eventsCount}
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
                            className="grid gap-3 md:grid-cols-12"
                        >
                            <div className="relative md:col-span-4">
                                <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari kode, nama tamu, instansi, WA, atau event..."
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
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="md:col-span-2">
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
                            </div>

                            <div className="md:col-span-2">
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
                                    <th className="px-4 py-3">Unit</th>
                                    <th className="px-4 py-3">
                                        Waktu Check-In
                                    </th>
                                    <th className="px-4 py-3">Verifikator</th>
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
                                                            <Link
                                                                href={showEvent(
                                                                    item.event
                                                                        .id,
                                                                )}
                                                                className="font-medium text-mayura-navy hover:underline dark:text-white"
                                                            >
                                                                {
                                                                    item.event
                                                                        .title
                                                                }
                                                            </Link>
                                                            <div className="font-mono text-[11px] text-muted-foreground">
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
                                                <td className="px-4 py-3 align-top text-xs">
                                                    {item.target_unit
                                                        ? `${item.target_unit.code} — ${item.target_unit.name}`
                                                        : '—'}
                                                </td>
                                                <td className="px-4 py-3 align-top text-xs whitespace-nowrap">
                                                    {formatRequestDateTime(
                                                        item.checkin_at,
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 align-top text-xs text-muted-foreground">
                                                    {item.handler?.full_name ??
                                                        '—'}
                                                </td>
                                                <td className="px-4 py-3 align-top text-right">
                                                    <div className="flex justify-end gap-1">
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
