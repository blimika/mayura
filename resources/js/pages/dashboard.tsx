import { Head, Link, usePage } from '@inertiajs/react';
import {
    Activity,
    AlertTriangle,
    ArrowRight,
    ArrowUpRight,
    BookOpenCheck,
    Building2,
    CalendarClock,
    CalendarDays,
    CalendarOff,
    CheckCircle2,
    ClipboardCheck,
    ClipboardList,
    Clock,
    Contact,
    ExternalLink,
    FileSpreadsheet,
    History,
    MailPlus,
    MapPin,
    MessageSquareText,
    MonitorPlay,
    QrCode,
    Settings,
    ShieldCheck,
    Sparkles,
    Star,
    Ticket,
    Timer,
    UserCheck,
    Users,
} from 'lucide-react';
import {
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
import { index as eventsIndex, show as showEvent } from '@/routes/events';
import { index as holidaysIndex } from '@/routes/holidays';
import { verify as invitationsVerify } from '@/routes/invitations';
import { edit as masterSettingsEdit } from '@/routes/master-settings';
import { index as messageTemplatesIndex } from '@/routes/message-templates';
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
import { index as skdRespondentsIndex } from '@/routes/skd-respondents';
import { index as usersIndex } from '@/routes/users';
import { index as visitorsIndex } from '@/routes/visitors';
import { index as visitsIndex } from '@/routes/visits';
import type {
    DailyDutyRoster,
    DashboardRecentVisitItem,
    DashboardUpcomingEventItem,
    SlaPerformanceItem,
    VisitTrendPoint,
} from '@/types';

type DashboardStats = {
    satkersCount: number | null;
    activeSatkersCount: number | null;
    serviceTypesCount: number;
    usersCount: number | null;
    visitorsCount: number | null;
    todayVisitsCount: number | null;
    monthVisitsCount: number | null;
    waitingVisitsCount: number | null;
    servingVisitsCount?: number | null;
    completedTodayVisitsCount?: number | null;
    avgWaitMinutes?: number | null;
    avgServiceMinutes?: number | null;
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

type OfficeStatus = {
    is_open: boolean;
    is_working_day: boolean;
    is_weekend: boolean;
    is_holiday: boolean;
    is_before_open: boolean;
    is_outside_service_hours: boolean;
    holiday_name: string | null;
    service_start_time: string;
    service_end_time: string;
    service_hours_label: string;
    reason: string | null;
    message: string;
    today_date: string;
    today_label: string;
    next_working_day: string;
    next_working_day_label: string;
    reopen_date: string;
    reopen_label: string;
};

type UpcomingHolidayItem = {
    id: number;
    date: string;
    day: string;
    month_short: string;
    date_label: string;
    name: string;
    is_national: boolean;
    is_today: boolean;
    days_until: number;
};

type DutyScheduleSummary = {
    month_label: string;
    workdays_in_month: number;
    scheduled_workdays: number;
    holidays_in_month: number;
    upcoming_holidays: UpcomingHolidayItem[];
    next_working_day_roster: DailyDutyRoster | null;
};

type Props = {
    stats?: DashboardStats;
    dailyTrends?: VisitTrendPoint[];
    monthlyTrends?: VisitTrendPoint[];
    recentVisits?: DashboardRecentVisitItem[];
    upcomingEvents?: DashboardUpcomingEventItem[];
    slaPerformance?: SlaPerformanceItem[];
    todayDutyRoster?: DailyDutyRoster | null;
    officeStatus?: OfficeStatus | null;
    dutyScheduleSummary?: DutyScheduleSummary | null;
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

const getGreeting = (): string => {
    const hour = new Date().getHours();
    if (hour < 11) return 'Selamat pagi';
    if (hour < 15) return 'Selamat siang';
    if (hour < 18) return 'Selamat sore';
    return 'Selamat malam';
};

const formatTimeShort = (iso: string | null | undefined): string => {
    if (!iso) return '—';
    return new Date(iso).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    });
};

const visitStatusStyle = (
    status: DashboardRecentVisitItem['status'],
): { label: string; className: string } => {
    switch (status) {
        case 'MENUNGGU':
            return {
                label: 'Menunggu',
                className:
                    'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
            };
        case 'DILAYANI':
            return {
                label: 'Dilayani',
                className:
                    'border-mayura-teal/40 bg-teal-50 text-mayura-teal dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-300',
            };
        case 'SELESAI':
            return {
                label: 'Selesai',
                className:
                    'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
            };
        case 'BATAL':
            return {
                label: 'Batal',
                className:
                    'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300',
            };
    }
};

export default function Dashboard({
    stats,
    dailyTrends = [],
    monthlyTrends = [],
    recentVisits = [],
    upcomingEvents = [],
    slaPerformance = [],
    todayDutyRoster = null,
    officeStatus = null,
    dutyScheduleSummary = null,
}: Props) {
    const { auth, name, satkerContext } = usePage().props;
    const roles = auth.user?.roles ?? [];
    const permissions = auth.user?.permissions ?? [];

    const hasRole = (role: string) => roles.includes(role);
    const hasPermission = (permission: string) =>
        permissions.includes(permission);
    const isAdmin = hasRole('super_admin') || hasRole('admin');

    const safeStats: DashboardStats = stats ?? {
        satkersCount: null,
        activeSatkersCount: null,
        serviceTypesCount: 0,
        usersCount: null,
        visitorsCount: null,
        todayVisitsCount: null,
        monthVisitsCount: null,
        waitingVisitsCount: null,
        servingVisitsCount: null,
        completedTodayVisitsCount: null,
        avgWaitMinutes: null,
        avgServiceMinutes: null,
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

    const todayFormatted =
        officeStatus?.today_label ??
        new Date().toLocaleDateString('id-ID', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        });

    const isWorkingDay = officeStatus ? officeStatus.is_working_day : true;

    const buildDutySlots = (roster: DailyDutyRoster | null) => {
        const pst1 =
            roster?.pst_officers.find((o) => o.slot_number === 1) ??
            roster?.pst_officers[0] ??
            null;
        const pst2 =
            roster?.pst_officers.find((o) => o.slot_number === 2) ??
            roster?.pst_officers[1] ??
            null;

        return [
            {
                key: 'receptionist',
                roleBadge: 'Resepsionis',
                officer: roster?.receptionist ?? null,
                fallbackUnit: 'Meja Resepsionis & Buku Tamu',
                avatarClass:
                    'bg-amber-100 text-amber-800 ring-1 ring-amber-300/70 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800',
                badgeClass: 'bg-mayura-gold text-slate-950',
                borderClass:
                    'border-amber-200/80 bg-gradient-to-r from-amber-50/70 to-background dark:border-amber-900/60 dark:from-amber-950/25 dark:to-card',
            },
            {
                key: 'pst-1',
                roleBadge: 'Petugas PST 1',
                officer: pst1,
                fallbackUnit: 'Pelayanan Statistik Terpadu',
                avatarClass:
                    'bg-teal-100 text-mayura-teal ring-1 ring-mayura-teal/30 dark:bg-teal-950/60 dark:text-teal-300 dark:ring-teal-800',
                badgeClass: 'bg-mayura-teal text-white',
                borderClass:
                    'border-mayura-teal/30 bg-gradient-to-r from-teal-50/70 to-background dark:border-teal-900/60 dark:from-teal-950/25 dark:to-card',
            },
            {
                key: 'pst-2',
                roleBadge: 'Petugas PST 2',
                officer: pst2,
                fallbackUnit: 'Pelayanan Statistik Terpadu',
                avatarClass:
                    'bg-slate-200 text-mayura-navy ring-1 ring-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700',
                badgeClass: 'bg-mayura-navy text-white',
                borderClass:
                    'border-mayura-navy/20 bg-gradient-to-r from-slate-100/75 to-background dark:border-slate-800 dark:from-slate-900/50 dark:to-card',
            },
        ];
    };

    const dutyCards = buildDutySlots(todayDutyRoster);
    const nextDutyRoster = dutyScheduleSummary?.next_working_day_roster ?? null;
    const nextDutyCards = buildDutySlots(nextDutyRoster);

    const scheduleCoveragePct =
        dutyScheduleSummary && dutyScheduleSummary.workdays_in_month > 0
            ? Math.min(
                  100,
                  Math.round(
                      (dutyScheduleSummary.scheduled_workdays /
                          dutyScheduleSummary.workdays_in_month) *
                          100,
                  ),
              )
            : 0;

    const resourceTiles = [
        safeStats.visitorsCount !== null
            ? {
                  label: 'Pengunjung',
                  value: safeStats.visitorsCount,
                  sub: 'Profil terdaftar',
                  icon: Contact,
                  href: hasPermission('visitors.view') ? visitorsIndex() : null,
                  iconClass:
                      'bg-teal-100 text-mayura-teal dark:bg-teal-950/60 dark:text-teal-300',
              }
            : null,
        {
            label: 'Jenis Layanan',
            value: safeStats.serviceTypesCount,
            sub: 'PST & Kantor',
            icon: ClipboardList,
            href: hasPermission('service_types.view')
                ? serviceTypesIndex()
                : null,
            iconClass:
                'bg-orange-100 text-mayura-orange dark:bg-orange-950/60 dark:text-orange-300',
        },
        safeStats.usersCount !== null
            ? {
                  label: 'Pegawai',
                  value: safeStats.usersCount,
                  sub: 'Akun aktif',
                  icon: Users,
                  href:
                      isAdmin && hasPermission('users.view')
                          ? usersIndex()
                          : null,
                  iconClass:
                      'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
              }
            : null,
        isMultiSatker && safeStats.satkersCount !== null
            ? {
                  label: 'Satker',
                  value: safeStats.satkersCount,
                  sub: `${safeStats.activeSatkersCount ?? 0} aktif`,
                  icon: Building2,
                  href:
                      hasRole('super_admin') && hasPermission('satkers.view')
                          ? satkersIndex()
                          : null,
                  iconClass:
                      'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
              }
            : null,
    ].filter((item): item is NonNullable<typeof item> => item !== null);

    const skmScore = safeStats.avgFeedbackRating ?? 0;
    const skmPercent = Math.min(100, Math.max(0, (skmScore / 5) * 100));
    const showEventsPanel = hasPermission('events.view');
    const showLobbyPanel = hasPermission('visits.view');
    const upcomingHolidays = dutyScheduleSummary?.upcoming_holidays ?? [];

    return (
        <>
            <Head title="Dashboard" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                {/* Hero Banner */}
                <section className="relative overflow-hidden rounded-2xl border border-mayura-navy/25 bg-gradient-to-br from-[#081930] via-mayura-navy to-[#0c5b63] p-6 text-white shadow-lg">
                    {/* Decorative Ambient Glow & Subtle Grid */}
                    <div className="pointer-events-none absolute -top-28 -right-24 size-80 rounded-full bg-mayura-teal/30 blur-3xl" />
                    <div className="pointer-events-none absolute -bottom-28 left-1/4 size-72 rounded-full bg-mayura-gold/20 blur-3xl" />
                    <div
                        className="pointer-events-none absolute inset-0 opacity-[0.06]"
                        style={{
                            backgroundImage:
                                'radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)',
                            backgroundSize: '20px 20px',
                        }}
                    />

                    <div className="relative flex flex-col gap-5">
                        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                            <div className="space-y-3">
                                {/* Top Context & Status Pills */}
                                <div className="flex flex-wrap items-center gap-2">
                                    <Badge className="border-white/20 bg-white/12 text-teal-100 backdrop-blur-xs hover:bg-white/20">
                                        <Sparkles className="mr-1.5 size-3.5 text-amber-300" />
                                        {appName} · {todayFormatted}
                                    </Badge>

                                    {officeStatus && (
                                        <Badge
                                            data-test="dashboard-office-status-badge"
                                            className={
                                                officeStatus.is_open
                                                    ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/25'
                                                    : !officeStatus.is_working_day
                                                      ? 'border-rose-400/45 bg-rose-500/25 text-rose-100 hover:bg-rose-500/30'
                                                      : 'border-amber-400/45 bg-amber-500/20 text-amber-100 hover:bg-amber-500/25'
                                            }
                                        >
                                            {officeStatus.is_open ? (
                                                <>
                                                    <span className="mr-1.5 inline-flex size-2 rounded-full bg-emerald-400" />
                                                    Layanan Buka ·{' '}
                                                    {
                                                        officeStatus.service_hours_label
                                                    }
                                                </>
                                            ) : !officeStatus.is_working_day ? (
                                                <>
                                                    <CalendarOff className="mr-1.5 size-3.5 text-rose-200" />
                                                    Tutup ·{' '}
                                                    {officeStatus.reason}
                                                </>
                                            ) : (
                                                <>
                                                    <Clock className="mr-1.5 size-3.5 text-amber-200" />
                                                    {officeStatus.reason}
                                                </>
                                            )}
                                        </Badge>
                                    )}

                                    {roles.map((role) => (
                                        <Badge
                                            key={role}
                                            className="border-amber-400/35 bg-amber-400/15 text-[11px] font-semibold text-amber-200 uppercase hover:bg-amber-400/25"
                                        >
                                            {role}
                                        </Badge>
                                    ))}
                                </div>

                                <div>
                                    <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                                        {getGreeting()}, {auth.user?.full_name}
                                    </h1>
                                    <p className="mt-1 text-sm text-slate-200/90">
                                        {activeSatker
                                            ? `${isMultiSatker ? 'Konteks aktif' : 'Satuan Kerja aktif'}: ${activeSatker.code} — ${activeSatker.name}`
                                            : 'Konteks aktif: Semua Satker (Mode Global Super Admin)'}
                                    </p>
                                    {officeStatus && !officeStatus.is_open && (
                                        <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-teal-100/90">
                                            <Clock className="size-3.5 text-amber-300" />
                                            <span>
                                                Layanan langsung dibuka kembali:{' '}
                                                <strong className="font-semibold text-white">
                                                    {officeStatus.reopen_label}
                                                </strong>
                                            </span>
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Live Lobby Pulse Card inside Hero */}
                            {safeStats.todayVisitsCount !== null && (
                                <div className="flex flex-col gap-2 rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-md">
                                    <div className="flex items-center justify-between gap-4 px-1">
                                        <div className="flex items-center gap-2">
                                            <span className="relative flex size-2.5">
                                                <span
                                                    className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${
                                                        officeStatus &&
                                                        !officeStatus.is_open
                                                            ? 'bg-slate-300'
                                                            : 'animate-ping bg-emerald-400'
                                                    }`}
                                                />
                                                <span
                                                    className={`relative inline-flex size-2.5 rounded-full ${
                                                        officeStatus &&
                                                        !officeStatus.is_open
                                                            ? 'bg-slate-300'
                                                            : 'bg-emerald-400'
                                                    }`}
                                                />
                                            </span>
                                            <span className="text-[11px] font-bold tracking-wider text-teal-100 uppercase">
                                                Status Lobi Hari Ini
                                            </span>
                                        </div>
                                        <Link
                                            href={visitsIndex()}
                                            className="inline-flex items-center text-[11px] font-medium text-teal-200 transition hover:text-white"
                                        >
                                            Antrian
                                            <ArrowUpRight className="ml-0.5 size-3" />
                                        </Link>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2">
                                        <div className="rounded-xl border border-white/10 bg-black/15 px-3 py-2 text-center">
                                            <div className="font-mono text-lg leading-none font-extrabold text-amber-300">
                                                {safeStats.waitingVisitsCount ??
                                                    0}
                                            </div>
                                            <div className="mt-1 text-[10px] font-medium text-slate-200">
                                                Menunggu
                                            </div>
                                        </div>
                                        <div className="rounded-xl border border-white/10 bg-black/15 px-3 py-2 text-center">
                                            <div className="font-mono text-lg leading-none font-extrabold text-teal-300">
                                                {safeStats.servingVisitsCount ??
                                                    0}
                                            </div>
                                            <div className="mt-1 text-[10px] font-medium text-slate-200">
                                                Dilayani
                                            </div>
                                        </div>
                                        <div className="rounded-xl border border-white/10 bg-black/15 px-3 py-2 text-center">
                                            <div className="font-mono text-lg leading-none font-extrabold text-emerald-300">
                                                {safeStats.completedTodayVisitsCount ??
                                                    0}
                                            </div>
                                            <div className="mt-1 text-[10px] font-medium text-slate-200">
                                                Selesai
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Quick Public Portal Links */}
                        {activeSatker && (
                            <div className="flex flex-wrap items-center gap-2 border-t border-white/12 pt-4">
                                <span className="mr-1 text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
                                    Portal Publik:
                                </span>
                                <Button
                                    size="sm"
                                    className="h-8 rounded-lg bg-mayura-teal text-xs font-semibold text-white shadow-sm hover:bg-teal-500"
                                    asChild
                                >
                                    <a
                                        href={queueDisplayShow.url(
                                            activeSatker.slug,
                                        )}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <MonitorPlay className="mr-1.5 size-3.5" />
                                        Display TV Antrian
                                    </a>
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-8 rounded-lg border-white/20 bg-white/10 text-xs text-white hover:bg-white/20 hover:text-white"
                                    asChild
                                >
                                    <a
                                        href={createPublicGuestbook.url(
                                            activeSatker.slug,
                                        )}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <ExternalLink className="mr-1.5 size-3" />
                                        Buku Tamu
                                    </a>
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-8 rounded-lg border-white/20 bg-white/10 text-xs text-white hover:bg-white/20 hover:text-white"
                                    asChild
                                >
                                    <a
                                        href={createPublicRequest.url(
                                            activeSatker.slug,
                                        )}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <ExternalLink className="mr-1.5 size-3" />
                                        Permintaan Online
                                    </a>
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-8 rounded-lg border-white/20 bg-white/10 text-xs text-white hover:bg-white/20 hover:text-white"
                                    asChild
                                >
                                    <a
                                        href={publicTrackingIndex.url(
                                            activeSatker.slug,
                                        )}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <ExternalLink className="mr-1.5 size-3" />
                                        Lacak Tiket
                                    </a>
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-8 rounded-lg border-white/20 bg-white/10 text-xs text-white hover:bg-white/20 hover:text-white"
                                    asChild
                                >
                                    <a
                                        href={createPublicFeedback.url(
                                            activeSatker.slug,
                                        )}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <ExternalLink className="mr-1.5 size-3" />
                                        Survei SKM
                                    </a>
                                </Button>
                            </div>
                        )}
                    </div>
                </section>

                {/* Primary 4 Executive KPI Cards */}
                <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {safeStats.todayVisitsCount !== null && (
                        <Card className="group relative overflow-hidden border-mayura-teal/25 bg-gradient-to-b from-teal-50/35 via-card to-card shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-mayura-teal/50 hover:shadow-md dark:from-teal-950/20">
                            <div className="h-1.5 w-full bg-gradient-to-r from-mayura-teal via-teal-400 to-cyan-400" />
                            <CardHeader className="flex flex-row items-start justify-between pb-2">
                                <div>
                                    <CardTitle className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                        Kunjungan Langsung
                                    </CardTitle>
                                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                                        Hari ini vs total bulan ini
                                    </p>
                                </div>
                                <span className="flex size-10 items-center justify-center rounded-xl bg-teal-100/80 text-mayura-teal ring-1 ring-mayura-teal/20 transition group-hover:scale-105 dark:bg-teal-950/70">
                                    <BookOpenCheck className="size-5" />
                                </span>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div className="flex items-baseline gap-2">
                                    <span className="font-mono text-3xl font-extrabold tracking-tight text-foreground">
                                        {safeStats.todayVisitsCount}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        / {safeStats.monthVisitsCount ?? 0} bln
                                        ini
                                    </span>
                                </div>
                                <div className="flex items-center justify-between border-t pt-2.5 text-xs">
                                    <div className="flex items-center gap-1.5">
                                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/80 px-2 py-0.5 font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                            <span className="font-mono font-bold">
                                                {safeStats.waitingVisitsCount ??
                                                    0}
                                            </span>{' '}
                                            tunggu
                                        </span>
                                        <span className="inline-flex items-center gap-1 rounded-full bg-teal-100/80 px-2 py-0.5 font-medium text-mayura-teal dark:bg-teal-950/60 dark:text-teal-300">
                                            <span className="font-mono font-bold">
                                                {safeStats.servingVisitsCount ??
                                                    0}
                                            </span>{' '}
                                            layani
                                        </span>
                                    </div>
                                    <Link
                                        href={visitsIndex()}
                                        className="inline-flex items-center font-semibold text-mayura-teal hover:underline"
                                    >
                                        Kelola
                                        <ArrowUpRight className="ml-0.5 size-3.5" />
                                    </Link>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {safeStats.openRequestsCount !== null && (
                        <Card className="group relative overflow-hidden border-mayura-orange/25 bg-gradient-to-b from-orange-50/35 via-card to-card shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-mayura-orange/50 hover:shadow-md dark:from-orange-950/20">
                            <div className="h-1.5 w-full bg-gradient-to-r from-mayura-orange via-orange-400 to-amber-400" />
                            <CardHeader className="flex flex-row items-start justify-between pb-2">
                                <div>
                                    <CardTitle className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                        Tiket Aktif &amp; SLA
                                    </CardTitle>
                                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                                        Permohonan sedang berjalan
                                    </p>
                                </div>
                                <span className="flex size-10 items-center justify-center rounded-xl bg-orange-100/80 text-mayura-orange ring-1 ring-mayura-orange/20 transition group-hover:scale-105 dark:bg-orange-950/70">
                                    <Ticket className="size-5" />
                                </span>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div className="flex items-baseline gap-2.5">
                                    <span className="font-mono text-3xl font-extrabold tracking-tight text-foreground">
                                        {safeStats.openRequestsCount}
                                    </span>
                                    {(safeStats.slaAtRiskCount ?? 0) > 0 ? (
                                        <Badge
                                            variant="outline"
                                            className="gap-1 border-mayura-orange/50 bg-orange-50 text-[11px] font-semibold text-mayura-orange dark:bg-orange-950/40 dark:text-orange-300"
                                        >
                                            <AlertTriangle className="size-3" />
                                            <span className="font-mono">
                                                {safeStats.slaAtRiskCount}
                                            </span>{' '}
                                            risiko SLA
                                        </Badge>
                                    ) : (
                                        <Badge
                                            variant="outline"
                                            className="gap-1 border-emerald-300 bg-emerald-50 text-[11px] font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                                        >
                                            <CheckCircle2 className="size-3" />
                                            SLA Aman
                                        </Badge>
                                    )}
                                </div>
                                <div className="flex items-center justify-between border-t pt-2.5 text-xs text-muted-foreground">
                                    <span>
                                        <span className="font-mono font-bold text-mayura-orange">
                                            {safeStats.slaWarningRequestsCount ??
                                                0}
                                        </span>{' '}
                                        mendekati ·{' '}
                                        <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                                            {safeStats.overdueRequestsCount ??
                                                0}
                                        </span>{' '}
                                        lewat
                                    </span>
                                    <Link
                                        href={requestsIndex()}
                                        className="inline-flex items-center font-semibold text-mayura-orange hover:underline"
                                    >
                                        Tiket
                                        <ArrowUpRight className="ml-0.5 size-3.5" />
                                    </Link>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {safeStats.activeEventsCount !== null && (
                        <Card className="group relative overflow-hidden border-mayura-gold/30 bg-gradient-to-b from-amber-50/40 via-card to-card shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-mayura-gold/60 hover:shadow-md dark:from-amber-950/20">
                            <div className="h-1.5 w-full bg-gradient-to-r from-mayura-gold via-amber-400 to-yellow-300" />
                            <CardHeader className="flex flex-row items-start justify-between pb-2">
                                <div>
                                    <CardTitle className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                        Events &amp; Undangan
                                    </CardTitle>
                                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                                        Check-in hadir hari ini / bln ini
                                    </p>
                                </div>
                                <span className="flex size-10 items-center justify-center rounded-xl bg-amber-100/80 text-mayura-gold ring-1 ring-mayura-gold/25 transition group-hover:scale-105 dark:bg-amber-950/70">
                                    <CalendarDays className="size-5" />
                                </span>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div className="flex items-baseline gap-2">
                                    <span className="font-mono text-3xl font-extrabold tracking-tight text-foreground">
                                        {safeStats.todayCheckedInInvitationsCount ??
                                            0}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        /{' '}
                                        {safeStats.monthCheckedInInvitationsCount ??
                                            0}{' '}
                                        bln ini
                                    </span>
                                </div>
                                <div className="flex items-center justify-between border-t pt-2.5 text-xs">
                                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/80 px-2.5 py-0.5 font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                        <span className="font-mono font-bold">
                                            {safeStats.activeEventsCount}
                                        </span>{' '}
                                        event aktif
                                    </span>
                                    {hasPermission('events.view') && (
                                        <Link
                                            href={eventsIndex()}
                                            className="inline-flex items-center font-semibold text-mayura-gold hover:underline"
                                        >
                                            Agenda
                                            <ArrowUpRight className="ml-0.5 size-3.5" />
                                        </Link>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {safeStats.avgFeedbackRating !== null && (
                        <Card className="group relative overflow-hidden border-mayura-navy/20 bg-gradient-to-b from-indigo-50/35 via-card to-card shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-indigo-400/50 hover:shadow-md dark:from-indigo-950/20">
                            <div className="h-1.5 w-full bg-gradient-to-r from-mayura-navy via-indigo-500 to-amber-400" />
                            <CardHeader className="flex flex-row items-start justify-between pb-2">
                                <div>
                                    <CardTitle className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                        Skor Kepuasan (SKM)
                                    </CardTitle>
                                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                                        Dari{' '}
                                        <span className="font-mono font-semibold text-foreground">
                                            {safeStats.feedbacksCount ?? 0}
                                        </span>{' '}
                                        responden
                                    </p>
                                </div>
                                <span className="flex size-10 items-center justify-center rounded-xl bg-amber-100/80 text-amber-500 ring-1 ring-amber-400/30 transition group-hover:scale-105 dark:bg-amber-950/70">
                                    <Star className="size-5 fill-amber-400 text-amber-500" />
                                </span>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-baseline gap-1.5">
                                        <span className="font-mono text-3xl font-extrabold tracking-tight text-foreground">
                                            {skmScore.toFixed(1)}
                                        </span>
                                        <span className="text-sm font-medium text-muted-foreground">
                                            / 5.0
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-0.5">
                                        {[1, 2, 3, 4, 5].map((star) => (
                                            <Star
                                                key={star}
                                                className={`size-3.5 ${
                                                    skmScore >= star - 0.25
                                                        ? 'fill-amber-400 text-amber-400'
                                                        : 'text-muted-foreground/25'
                                                }`}
                                            />
                                        ))}
                                    </div>
                                </div>
                                <div className="space-y-1.5 border-t pt-2.5">
                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                        <div
                                            className="h-full rounded-full bg-gradient-to-r from-mayura-teal to-amber-400 transition-all"
                                            style={{ width: `${skmPercent}%` }}
                                        />
                                    </div>
                                    {safeStats.avgStaffRating !== undefined &&
                                        safeStats.avgStaffRating !== null &&
                                        safeStats.avgFacilityRating !==
                                            undefined &&
                                        safeStats.avgFacilityRating !==
                                            null && (
                                            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                                                <span>
                                                    Petugas:{' '}
                                                    <strong className="font-mono text-mayura-teal">
                                                        {safeStats.avgStaffRating.toFixed(
                                                            1,
                                                        )}
                                                    </strong>
                                                </span>
                                                <span>
                                                    Sarpras:{' '}
                                                    <strong className="font-mono text-mayura-gold">
                                                        {safeStats.avgFacilityRating.toFixed(
                                                            1,
                                                        )}
                                                    </strong>
                                                </span>
                                            </div>
                                        )}
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </section>

                {/* Row 2: Grafik Tren Kunjungan + Spotlight Events / Kegiatan Aktif */}
                {(dailyTrends.length > 0 || showEventsPanel) && (
                    <section className="grid gap-6 lg:grid-cols-12">
                        {dailyTrends.length > 0 && (
                            <VisitTrendsChart
                                dailyTrends={dailyTrends}
                                monthlyTrends={monthlyTrends}
                                className={
                                    showEventsPanel
                                        ? 'lg:col-span-8'
                                        : 'lg:col-span-12'
                                }
                            />
                        )}

                        {showEventsPanel && (
                            <Card
                                className={`flex flex-col overflow-hidden border-amber-300/40 shadow-xs dark:border-amber-900/50 ${
                                    dailyTrends.length > 0
                                        ? 'lg:col-span-4'
                                        : 'lg:col-span-12'
                                }`}
                                data-test="dashboard-upcoming-events"
                            >
                                <CardHeader className="flex flex-row items-center justify-between gap-2 border-b bg-gradient-to-r from-amber-50/70 to-transparent pb-3.5 dark:from-amber-950/25">
                                    <div>
                                        <CardTitle className="flex items-center gap-2 text-base font-bold text-mayura-navy dark:text-white">
                                            <span className="flex size-8 items-center justify-center rounded-lg bg-mayura-gold/15 text-mayura-gold">
                                                <CalendarDays className="size-4" />
                                            </span>
                                            <span>Events / Kegiatan Aktif</span>
                                        </CardTitle>
                                        <CardDescription className="mt-0.5 text-xs">
                                            Agenda berjalan &amp; mendatang
                                        </CardDescription>
                                    </div>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="h-7 px-2.5 text-xs"
                                        asChild
                                    >
                                        <Link href={eventsIndex()}>
                                            Semua
                                            <ArrowUpRight className="ml-1 size-3" />
                                        </Link>
                                    </Button>
                                </CardHeader>

                                <CardContent className="flex flex-1 flex-col gap-2.5 pt-4">
                                    {upcomingEvents.length === 0 ? (
                                        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed bg-muted/20 p-6 text-center">
                                            <CalendarDays className="size-8 text-muted-foreground/40" />
                                            <p className="mt-2 text-xs font-medium text-muted-foreground">
                                                Belum ada event aktif saat ini.
                                            </p>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                className="mt-3 h-7 text-xs"
                                                asChild
                                            >
                                                <Link href={eventsIndex()}>
                                                    Kelola Agenda
                                                </Link>
                                            </Button>
                                        </div>
                                    ) : (
                                        upcomingEvents.map((ev) => {
                                            const pct =
                                                ev.invitations_count > 0
                                                    ? Math.min(
                                                          100,
                                                          Math.round(
                                                              (ev.attended_count /
                                                                  ev.invitations_count) *
                                                                  100,
                                                          ),
                                                      )
                                                    : 0;
                                            return (
                                                <Link
                                                    key={ev.id}
                                                    href={showEvent(ev.id)}
                                                    className="group flex items-start gap-3 rounded-xl border bg-card p-3 transition hover:border-mayura-gold/50 hover:bg-amber-50/35 hover:shadow-2xs dark:hover:bg-amber-950/15"
                                                >
                                                    <div className="flex w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-mayura-gold/30 bg-amber-50 py-1.5 text-center dark:bg-amber-950/40">
                                                        <span className="font-mono text-base leading-none font-extrabold text-mayura-navy dark:text-amber-200">
                                                            {ev.event_date_day}
                                                        </span>
                                                        <span className="mt-0.5 text-[10px] font-bold tracking-wider text-mayura-gold uppercase">
                                                            {
                                                                ev.event_date_month
                                                            }
                                                        </span>
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-1.5">
                                                            <p className="truncate text-xs font-bold text-foreground group-hover:text-mayura-navy dark:group-hover:text-amber-200">
                                                                {ev.title}
                                                            </p>
                                                            {ev.is_today && (
                                                                <Badge className="shrink-0 bg-emerald-600 px-1.5 py-0 text-[9px] text-white">
                                                                    Hari Ini
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground">
                                                            <span className="inline-flex items-center gap-1 font-mono">
                                                                <Clock className="size-3" />
                                                                {ev.start_time}
                                                            </span>
                                                            <span className="inline-flex max-w-[150px] items-center gap-1 truncate">
                                                                <MapPin className="size-3 shrink-0" />
                                                                <span className="truncate">
                                                                    {
                                                                        ev.location
                                                                    }
                                                                </span>
                                                            </span>
                                                        </div>
                                                        <div className="mt-2 flex items-center gap-2">
                                                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                                                                <div
                                                                    className="h-full rounded-full bg-mayura-gold transition-all"
                                                                    style={{
                                                                        width: `${pct}%`,
                                                                    }}
                                                                />
                                                            </div>
                                                            <span className="font-mono text-[10px] font-semibold text-muted-foreground">
                                                                {
                                                                    ev.attended_count
                                                                }
                                                                /
                                                                {
                                                                    ev.invitations_count
                                                                }{' '}
                                                                hadir
                                                            </span>
                                                        </div>
                                                    </div>
                                                </Link>
                                            );
                                        })
                                    )}
                                </CardContent>
                            </Card>
                        )}
                    </section>
                )}

                {/* Row 3: Aktivitas Kunjungan Langsung Terbaru & Petugas Jaga Hari Ini */}
                {(showLobbyPanel || todayDutyRoster) && (
                    <section className="grid gap-6 lg:grid-cols-12">
                        {showLobbyPanel && (
                            <Card
                                className={`flex flex-col overflow-hidden border-border/80 shadow-xs ${
                                    todayDutyRoster
                                        ? 'lg:col-span-7'
                                        : 'lg:col-span-12'
                                }`}
                                data-test="dashboard-recent-visits"
                            >
                                <CardHeader className="flex flex-col justify-between gap-2 border-b bg-gradient-to-r from-teal-50/40 to-transparent pb-3.5 sm:flex-row sm:items-center dark:from-teal-950/20">
                                    <div>
                                        <CardTitle className="flex items-center gap-2 text-base font-bold text-mayura-navy dark:text-white">
                                            <span className="flex size-8 items-center justify-center rounded-lg bg-mayura-teal/15 text-mayura-teal">
                                                <Activity className="size-4" />
                                            </span>
                                            <span>
                                                Aktivitas Kunjungan Langsung
                                                Terbaru
                                            </span>
                                        </CardTitle>
                                        <CardDescription className="mt-0.5 text-xs">
                                            5 kunjungan terakhir lengkap dengan
                                            waktu Datang, Dilayani, dan Selesai.
                                        </CardDescription>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        {safeStats.avgWaitMinutes !== null &&
                                            safeStats.avgWaitMinutes !==
                                                undefined && (
                                                <Badge
                                                    variant="outline"
                                                    className="gap-1 bg-background font-mono text-[11px]"
                                                    title="Rata-rata waktu tunggu (30 hari terakhir)"
                                                >
                                                    <Timer className="size-3 text-mayura-teal" />
                                                    Tunggu ~
                                                    {safeStats.avgWaitMinutes}m
                                                </Badge>
                                            )}
                                        {safeStats.avgServiceMinutes !== null &&
                                            safeStats.avgServiceMinutes !==
                                                undefined && (
                                                <Badge
                                                    variant="outline"
                                                    className="gap-1 bg-background font-mono text-[11px]"
                                                    title="Rata-rata durasi layanan (30 hari terakhir)"
                                                >
                                                    <Clock className="size-3 text-emerald-600" />
                                                    Layani ~
                                                    {
                                                        safeStats.avgServiceMinutes
                                                    }
                                                    m
                                                </Badge>
                                            )}
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="h-7 px-2.5 text-xs"
                                            asChild
                                        >
                                            <Link href={visitsIndex()}>
                                                Semua
                                                <ArrowUpRight className="ml-1 size-3" />
                                            </Link>
                                        </Button>
                                    </div>
                                </CardHeader>

                                <CardContent className="flex-1 p-0">
                                    {recentVisits.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center p-10 text-center">
                                            <BookOpenCheck className="size-8 text-muted-foreground/40" />
                                            <p className="mt-2 text-xs text-muted-foreground">
                                                Belum ada data kunjungan
                                                langsung tercatat.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="divide-y">
                                            {recentVisits.map((visit) => {
                                                const st = visitStatusStyle(
                                                    visit.status,
                                                );
                                                return (
                                                    <div
                                                        key={visit.id}
                                                        className="flex flex-col justify-between gap-2.5 px-4 py-3 transition hover:bg-muted/25 sm:flex-row sm:items-center"
                                                    >
                                                        <div className="flex min-w-0 items-center gap-3">
                                                            <div
                                                                className={`flex h-9 w-16 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold ${
                                                                    visit.visit_category ===
                                                                    'PST'
                                                                        ? 'border-mayura-teal/40 bg-teal-50 text-mayura-teal dark:bg-teal-950/40 dark:text-teal-300'
                                                                        : visit.visit_category ===
                                                                            'URUSAN_KANTOR'
                                                                          ? 'border-mayura-orange/40 bg-orange-50 text-mayura-orange dark:bg-orange-950/40 dark:text-orange-300'
                                                                          : 'border-mayura-gold/40 bg-amber-50 text-mayura-gold dark:bg-amber-950/40 dark:text-amber-300'
                                                                }`}
                                                            >
                                                                {visit.queue_number ??
                                                                    visit.visit_category.slice(
                                                                        0,
                                                                        3,
                                                                    )}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <div className="flex items-center gap-1.5">
                                                                    <span className="truncate text-sm font-semibold text-foreground">
                                                                        {
                                                                            visit.visitor_name
                                                                        }
                                                                    </span>
                                                                    <Badge
                                                                        variant="outline"
                                                                        className={`shrink-0 px-1.5 py-0 text-[10px] font-semibold ${st.className}`}
                                                                    >
                                                                        {
                                                                            st.label
                                                                        }
                                                                    </Badge>
                                                                </div>
                                                                <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                                                    {visit.service_name ??
                                                                        visit.visit_category}
                                                                    {visit.institution_name
                                                                        ? ` · ${visit.institution_name}`
                                                                        : ''}
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <div className="flex shrink-0 items-center gap-1.5 font-mono text-[11px]">
                                                            <div className="rounded-md bg-muted/60 px-2 py-1 text-center">
                                                                <div className="font-sans text-[9px] text-muted-foreground uppercase">
                                                                    Datang
                                                                </div>
                                                                <div className="font-semibold text-foreground">
                                                                    {formatTimeShort(
                                                                        visit.checkin_at,
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <ArrowRight className="size-3 text-muted-foreground/40" />
                                                            <div className="rounded-md bg-teal-50/70 px-2 py-1 text-center dark:bg-teal-950/30">
                                                                <div className="font-sans text-[9px] text-mayura-teal uppercase dark:text-teal-300">
                                                                    Dilayani
                                                                </div>
                                                                <div className="font-semibold text-mayura-teal dark:text-teal-300">
                                                                    {formatTimeShort(
                                                                        visit.served_at,
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <ArrowRight className="size-3 text-muted-foreground/40" />
                                                            <div className="rounded-md bg-emerald-50/70 px-2 py-1 text-center dark:bg-emerald-950/30">
                                                                <div className="font-sans text-[9px] text-emerald-700 uppercase dark:text-emerald-400">
                                                                    Selesai
                                                                </div>
                                                                <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                                                                    {formatTimeShort(
                                                                        visit.checkout_at,
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        )}

                        {todayDutyRoster && (
                            <Card
                                className={`flex flex-col justify-between overflow-hidden border-border/80 shadow-xs ${
                                    showLobbyPanel
                                        ? 'lg:col-span-5'
                                        : 'lg:col-span-12'
                                }`}
                                data-test="dashboard-duty-roster"
                            >
                                <CardHeader
                                    className={`flex flex-row items-center justify-between gap-2 border-b pb-3.5 ${
                                        isWorkingDay
                                            ? 'bg-gradient-to-r from-slate-50/80 to-transparent dark:from-slate-900/40'
                                            : 'bg-gradient-to-r from-rose-50/70 to-transparent dark:from-rose-950/25'
                                    }`}
                                >
                                    <div>
                                        <CardTitle className="flex flex-wrap items-center gap-2 text-base font-bold text-mayura-navy dark:text-white">
                                            <span
                                                className={`flex size-8 items-center justify-center rounded-lg ${
                                                    isWorkingDay
                                                        ? 'bg-mayura-teal/15 text-mayura-teal'
                                                        : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                                }`}
                                            >
                                                {isWorkingDay ? (
                                                    <UserCheck className="size-4" />
                                                ) : (
                                                    <CalendarOff className="size-4" />
                                                )}
                                            </span>
                                            <span>Petugas Jaga Hari Ini</span>
                                            {isWorkingDay &&
                                                todayDutyRoster.all_notified && (
                                                    <Badge className="bg-emerald-600 text-[10px] text-white">
                                                        <CheckCircle2 className="mr-1 size-3" />
                                                        WA 07:45
                                                    </Badge>
                                                )}
                                            {!isWorkingDay && (
                                                <Badge
                                                    variant="outline"
                                                    className="border-rose-300 bg-rose-50 text-[10px] font-semibold text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
                                                    data-test="dashboard-duty-non-working-badge"
                                                >
                                                    {officeStatus?.is_holiday
                                                        ? 'Hari Libur'
                                                        : 'Akhir Pekan'}
                                                </Badge>
                                            )}
                                        </CardTitle>
                                        <CardDescription className="mt-0.5 text-xs">
                                            {todayDutyRoster.date_label}
                                        </CardDescription>
                                    </div>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="h-7 px-2.5 text-xs"
                                        asChild
                                    >
                                        <Link href={dutySchedulesIndex()}>
                                            <CalendarClock className="mr-1 size-3.5 text-mayura-teal" />
                                            Jadwal
                                        </Link>
                                    </Button>
                                </CardHeader>

                                <CardContent className="flex flex-1 flex-col justify-between gap-3 pt-4">
                                    {!isWorkingDay ? (
                                        <div
                                            className="flex flex-1 flex-col gap-3"
                                            data-test="dashboard-duty-non-working-panel"
                                        >
                                            <div className="rounded-xl border border-rose-200/80 bg-rose-50/55 p-3.5 dark:border-rose-900/60 dark:bg-rose-950/20">
                                                <div className="flex items-start gap-2.5">
                                                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-900/60 dark:text-rose-300">
                                                        <CalendarOff className="size-4" />
                                                    </span>
                                                    <div className="space-y-1">
                                                        <p className="text-xs font-bold text-rose-800 dark:text-rose-200">
                                                            Tidak Ada Jadwal
                                                            Petugas Jaga
                                                        </p>
                                                        <p className="text-[11px] leading-relaxed text-rose-700/90 dark:text-rose-300/90">
                                                            Hari ini adalah{' '}
                                                            <strong>
                                                                {officeStatus?.reason ??
                                                                    'hari libur / akhir pekan'}
                                                            </strong>
                                                            . Penugasan &amp;
                                                            pengingat WA
                                                            otomatis hanya aktif
                                                            pada hari kerja.
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>

                                            {nextDutyRoster && (
                                                <div className="space-y-2 rounded-xl border bg-muted/20 p-3">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-[11px] font-bold tracking-wide text-mayura-navy uppercase dark:text-slate-200">
                                                            Hari Kerja
                                                            Berikutnya
                                                        </span>
                                                        <span className="font-mono text-[10px] text-muted-foreground">
                                                            {
                                                                nextDutyRoster.date_label
                                                            }
                                                        </span>
                                                    </div>
                                                    {nextDutyRoster.total_assigned >
                                                    0 ? (
                                                        <div className="space-y-1.5">
                                                            {nextDutyCards.map(
                                                                (slot) => (
                                                                    <div
                                                                        key={
                                                                            slot.key
                                                                        }
                                                                        className="flex items-center justify-between gap-2 rounded-lg border bg-card px-2.5 py-1.5 text-xs"
                                                                    >
                                                                        <span className="truncate font-semibold text-foreground">
                                                                            {slot
                                                                                .officer
                                                                                ?.full_name ??
                                                                                'Belum dijadwalkan'}
                                                                        </span>
                                                                        <Badge
                                                                            className={`shrink-0 text-[9px] font-semibold ${slot.badgeClass}`}
                                                                        >
                                                                            {
                                                                                slot.roleBadge
                                                                            }
                                                                        </Badge>
                                                                    </div>
                                                                ),
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <p className="text-[11px] text-muted-foreground">
                                                            Belum ada petugas
                                                            yang dijadwalkan
                                                            untuk hari kerja
                                                            berikutnya.
                                                        </p>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="flex flex-1 flex-col justify-center gap-2.5">
                                            {dutyCards.map((slot) => (
                                                <div
                                                    key={slot.key}
                                                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition hover:shadow-2xs ${slot.borderClass}`}
                                                >
                                                    <div className="flex min-w-0 items-center gap-3">
                                                        <div
                                                            className={`flex size-10 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold shadow-2xs ${slot.avatarClass}`}
                                                        >
                                                            {getInitials(
                                                                slot.officer
                                                                    ?.full_name,
                                                            )}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="truncate text-sm font-bold text-mayura-navy dark:text-white">
                                                                {slot.officer
                                                                    ?.full_name ??
                                                                    'Belum dijadwalkan'}
                                                            </div>
                                                            <div className="truncate text-[11px] text-muted-foreground">
                                                                {slot.officer
                                                                    ?.unit_name ??
                                                                    slot.fallbackUnit}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <Badge
                                                        className={`shrink-0 text-[10px] font-semibold ${slot.badgeClass}`}
                                                    >
                                                        {slot.roleBadge}
                                                    </Badge>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {/* Monthly Schedule Coverage Footer */}
                                    {dutyScheduleSummary && (
                                        <div
                                            className="space-y-1.5 rounded-xl border bg-muted/25 px-3 py-2.5"
                                            data-test="dashboard-duty-coverage"
                                        >
                                            <div className="flex items-center justify-between text-[11px]">
                                                <span className="font-semibold text-foreground">
                                                    Cakupan{' '}
                                                    {
                                                        dutyScheduleSummary.month_label
                                                    }
                                                </span>
                                                <span className="font-mono text-muted-foreground">
                                                    <strong className="text-mayura-teal">
                                                        {
                                                            dutyScheduleSummary.scheduled_workdays
                                                        }
                                                    </strong>
                                                    /
                                                    {
                                                        dutyScheduleSummary.workdays_in_month
                                                    }{' '}
                                                    hari kerja
                                                    {dutyScheduleSummary.holidays_in_month >
                                                        0 && (
                                                        <span>
                                                            {' '}
                                                            ·{' '}
                                                            {
                                                                dutyScheduleSummary.holidays_in_month
                                                            }{' '}
                                                            libur
                                                        </span>
                                                    )}
                                                </span>
                                            </div>
                                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                                <div
                                                    className="h-full rounded-full bg-gradient-to-r from-mayura-navy via-mayura-teal to-emerald-500 transition-all"
                                                    style={{
                                                        width: `${scheduleCoveragePct}%`,
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        )}
                    </section>
                )}

                {/* Row 4: Monitoring Kinerja SLA Layanan PST */}
                {slaPerformance.length > 0 && (
                    <SlaPerformanceTable rows={slaPerformance} />
                )}

                {/* Row 5: Sumber Daya, Akses Cepat Modul + Hari Libur Mendatang & Profil Sesi */}
                <section className="grid gap-6 lg:grid-cols-12">
                    <div className="flex flex-col gap-6 lg:col-span-8">
                        {/* Resource Strip */}
                        {resourceTiles.length > 0 && (
                            <div
                                className={`grid grid-cols-2 gap-3 ${
                                    resourceTiles.length <= 3
                                        ? 'sm:grid-cols-3'
                                        : 'sm:grid-cols-4'
                                }`}
                            >
                                {resourceTiles.map((tile) => {
                                    const Icon = tile.icon;
                                    const inner = (
                                        <div className="flex items-center gap-3 rounded-xl border bg-card p-3.5 shadow-2xs transition hover:-translate-y-0.5 hover:border-mayura-teal/45 hover:shadow-xs">
                                            <div
                                                className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tile.iconClass}`}
                                            >
                                                <Icon className="size-5" />
                                            </div>
                                            <div className="min-w-0">
                                                <div className="font-mono text-xl leading-tight font-extrabold text-foreground">
                                                    {tile.value}
                                                </div>
                                                <div className="truncate text-xs font-semibold text-foreground/90">
                                                    {tile.label}
                                                </div>
                                                <div className="truncate text-[10px] text-muted-foreground">
                                                    {tile.sub}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                    return tile.href ? (
                                        <Link key={tile.label} href={tile.href}>
                                            {inner}
                                        </Link>
                                    ) : (
                                        <div key={tile.label}>{inner}</div>
                                    );
                                })}
                            </div>
                        )}

                        {/* Grouped Quick Navigation matching Sidebar */}
                        <Card className="border-border/80 shadow-xs">
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base font-bold text-mayura-navy dark:text-white">
                                    Akses Cepat Modul
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    Dikelompokkan antara Operasional Layanan,
                                    Events / Kegiatan, dan Master Data.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {/* Operasional Layanan */}
                                {(hasPermission('visits.view') ||
                                    hasPermission('service_requests.view') ||
                                    hasPermission('visitors.view') ||
                                    hasPermission('reports.export')) && (
                                    <div>
                                        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-mayura-teal uppercase">
                                            <span className="size-2 rounded-full bg-mayura-teal" />
                                            Operasional Layanan
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {hasPermission('visits.view') && (
                                                <Button
                                                    size="sm"
                                                    className="bg-mayura-teal text-white hover:bg-teal-600"
                                                    asChild
                                                >
                                                    <Link href={visitsIndex()}>
                                                        <BookOpenCheck className="mr-1.5 size-4" />
                                                        Kunjungan Langsung
                                                    </Link>
                                                </Button>
                                            )}
                                            {hasPermission(
                                                'service_requests.view',
                                            ) && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    asChild
                                                >
                                                    <Link
                                                        href={requestsIndex()}
                                                    >
                                                        <Ticket className="mr-1.5 size-4 text-mayura-teal" />
                                                        Tiket Layanan
                                                    </Link>
                                                </Button>
                                            )}
                                            {(hasPermission('visits.view') ||
                                                hasPermission(
                                                    'service_requests.view',
                                                )) && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    asChild
                                                >
                                                    <Link
                                                        href={skdRespondentsIndex()}
                                                    >
                                                        <ClipboardCheck className="mr-1.5 size-4 text-indigo-600 dark:text-indigo-400" />
                                                        Responden SKD
                                                    </Link>
                                                </Button>
                                            )}
                                            {hasPermission('visitors.view') && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    asChild
                                                >
                                                    <Link
                                                        href={visitorsIndex()}
                                                    >
                                                        <Contact className="mr-1.5 size-4 text-mayura-teal" />
                                                        Data Pengunjung
                                                    </Link>
                                                </Button>
                                            )}
                                            {hasPermission('visits.view') && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    asChild
                                                >
                                                    <Link
                                                        href={dutySchedulesIndex()}
                                                    >
                                                        <CalendarClock className="mr-1.5 size-4 text-mayura-teal" />
                                                        Jadwal Petugas Jaga
                                                    </Link>
                                                </Button>
                                            )}
                                            {hasPermission(
                                                'reports.export',
                                            ) && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    asChild
                                                >
                                                    <Link href={reportsIndex()}>
                                                        <FileSpreadsheet className="mr-1.5 size-4 text-mayura-teal" />
                                                        Laporan &amp; Ekspor
                                                    </Link>
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* Events / Kegiatan */}
                                {(hasPermission('events.view') ||
                                    hasPermission('invitations.verify')) && (
                                    <div className="border-t pt-3">
                                        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-mayura-gold uppercase">
                                            <span className="size-2 rounded-full bg-mayura-gold" />
                                            Events / Kegiatan
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {hasPermission('events.view') && (
                                                <Button
                                                    size="sm"
                                                    className="bg-mayura-gold text-slate-950 hover:bg-amber-500"
                                                    asChild
                                                >
                                                    <Link href={eventsIndex()}>
                                                        <CalendarDays className="mr-1.5 size-4" />
                                                        Agenda &amp; Undangan
                                                    </Link>
                                                </Button>
                                            )}
                                            {hasPermission(
                                                'invitations.verify',
                                            ) && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="border-amber-300/70 hover:bg-amber-50 dark:border-amber-800 dark:hover:bg-amber-950/30"
                                                    asChild
                                                >
                                                    <Link
                                                        href={invitationsVerify()}
                                                    >
                                                        <QrCode className="mr-1.5 size-4 text-mayura-gold" />
                                                        Verifikasi Undangan
                                                    </Link>
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* Master & Sistem */}
                                {(hasPermission('service_types.view') ||
                                    isAdmin) && (
                                    <div className="border-t pt-3">
                                        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                                            <span className="size-2 rounded-full bg-slate-400" />
                                            Master Data &amp; Sistem
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {isMultiSatker &&
                                                hasRole('super_admin') &&
                                                hasPermission(
                                                    'satkers.view',
                                                ) && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        asChild
                                                    >
                                                        <Link
                                                            href={satkersIndex()}
                                                        >
                                                            <Building2 className="mr-1.5 size-4" />
                                                            Satker
                                                        </Link>
                                                    </Button>
                                                )}
                                            {hasPermission(
                                                'service_types.view',
                                            ) && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    asChild
                                                >
                                                    <Link
                                                        href={serviceTypesIndex()}
                                                    >
                                                        <ClipboardList className="mr-1.5 size-4" />
                                                        Jenis Layanan &amp; SLA
                                                    </Link>
                                                </Button>
                                            )}
                                            {isAdmin && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    asChild
                                                >
                                                    <Link
                                                        href={holidaysIndex()}
                                                    >
                                                        <CalendarOff className="mr-1.5 size-4 text-rose-600 dark:text-rose-400" />
                                                        Hari Libur
                                                    </Link>
                                                </Button>
                                            )}
                                            {isAdmin &&
                                                hasPermission('users.view') && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        asChild
                                                    >
                                                        <Link
                                                            href={usersIndex()}
                                                        >
                                                            <Users className="mr-1.5 size-4" />
                                                            Pegawai &amp; Akses
                                                        </Link>
                                                    </Button>
                                                )}
                                            {isAdmin &&
                                                hasPermission(
                                                    'wa_logs.view',
                                                ) && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        asChild
                                                    >
                                                        <Link
                                                            href={notificationsIndex()}
                                                        >
                                                            <MessageSquareText className="mr-1.5 size-4" />
                                                            Log WA
                                                        </Link>
                                                    </Button>
                                                )}
                                            {isAdmin &&
                                                hasPermission(
                                                    'audit_logs.view',
                                                ) && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        asChild
                                                    >
                                                        <Link
                                                            href={auditLogsIndex()}
                                                        >
                                                            <History className="mr-1.5 size-4" />
                                                            Audit Log
                                                        </Link>
                                                    </Button>
                                                )}
                                            {isAdmin && (
                                                <>
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        asChild
                                                    >
                                                        <Link
                                                            href={messageTemplatesIndex()}
                                                        >
                                                            <MailPlus className="mr-1.5 size-4 text-mayura-teal" />
                                                            Template WA &amp;
                                                            Email
                                                        </Link>
                                                    </Button>
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        asChild
                                                    >
                                                        <Link
                                                            href={masterSettingsEdit()}
                                                        >
                                                            <Settings className="mr-1.5 size-4" />
                                                            Settings
                                                        </Link>
                                                    </Button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Right Column: Upcoming Holidays + Session & Access Info */}
                    <div className="flex flex-col gap-6 lg:col-span-4">
                        {/* Hari Libur Mendatang */}
                        {dutyScheduleSummary && (
                            <Card
                                className="overflow-hidden border-rose-200/60 shadow-xs dark:border-rose-900/40"
                                data-test="dashboard-upcoming-holidays"
                            >
                                <CardHeader className="flex flex-row items-center justify-between gap-2 border-b bg-gradient-to-r from-rose-50/60 to-transparent pb-3 dark:from-rose-950/20">
                                    <div>
                                        <CardTitle className="flex items-center gap-2 text-sm font-bold text-mayura-navy dark:text-white">
                                            <span className="flex size-7 items-center justify-center rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400">
                                                <CalendarOff className="size-3.5" />
                                            </span>
                                            <span>Hari Libur Mendatang</span>
                                        </CardTitle>
                                        <CardDescription className="mt-0.5 text-[11px]">
                                            Tanpa jadwal jaga &amp; layanan
                                            langsung
                                        </CardDescription>
                                    </div>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="h-7 px-2 text-[11px]"
                                        asChild
                                    >
                                        <Link
                                            href={
                                                isAdmin
                                                    ? holidaysIndex()
                                                    : dutySchedulesIndex()
                                            }
                                        >
                                            Kelola
                                            <ArrowUpRight className="ml-0.5 size-3" />
                                        </Link>
                                    </Button>
                                </CardHeader>
                                <CardContent className="space-y-2 pt-3">
                                    {upcomingHolidays.length === 0 ? (
                                        <p className="rounded-lg border border-dashed bg-muted/20 px-3 py-4 text-center text-xs text-muted-foreground">
                                            Tidak ada hari libur terdaftar dalam
                                            waktu dekat.
                                        </p>
                                    ) : (
                                        upcomingHolidays.map((holiday) => (
                                            <div
                                                key={holiday.id}
                                                className="flex items-center gap-2.5 rounded-xl border bg-card p-2.5"
                                            >
                                                <div className="flex w-11 shrink-0 flex-col items-center justify-center rounded-lg border border-rose-200 bg-rose-50 py-1 text-center dark:border-rose-900/60 dark:bg-rose-950/40">
                                                    <span className="font-mono text-sm leading-none font-extrabold text-rose-700 dark:text-rose-300">
                                                        {holiday.day}
                                                    </span>
                                                    <span className="mt-0.5 text-[9px] font-bold tracking-wider text-rose-600/80 uppercase dark:text-rose-400">
                                                        {holiday.month_short}
                                                    </span>
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="truncate text-xs font-semibold text-foreground">
                                                        {holiday.name}
                                                    </div>
                                                    <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                                                        <span>
                                                            {holiday.is_national
                                                                ? 'Nasional'
                                                                : 'Libur Kantor'}
                                                        </span>
                                                        <span>·</span>
                                                        <span className="font-medium text-rose-600 dark:text-rose-400">
                                                            {holiday.is_today
                                                                ? 'Hari ini'
                                                                : `${holiday.days_until} hari lagi`}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </CardContent>
                            </Card>
                        )}

                        {/* Session & Access Info */}
                        <Card className="flex flex-1 flex-col justify-between border-border/80 shadow-xs">
                            <CardHeader className="pb-3">
                                <CardTitle className="flex items-center gap-2 text-base font-bold text-mayura-navy dark:text-white">
                                    <span className="flex size-8 items-center justify-center rounded-lg bg-mayura-navy/10 text-mayura-navy dark:bg-teal-950/60 dark:text-teal-300">
                                        <ShieldCheck className="size-4" />
                                    </span>
                                    <span>
                                        {isMultiSatker
                                            ? 'Isolasi Multi-Satker & RBAC'
                                            : 'Profil & Cakupan Sesi'}
                                    </span>
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    Informasi akun dan ruang lingkup data aktif
                                    Anda.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4 text-xs text-muted-foreground">
                                <div className="flex items-center gap-3 rounded-xl border bg-gradient-to-br from-muted/40 to-muted/15 p-3.5">
                                    <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-mayura-navy to-mayura-teal font-mono text-sm font-bold text-white shadow-xs">
                                        {getInitials(auth.user?.full_name)}
                                    </div>
                                    <div className="min-w-0 space-y-0.5">
                                        <div className="truncate text-sm font-bold text-foreground">
                                            {auth.user?.full_name}
                                        </div>
                                        <div className="truncate font-mono text-[11px]">
                                            NIP: {auth.user?.nip ?? '—'}
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-2 rounded-xl border border-dashed bg-muted/15 p-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <span>Satuan Kerja</span>
                                        <span className="truncate text-right font-semibold text-foreground">
                                            {activeSatker
                                                ? `${activeSatker.code} · ${activeSatker.name}`
                                                : 'Semua Satker'}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2">
                                        <span>Peran Aktif</span>
                                        <span className="font-mono font-semibold text-mayura-teal uppercase">
                                            {roles.join(', ') || 'user'}
                                        </span>
                                    </div>
                                    {officeStatus && (
                                        <div className="flex items-center justify-between gap-2">
                                            <span>Jam Layanan</span>
                                            <span className="font-mono font-semibold text-foreground">
                                                {
                                                    officeStatus.service_hours_label
                                                }
                                            </span>
                                        </div>
                                    )}
                                </div>

                                <p className="leading-relaxed">
                                    {isMultiSatker
                                        ? hasRole('super_admin')
                                            ? 'Sebagai Super Admin, gunakan Satker Switcher di pojok kanan atas untuk menyaring atau mengelola data satker tertentu.'
                                            : 'Seluruh data pengunjung, kunjungan langsung, dan kegiatan otomatis terisolasi ke Satker Anda.'
                                        : `Operasional sistem berjalan terpusat pada ${activeSatker ? `${activeSatker.name} (${activeSatker.code})` : 'satu satuan kerja aktif'}.`}
                                </p>
                            </CardContent>
                        </Card>
                    </div>
                </section>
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
