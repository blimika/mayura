import { Head, Link, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowUpRight,
    BookOpenCheck,
    Building2,
    CalendarClock,
    CalendarDays,
    CheckCircle2,
    ClipboardList,
    Contact,
    ExternalLink,
    FileSpreadsheet,
    History,
    MessageSquareText,
    MonitorPlay,
    Network,
    QrCode,
    Settings,
    ShieldCheck,
    Sparkles,
    Star,
    Ticket,
    UserCheck,
    Users,
} from 'lucide-react';
import {
    InstitutionBreakdownCard,
    SlaPerformanceTable,
    VisitTrendsChart,
} from '@/components/AnalyticsCharts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { dashboard } from '@/routes';
import { index as auditLogsIndex } from '@/routes/audit-logs';
import { index as dutySchedulesIndex } from '@/routes/duty-schedules';
import { index as eventsIndex } from '@/routes/events';
import { verify as invitationsVerify } from '@/routes/invitations';
import { edit as masterSettingsEdit } from '@/routes/master-settings';
import { index as notificationsIndex } from '@/routes/notifications';
import { create as createPublicFeedback } from '@/routes/public/feedback';
import { create as createPublicGuestbook } from '@/routes/public/guestbook';
import { show as queueDisplayShow } from '@/routes/public/queue-display';
import { create as createPublicRequest } from '@/routes/public/requests';
import { index as publicTrackingIndex } from '@/routes/public/tracking';
import { index as reportsIndex } from '@/routes/reports';
import { index as requestsIndex } from '@/routes/requests';
import { index as satkersIndex } from '@/routes/satkers';
import { index as serviceTypesIndex } from '@/routes/service-types';
import { index as unitsIndex } from '@/routes/units';
import { index as usersIndex } from '@/routes/users';
import { index as visitorsIndex } from '@/routes/visitors';
import { index as visitsIndex } from '@/routes/visits';
import type {
    DailyDutyRoster,
    InstitutionBreakdownItem,
    SlaPerformanceItem,
    VisitTrendPoint,
} from '@/types';

type DashboardStats = {
    satkersCount: number | null;
    activeSatkersCount: number | null;
    unitsCount: number;
    pstUnitsCount: number;
    serviceTypesCount: number;
    usersCount: number | null;
    visitorsCount: number | null;
    todayVisitsCount: number | null;
    monthVisitsCount: number | null;
    waitingVisitsCount: number | null;
    walkInTicketsCount: number | null;
    openRequestsCount: number | null;
    slaWarningRequestsCount: number | null;
    overdueRequestsCount: number | null;
    slaAtRiskCount: number | null;
    activeEventsCount: number | null;
    todayCheckedInInvitationsCount: number | null;
    monthCheckedInInvitationsCount: number | null;
    avgFeedbackRating: number | null;
    avgStaffRating?: number | null;
    avgFacilityRating?: number | null;
    feedbacksCount: number | null;
};

type Props = {
    stats?: DashboardStats;
    dailyTrends?: VisitTrendPoint[];
    monthlyTrends?: VisitTrendPoint[];
    institutionBreakdown?: InstitutionBreakdownItem[];
    slaPerformance?: SlaPerformanceItem[];
    todayDutyRoster?: DailyDutyRoster | null;
};

const getInitials = (fullName: string | undefined | null): string => {
    if (!fullName) return '--';
    return fullName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('');
};

export default function Dashboard({
    stats,
    dailyTrends = [],
    monthlyTrends = [],
    institutionBreakdown = [],
    slaPerformance = [],
    todayDutyRoster = null,
}: Props) {
    const { auth, name, satkerContext } = usePage().props;
    const roles = auth.user?.roles ?? [];
    const permissions = auth.user?.permissions ?? [];

    const hasRole = (role: string) => roles.includes(role);
    const hasPermission = (permission: string) =>
        permissions.includes(permission);

    const safeStats: DashboardStats = stats ?? {
        satkersCount: null,
        activeSatkersCount: null,
        unitsCount: 0,
        pstUnitsCount: 0,
        serviceTypesCount: 0,
        usersCount: null,
        visitorsCount: null,
        todayVisitsCount: null,
        monthVisitsCount: null,
        waitingVisitsCount: null,
        walkInTicketsCount: null,
        openRequestsCount: null,
        slaWarningRequestsCount: null,
        overdueRequestsCount: null,
        slaAtRiskCount: null,
        activeEventsCount: null,
        todayCheckedInInvitationsCount: null,
        monthCheckedInInvitationsCount: null,
        avgFeedbackRating: null,
        avgStaffRating: null,
        avgFacilityRating: null,
        feedbacksCount: null,
    };

    const activeSatker = satkerContext?.activeSatker;
    const isMultiSatker = satkerContext?.multiSatker ?? false;
    const appName = name || 'MAYURA';

    const todayFormatted = new Date().toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });

    const dutyPst1 =
        todayDutyRoster?.pst_officers.find((o) => o.slot_number === 1) ??
        todayDutyRoster?.pst_officers[0] ??
        null;
    const dutyPst2 =
        todayDutyRoster?.pst_officers.find((o) => o.slot_number === 2) ??
        todayDutyRoster?.pst_officers[1] ??
        null;

    const dutyCards = [
        {
            key: 'receptionist',
            roleBadge: 'Resepsionis',
            officer: todayDutyRoster?.receptionist ?? null,
            fallbackUnit: 'Meja Resepsionis & Buku Tamu',
            avatarClass:
                'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
            badgeClass: 'bg-mayura-gold text-slate-950',
            borderClass:
                'border-amber-200/80 bg-amber-50/35 dark:border-amber-900/60 dark:bg-amber-950/15',
        },
        {
            key: 'pst-1',
            roleBadge: 'Petugas PST 1',
            officer: dutyPst1,
            fallbackUnit: 'Pelayanan Statistik Terpadu',
            avatarClass:
                'bg-teal-100 text-mayura-teal dark:bg-teal-950/60 dark:text-teal-300',
            badgeClass: 'bg-mayura-teal text-white',
            borderClass:
                'border-mayura-teal/30 bg-teal-50/35 dark:border-teal-900/60 dark:bg-teal-950/15',
        },
        {
            key: 'pst-2',
            roleBadge: 'Petugas PST 2',
            officer: dutyPst2,
            fallbackUnit: 'Pelayanan Statistik Terpadu',
            avatarClass:
                'bg-slate-200 text-mayura-navy dark:bg-slate-800 dark:text-slate-200',
            badgeClass: 'bg-mayura-navy text-white',
            borderClass:
                'border-mayura-navy/20 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/40',
        },
    ];

    const resourceTiles = [
        safeStats.visitorsCount !== null
            ? {
                  label: 'Pengunjung Terdaftar',
                  value: safeStats.visitorsCount,
                  sub: 'Terdeduplikasi per WA',
                  icon: Contact,
                  iconClass:
                      'bg-teal-100 text-mayura-teal dark:bg-teal-950/60 dark:text-teal-300',
              }
            : null,
        {
            label: 'Unit Kerja',
            value: safeStats.unitsCount,
            sub: `${safeStats.pstUnitsCount} unit PST`,
            icon: Network,
            iconClass:
                'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
        },
        {
            label: 'Jenis Layanan & SLA',
            value: safeStats.serviceTypesCount,
            sub: 'PST & Urusan Kantor',
            icon: ClipboardList,
            iconClass:
                'bg-orange-100 text-mayura-orange dark:bg-orange-950/60 dark:text-orange-300',
        },
        safeStats.usersCount !== null
            ? {
                  label: 'Akun Pegawai',
                  value: safeStats.usersCount,
                  sub: 'Aktif dalam cakupan',
                  icon: Users,
                  iconClass:
                      'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
              }
            : null,
        isMultiSatker && safeStats.satkersCount !== null
            ? {
                  label: 'Total Satker',
                  value: safeStats.satkersCount,
                  sub: `${safeStats.activeSatkersCount ?? 0} satker aktif`,
                  icon: Building2,
                  iconClass:
                      'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
              }
            : null,
    ].filter((item): item is NonNullable<typeof item> => item !== null);

    return (
        <>
            <Head title="Dashboard" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                {/* Hero Banner Gradient */}
                <section className="relative overflow-hidden rounded-2xl border border-mayura-navy/20 bg-gradient-to-br from-mayura-navy via-[#13385d] to-teal-900 p-6 text-white shadow-md">
                    <div className="pointer-events-none absolute -top-20 -right-16 size-64 rounded-full bg-mayura-teal/20 blur-3xl" />
                    <div className="pointer-events-none absolute -bottom-24 left-1/3 size-56 rounded-full bg-mayura-gold/15 blur-3xl" />

                    <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                        <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge className="border-white/20 bg-white/15 text-teal-100 hover:bg-white/20">
                                    <Sparkles className="mr-1.5 size-3.5 text-mayura-gold" />
                                    {appName} · {todayFormatted}
                                </Badge>
                                {roles.map((role) => (
                                    <Badge
                                        key={role}
                                        className="border-mayura-gold/40 bg-mayura-gold/20 text-xs font-semibold text-amber-200 uppercase hover:bg-mayura-gold/25"
                                    >
                                        {role}
                                    </Badge>
                                ))}
                            </div>

                            <div>
                                <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                                    Selamat datang, {auth.user?.full_name}
                                </h1>
                                <p className="mt-1 text-sm text-slate-200">
                                    {activeSatker
                                        ? `${isMultiSatker ? 'Konteks aktif' : 'Satuan Kerja aktif'}: ${activeSatker.code} — ${activeSatker.name}`
                                        : 'Konteks aktif: Semua Satker (Mode Global Super Admin)'}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            {activeSatker && (
                                <>
                                    <Button
                                        size="sm"
                                        className="bg-mayura-teal text-white shadow-xs hover:bg-teal-500"
                                        asChild
                                    >
                                        <a
                                            href={queueDisplayShow.url(
                                                activeSatker.slug,
                                            )}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            <MonitorPlay className="mr-1.5 size-4" />
                                            Display Antrian
                                        </a>
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                                        asChild
                                    >
                                        <a
                                            href={createPublicGuestbook.url(
                                                activeSatker.slug,
                                            )}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            <ExternalLink className="mr-1.5 size-3.5" />
                                            Buku Tamu
                                        </a>
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                                        asChild
                                    >
                                        <a
                                            href={createPublicRequest.url(
                                                activeSatker.slug,
                                            )}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            <ExternalLink className="mr-1.5 size-3.5" />
                                            Permintaan Online
                                        </a>
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                                        asChild
                                    >
                                        <a
                                            href={publicTrackingIndex.url(
                                                activeSatker.slug,
                                            )}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            <ExternalLink className="mr-1.5 size-3.5" />
                                            Lacak Tiket
                                        </a>
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                                        asChild
                                    >
                                        <a
                                            href={createPublicFeedback.url(
                                                activeSatker.slug,
                                            )}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            <ExternalLink className="mr-1.5 size-3.5" />
                                            Survei SKM
                                        </a>
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                </section>

                {/* Primary 4 KPI Highlight Cards */}
                <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {safeStats.todayVisitsCount !== null && (
                        <Card className="group relative overflow-hidden border-mayura-teal/25 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
                            <div className="h-1 w-full bg-gradient-to-r from-mayura-teal to-cyan-400" />
                            <CardHeader className="flex flex-row items-start justify-between pb-2">
                                <div>
                                    <CardTitle className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                        Kunjungan Lobi
                                    </CardTitle>
                                    <p className="text-[11px] text-muted-foreground">
                                        Hari ini / bulan ini
                                    </p>
                                </div>
                                <span className="flex size-10 items-center justify-center rounded-xl bg-teal-50 text-mayura-teal dark:bg-teal-950/60">
                                    <BookOpenCheck className="size-5" />
                                </span>
                            </CardHeader>
                            <CardContent>
                                <div className="font-mono text-3xl font-extrabold tracking-tight text-foreground">
                                    {safeStats.todayVisitsCount}{' '}
                                    <span className="text-base font-medium text-muted-foreground">
                                        / {safeStats.monthVisitsCount ?? 0}
                                    </span>
                                </div>
                                <div className="mt-2 flex items-center justify-between text-xs">
                                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 font-medium text-mayura-teal dark:bg-teal-950/50 dark:text-teal-300">
                                        <span className="font-mono font-bold">
                                            {safeStats.waitingVisitsCount ?? 0}
                                        </span>{' '}
                                        menunggu di lobi
                                    </span>
                                    <Link
                                        href={visitsIndex()}
                                        className="inline-flex items-center text-xs font-medium text-muted-foreground hover:text-mayura-teal"
                                    >
                                        Kelola
                                        <ArrowUpRight className="ml-0.5 size-3" />
                                    </Link>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {safeStats.openRequestsCount !== null && (
                        <Card className="group relative overflow-hidden border-mayura-orange/25 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
                            <div className="h-1 w-full bg-gradient-to-r from-mayura-orange to-amber-400" />
                            <CardHeader className="flex flex-row items-start justify-between pb-2">
                                <div>
                                    <CardTitle className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                        Tiket Aktif &amp; SLA
                                    </CardTitle>
                                    <p className="text-[11px] text-muted-foreground">
                                        Permohonan sedang berjalan
                                    </p>
                                </div>
                                <span className="flex size-10 items-center justify-center rounded-xl bg-orange-50 text-mayura-orange dark:bg-orange-950/60">
                                    <Ticket className="size-5" />
                                </span>
                            </CardHeader>
                            <CardContent>
                                <div className="flex items-baseline gap-2.5">
                                    <span className="font-mono text-3xl font-extrabold tracking-tight text-foreground">
                                        {safeStats.openRequestsCount}
                                    </span>
                                    {(safeStats.slaAtRiskCount ?? 0) > 0 && (
                                        <Badge
                                            variant="outline"
                                            className="gap-1 border-mayura-orange/50 bg-orange-50 text-xs font-semibold text-mayura-orange dark:bg-orange-950/40 dark:text-orange-300"
                                        >
                                            <AlertTriangle className="size-3" />
                                            <span className="font-mono">
                                                {safeStats.slaAtRiskCount}
                                            </span>{' '}
                                            risiko SLA
                                        </Badge>
                                    )}
                                </div>
                                <p className="mt-2 text-xs text-muted-foreground">
                                    <span className="font-mono font-semibold text-mayura-orange">
                                        {safeStats.slaWarningRequestsCount ?? 0}
                                    </span>{' '}
                                    mendekati ·{' '}
                                    <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                                        {safeStats.overdueRequestsCount ?? 0}
                                    </span>{' '}
                                    terlambat
                                </p>
                            </CardContent>
                        </Card>
                    )}

                    {safeStats.activeEventsCount !== null && (
                        <Card className="group relative overflow-hidden border-mayura-gold/35 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
                            <div className="h-1 w-full bg-gradient-to-r from-mayura-gold to-yellow-300" />
                            <CardHeader className="flex flex-row items-start justify-between pb-2">
                                <div>
                                    <CardTitle className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                        Tamu Undangan Hadir
                                    </CardTitle>
                                    <p className="text-[11px] text-muted-foreground">
                                        Check-in QR hari ini / bulan ini
                                    </p>
                                </div>
                                <span className="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-mayura-gold dark:bg-amber-950/60">
                                    <CalendarDays className="size-5" />
                                </span>
                            </CardHeader>
                            <CardContent>
                                <div className="font-mono text-3xl font-extrabold tracking-tight text-foreground">
                                    {safeStats.todayCheckedInInvitationsCount ??
                                        0}{' '}
                                    <span className="text-base font-medium text-muted-foreground">
                                        /{' '}
                                        {safeStats.monthCheckedInInvitationsCount ??
                                            0}
                                    </span>
                                </div>
                                <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                                    <span>
                                        <span className="font-mono font-semibold text-mayura-gold">
                                            {safeStats.activeEventsCount}
                                        </span>{' '}
                                        agenda aktif
                                    </span>
                                    {hasPermission('events.view') && (
                                        <Link
                                            href={eventsIndex()}
                                            className="inline-flex items-center font-medium hover:text-foreground"
                                        >
                                            Agenda
                                            <ArrowUpRight className="ml-0.5 size-3" />
                                        </Link>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {safeStats.avgFeedbackRating !== null && (
                        <Card className="group relative overflow-hidden border-mayura-navy/25 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
                            <div className="h-1 w-full bg-gradient-to-r from-mayura-navy via-indigo-500 to-mayura-gold" />
                            <CardHeader className="flex flex-row items-start justify-between pb-2">
                                <div>
                                    <CardTitle className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                        Skor Kepuasan (SKM)
                                    </CardTitle>
                                    <p className="text-[11px] text-muted-foreground">
                                        Dari{' '}
                                        <span className="font-mono font-semibold text-foreground">
                                            {safeStats.feedbacksCount ?? 0}
                                        </span>{' '}
                                        responden
                                    </p>
                                </div>
                                <span className="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-500 dark:bg-amber-950/60">
                                    <Star className="size-5 fill-amber-400 text-amber-500" />
                                </span>
                            </CardHeader>
                            <CardContent>
                                <div className="flex items-baseline gap-2">
                                    <span className="font-mono text-3xl font-extrabold tracking-tight text-foreground">
                                        {safeStats.avgFeedbackRating.toFixed(1)}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        / 5.0
                                    </span>
                                </div>
                                {safeStats.avgStaffRating !== undefined &&
                                    safeStats.avgStaffRating !== null &&
                                    safeStats.avgFacilityRating !== undefined &&
                                    safeStats.avgFacilityRating !== null && (
                                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                                            <Badge
                                                variant="outline"
                                                className="border-mayura-teal/40 bg-teal-50/50 font-mono dark:bg-teal-950/30"
                                            >
                                                Petugas{' '}
                                                {safeStats.avgStaffRating.toFixed(
                                                    1,
                                                )}
                                            </Badge>
                                            <Badge
                                                variant="outline"
                                                className="border-amber-400/50 bg-amber-50/50 font-mono dark:bg-amber-950/30"
                                            >
                                                Sarpras{' '}
                                                {safeStats.avgFacilityRating.toFixed(
                                                    1,
                                                )}
                                            </Badge>
                                        </div>
                                    )}
                            </CardContent>
                        </Card>
                    )}
                </section>

                {/* Spotlight: Petugas Jaga Hari Ini & Ringkasan Master Data */}
                <section className="grid gap-6 lg:grid-cols-12">
                    {todayDutyRoster && (
                        <Card
                            className="flex flex-col justify-between overflow-hidden border-mayura-navy/15 shadow-xs lg:col-span-7"
                            data-test="dashboard-duty-roster"
                        >
                            <CardHeader className="flex flex-col justify-between gap-2 pb-3 sm:flex-row sm:items-center">
                                <div>
                                    <CardTitle className="flex items-center gap-2 text-base">
                                        <UserCheck className="size-5 text-mayura-teal" />
                                        <span>Petugas Jaga Hari Ini</span>
                                        {todayDutyRoster.all_notified && (
                                            <Badge className="bg-emerald-600 text-[10px] text-white">
                                                <CheckCircle2 className="mr-1 size-3" />
                                                WA 07:45 Terkirim
                                            </Badge>
                                        )}
                                    </CardTitle>
                                    <CardDescription className="text-xs">
                                        {todayDutyRoster.date_label} · 1 Petugas
                                        Resepsionis &amp; 2 Petugas PST
                                    </CardDescription>
                                </div>
                                <Button variant="outline" size="sm" asChild>
                                    <Link href={dutySchedulesIndex()}>
                                        <CalendarClock className="mr-1.5 size-3.5 text-mayura-teal" />
                                        Jadwal Jaga
                                    </Link>
                                </Button>
                            </CardHeader>
                            <CardContent>
                                <div className="grid gap-3 sm:grid-cols-3">
                                    {dutyCards.map((slot) => (
                                        <div
                                            key={slot.key}
                                            className={`flex flex-col justify-between rounded-xl border p-3.5 transition hover:shadow-xs ${slot.borderClass}`}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <Badge
                                                    className={`text-[10px] font-semibold ${slot.badgeClass}`}
                                                >
                                                    {slot.roleBadge}
                                                </Badge>
                                                <div
                                                    className={`flex size-8 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ${slot.avatarClass}`}
                                                >
                                                    {getInitials(
                                                        slot.officer?.full_name,
                                                    )}
                                                </div>
                                            </div>
                                            <div className="mt-3">
                                                <div className="line-clamp-1 text-sm font-bold text-mayura-navy dark:text-white">
                                                    {slot.officer?.full_name ??
                                                        'Belum dijadwalkan'}
                                                </div>
                                                <div className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                                                    {slot.officer?.unit_name ??
                                                        slot.fallbackUnit}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    <Card
                        className={`shadow-xs ${todayDutyRoster ? 'lg:col-span-5' : 'lg:col-span-12'}`}
                    >
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base">
                                Ringkasan Sumber Daya &amp; Master
                            </CardTitle>
                            <CardDescription className="text-xs">
                                Kapasitas layanan dan data master aktif saat
                                ini.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-2 gap-3">
                                {resourceTiles.map((tile) => {
                                    const Icon = tile.icon;
                                    return (
                                        <div
                                            key={tile.label}
                                            className="flex items-center gap-3 rounded-xl border bg-muted/20 p-3 transition hover:bg-muted/35"
                                        >
                                            <div
                                                className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tile.iconClass}`}
                                            >
                                                <Icon className="size-5" />
                                            </div>
                                            <div className="min-w-0">
                                                <div className="font-mono text-xl leading-tight font-bold text-foreground">
                                                    {tile.value}
                                                </div>
                                                <div className="truncate text-xs font-medium text-foreground/90">
                                                    {tile.label}
                                                </div>
                                                <div className="truncate text-[11px] text-muted-foreground">
                                                    {tile.sub}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </CardContent>
                    </Card>
                </section>

                {/* Grafik Tren Kunjungan, Sebaran Instansi & Monitoring SLA */}
                {(dailyTrends.length > 0 ||
                    institutionBreakdown.length > 0) && (
                    <div className="grid gap-6 lg:grid-cols-3">
                        {dailyTrends.length > 0 && (
                            <VisitTrendsChart
                                dailyTrends={dailyTrends}
                                monthlyTrends={monthlyTrends}
                            />
                        )}
                        {institutionBreakdown.length > 0 && (
                            <InstitutionBreakdownCard
                                items={institutionBreakdown}
                            />
                        )}
                    </div>
                )}

                {slaPerformance.length > 0 && (
                    <SlaPerformanceTable rows={slaPerformance} />
                )}

                {/* Navigasi Cepat & Ringkasan Sesi */}
                <div className="grid gap-6 lg:grid-cols-12">
                    <Card className="shadow-xs lg:col-span-8">
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base">
                                Akses Cepat Operasional &amp; Master Data
                            </CardTitle>
                            <CardDescription className="text-xs">
                                Pintasan langsung ke seluruh modul sesuai hak
                                akses peran Anda.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-wrap gap-2">
                            {hasPermission('visits.view') && (
                                <>
                                    <Button
                                        size="sm"
                                        className="bg-mayura-navy text-white hover:bg-mayura-navy/90 dark:bg-mayura-teal dark:hover:bg-teal-600"
                                        asChild
                                    >
                                        <Link href={visitsIndex()}>
                                            <BookOpenCheck className="mr-1.5 size-4" />
                                            Operasional Kunjungan
                                        </Link>
                                    </Button>
                                    <Button variant="outline" size="sm" asChild>
                                        <Link href={dutySchedulesIndex()}>
                                            <CalendarClock className="mr-1.5 size-4 text-mayura-teal" />
                                            Jadwal Petugas Jaga
                                        </Link>
                                    </Button>
                                </>
                            )}
                            {hasPermission('visitors.view') && (
                                <Button variant="outline" size="sm" asChild>
                                    <Link href={visitorsIndex()}>
                                        <Contact className="mr-1.5 size-4" />
                                        Data Pengunjung
                                    </Link>
                                </Button>
                            )}
                            {hasPermission('events.view') && (
                                <Button variant="outline" size="sm" asChild>
                                    <Link href={eventsIndex()}>
                                        <CalendarDays className="mr-1.5 size-4" />
                                        Agenda &amp; Undangan
                                    </Link>
                                </Button>
                            )}
                            {hasPermission('invitations.verify') && (
                                <Button variant="outline" size="sm" asChild>
                                    <Link href={invitationsVerify()}>
                                        <QrCode className="mr-1.5 size-4" />
                                        Verifikasi QR Tamu
                                    </Link>
                                </Button>
                            )}
                            {hasPermission('service_requests.view') && (
                                <Button variant="outline" size="sm" asChild>
                                    <Link href={requestsIndex()}>
                                        <Ticket className="mr-1.5 size-4" />
                                        Tiket Layanan
                                    </Link>
                                </Button>
                            )}
                            {hasPermission('reports.export') && (
                                <Button variant="outline" size="sm" asChild>
                                    <Link href={reportsIndex()}>
                                        <FileSpreadsheet className="mr-1.5 size-4" />
                                        Laporan &amp; Ekspor
                                    </Link>
                                </Button>
                            )}
                            {(hasRole('super_admin') || hasRole('admin')) &&
                                hasPermission('wa_logs.view') && (
                                    <Button variant="outline" size="sm" asChild>
                                        <Link href={notificationsIndex()}>
                                            <MessageSquareText className="mr-1.5 size-4" />
                                            Log WhatsApp
                                        </Link>
                                    </Button>
                                )}
                            {(hasRole('super_admin') || hasRole('admin')) &&
                                hasPermission('audit_logs.view') && (
                                    <Button variant="outline" size="sm" asChild>
                                        <Link href={auditLogsIndex()}>
                                            <History className="mr-1.5 size-4" />
                                            Audit Log
                                        </Link>
                                    </Button>
                                )}
                            {isMultiSatker &&
                                hasRole('super_admin') &&
                                hasPermission('satkers.view') && (
                                    <Button variant="outline" size="sm" asChild>
                                        <Link href={satkersIndex()}>
                                            <Building2 className="mr-1.5 size-4" />
                                            Kelola Satker
                                        </Link>
                                    </Button>
                                )}
                            {hasPermission('units.view') && (
                                <Button variant="outline" size="sm" asChild>
                                    <Link href={unitsIndex()}>
                                        <Network className="mr-1.5 size-4" />
                                        Unit Kerja
                                    </Link>
                                </Button>
                            )}
                            {hasPermission('service_types.view') && (
                                <Button variant="outline" size="sm" asChild>
                                    <Link href={serviceTypesIndex()}>
                                        <ClipboardList className="mr-1.5 size-4" />
                                        Jenis Layanan &amp; SLA
                                    </Link>
                                </Button>
                            )}
                            {(hasRole('super_admin') || hasRole('admin')) &&
                                hasPermission('users.view') && (
                                    <Button variant="outline" size="sm" asChild>
                                        <Link href={usersIndex()}>
                                            <Users className="mr-1.5 size-4" />
                                            Pegawai &amp; Akses
                                        </Link>
                                    </Button>
                                )}
                            {(hasRole('super_admin') || hasRole('admin')) && (
                                <Button variant="outline" size="sm" asChild>
                                    <Link href={masterSettingsEdit()}>
                                        <Settings className="mr-1.5 size-4 text-mayura-teal" />
                                        Settings
                                    </Link>
                                </Button>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="shadow-xs lg:col-span-4">
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-base">
                                <ShieldCheck className="size-4 text-mayura-teal" />
                                <span>
                                    {isMultiSatker
                                        ? 'Isolasi Multi-Satker & RBAC'
                                        : 'Hak Akses & Cakupan Sesi'}
                                </span>
                            </CardTitle>
                            <CardDescription className="text-xs">
                                Informasi akun dan cakupan operasional Anda.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3 text-xs text-muted-foreground">
                            <div className="flex items-center gap-3 rounded-xl border bg-muted/25 p-3">
                                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-mayura-navy font-mono text-sm font-bold text-white">
                                    {getInitials(auth.user?.full_name)}
                                </div>
                                <div className="min-w-0">
                                    <div className="truncate text-sm font-semibold text-foreground">
                                        {auth.user?.full_name}
                                    </div>
                                    <div className="truncate font-mono text-[11px]">
                                        NIP: {auth.user?.nip ?? '—'}
                                    </div>
                                    <div className="truncate text-[11px]">
                                        Unit:{' '}
                                        {auth.user?.unit?.name ?? 'Semua Unit'}
                                    </div>
                                </div>
                            </div>
                            <p className="leading-relaxed">
                                {isMultiSatker
                                    ? hasRole('super_admin')
                                        ? 'Sebagai Super Admin, gunakan Satker Switcher di pojok kanan atas untuk menyaring atau mengelola data satker tertentu.'
                                        : 'Seluruh data pengunjung, kunjungan lobi, dan master data otomatis terisolasi ke Satker Anda.'
                                    : `Operasional sistem berjalan terpusat pada ${activeSatker ? `${activeSatker.name} (${activeSatker.code})` : 'satu satuan kerja aktif'}.`}
                            </p>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: dashboard(),
        },
    ],
};
