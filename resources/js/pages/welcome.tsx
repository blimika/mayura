import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    BookOpen,
    BookOpenCheck,
    Briefcase,
    CalendarClock,
    CalendarDays,
    CalendarOff,
    CheckCircle2,
    Clock,
    FileCheck2,
    Globe,
    Headphones,
    Mail,
    MapPin,
    MessageSquareHeart,
    MonitorPlay,
    Phone,
    Presentation,
    Search,
    ShieldCheck,
    Sparkles,
    Star,
    Ticket,
    UserCheck,
    Users,
} from 'lucide-react';
import { MayuraLogo } from '@/components/MayuraLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { dashboard, login } from '@/routes';
import { index as guideIndex } from '@/routes/guide';
import { index as presentationIndex } from '@/routes/presentation';
import { show as publicAboutShow } from '@/routes/public/about';
import { create as createPublicFeedback } from '@/routes/public/feedback';
import { create as createGuestbook } from '@/routes/public/guestbook';
import { show as queueDisplayShow } from '@/routes/public/queue-display';
import { create as createPublicRequest } from '@/routes/public/requests';
import { index as publicTrackingIndex } from '@/routes/public/tracking';
import type {
    OfficeStatus,
    PublicDutyRoster,
    PublicSatkerInfo,
} from '@/types';

type PublicServiceSummary = {
    id: number;
    name: string;
    sla_days: number;
    requires_document: boolean;
};

type PublicSummary = {
    waitingPstCount: number;
    waitingKantorCount: number;
    servingPstNumbers: {
        queue_number: string;
        service_name: string;
    }[];
    todayVisitsCount: number;
    monthVisitsCount: number;
    completedRequestsCount: number;
    feedbackCount: number;
    avgFeedbackRating: number;
    avgStaffRating: number;
    avgFacilityRating: number;
};

type UpcomingHoliday = {
    id: number;
    holiday_date: string;
    date_label: string;
    name: string;
    is_national: boolean;
};

type Props = {
    defaultSatkerSlug?: string | null;
    defaultSatkerName?: string | null;
    defaultSatkerCode?: string | null;
    satker?: PublicSatkerInfo | null;
    pstServices?: PublicServiceSummary[];
    officeServices?: PublicServiceSummary[];
    publicSummary?: PublicSummary;
    officeStatus?: OfficeStatus | null;
    dutyRoster?: PublicDutyRoster | null;
    upcomingHolidays?: UpcomingHoliday[];
};

export default function Welcome({
    defaultSatkerSlug,
    defaultSatkerName,
    satker,
    pstServices = [],
    officeServices = [],
    publicSummary,
    officeStatus,
    dutyRoster,
    upcomingHolidays = [],
}: Props) {
    const { auth, name, mayura, satkerContext } = usePage().props;
    const isMultiSatker = satkerContext?.multiSatker ?? false;
    const appName = mayura?.name || name || 'MAYURA';
    const appAcronym =
        mayura?.acronym ||
        'Manajemen Akses Yang Unggul, Ramah, dan Akuntabel';
    const appSlogan =
        mayura?.slogan || 'Satu Pintu untuk Semua Layanan dan Kunjungan';
    const satkerSlug = satker?.slug ?? defaultSatkerSlug ?? null;
    const satkerName = satker?.name ?? defaultSatkerName ?? 'BPS Kota Mataram';

    const summary: PublicSummary = publicSummary ?? {
        waitingPstCount: 0,
        waitingKantorCount: 0,
        servingPstNumbers: [],
        todayVisitsCount: 0,
        monthVisitsCount: 0,
        completedRequestsCount: 0,
        feedbackCount: 0,
        avgFeedbackRating: 0,
        avgStaffRating: 0,
        avgFacilityRating: 0,
    };

    const isOfficeOpen = officeStatus ? officeStatus.is_open : true;
    const staffRatingPercent = Math.min(
        100,
        Math.max(0, (summary.avgStaffRating / 5) * 100),
    );
    const facilityRatingPercent = Math.min(
        100,
        Math.max(0, (summary.avgFacilityRating / 5) * 100),
    );
    const hasDutyRoster = Boolean(
        dutyRoster &&
            (dutyRoster.receptionist || dutyRoster.pst_officers.length > 0),
    );

    const quickPortals = satkerSlug
        ? [
              {
                  key: 'guestbook',
                  tag: isOfficeOpen
                ? 'Hari Kerja'
                : officeStatus?.is_outside_service_hours
                  ? 'Di Luar Jam Layanan'
                  : 'Kantor Tutup',
                  tagClass: isOfficeOpen
                      ? 'bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
                  title: 'Buku Tamu Digital',
                  description:
                      'Check-in kunjungan langsung PST atau Urusan Kantor pada hari kerja (Senin–Jumat, di luar hari besar) dan ambil nomor antrean.',
                  cta: 'Isi Buku Tamu',
                  href: createGuestbook(satkerSlug),
                  icon: BookOpenCheck,
                  topBarClass: 'from-mayura-teal to-emerald-500',
                  borderHoverClass:
                      'hover:border-mayura-teal/60 hover:shadow-teal-900/10',
                  iconBgClass:
                      'bg-gradient-to-br from-mayura-teal to-teal-700 text-white shadow-teal-600/25',
              },
              {
                  key: 'request',
                  tag: 'Buka 24 Jam',
                  tagClass:
                      'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300',
                  title: 'Permintaan Layanan Online',
                  description:
                      'Ajukan permintaan data statistik, publikasi, konsultasi, atau rekomendasi kegiatan kapan saja tanpa harus datang ke kantor.',
                  cta: 'Ajukan Layanan',
                  href: createPublicRequest(satkerSlug),
                  icon: Ticket,
                  topBarClass: 'from-mayura-navy to-sky-600',
                  borderHoverClass:
                      'hover:border-mayura-navy/50 hover:shadow-slate-900/10 dark:hover:border-sky-500/50',
                  iconBgClass:
                      'bg-gradient-to-br from-mayura-navy to-sky-800 text-white shadow-slate-900/20',
              },
              {
                  key: 'tracking',
                  tag: 'Real-Time',
                  tagClass:
                      'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
                  title: 'Lacak Tiket & Unduh Hasil',
                  description:
                      'Pantau progres penyelesaian tiket, kirim perbaikan dokumen, dan unduh hasil menggunakan nomor tiket serta 4 digit akhir WhatsApp.',
                  cta: 'Lacak Status Tiket',
                  href: publicTrackingIndex(satkerSlug),
                  icon: Search,
                  topBarClass: 'from-mayura-gold to-amber-500',
                  borderHoverClass:
                      'hover:border-mayura-gold/60 hover:shadow-amber-900/10',
                  iconBgClass:
                      'bg-gradient-to-br from-mayura-gold to-amber-600 text-white shadow-amber-600/25',
              },
              {
                  key: 'feedback',
                  tag: 'Survei SKM',
                  tagClass:
                      'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
                  title: 'Survei Kepuasan Masyarakat',
                  description:
                      'Berikan penilaian Anda terhadap keramahan petugas serta kenyamanan sarana dan prasarana pelayanan publik kami.',
                  cta: 'Isi Survei SKM',
                  href: createPublicFeedback(satkerSlug),
                  icon: MessageSquareHeart,
                  topBarClass: 'from-rose-500 to-pink-600',
                  borderHoverClass:
                      'hover:border-rose-400/60 hover:shadow-rose-900/10',
                  iconBgClass:
                      'bg-gradient-to-br from-rose-500 to-rose-700 text-white shadow-rose-600/25',
              },
          ]
        : [];

    const serviceSteps = [
        {
            number: '01',
            title: 'Registrasi Buku Tamu atau Ajukan Online',
            description:
                'Gunakan nomor WhatsApp aktif (mendukung nomor Indonesia 08.../+62 maupun nomor luar negeri +60, +65, +81, dll.) untuk check-in di lobi atau pengajuan daring.',
            accent: 'bg-mayura-navy text-white ring-mayura-navy/15',
            badgeText: 'Pendaftaran Cepat',
        },
        {
            number: '02',
            title: 'Pantau Antrean Lobi atau Progres Tiket',
            description:
                'Kunjungan langsung dipanggil sesuai antrean di Display TV. Permohonan layanan online dapat dipantau kapan saja menggunakan nomor tiket dan 4 digit akhir WA.',
            accent: 'bg-mayura-teal text-white ring-mayura-teal/20',
            badgeText: 'Transparan & Terukur',
        },
        {
            number: '03',
            title: 'Terima Layanan & Isi Survei Kepuasan',
            description:
                'Unduh hasil layanan digital (jika tersedia) dan bantu kami meningkatkan mutu pelayanan melalui penilaian petugas serta sarana dan prasarana pada Survei SKM.',
            accent: 'bg-mayura-gold text-white ring-mayura-gold/20',
            badgeText: 'Evaluasi Berkelanjutan',
        },
    ];

    return (
        <>
            <Head
                title={
                    isMultiSatker
                        ? `${appName} — Portal Layanan & E-Buku Tamu`
                        : `${appName} — Portal Layanan Publik ${satkerName}`
                }
            />
            <div className="flex min-h-screen flex-col bg-background text-foreground">
                {/* Heritage Top Accent Bar */}
                <div className="h-1.5 w-full bg-gradient-to-r from-mayura-navy via-mayura-teal to-mayura-gold" />

                {/* Public Navigation Header */}
                <header className="sticky top-0 z-30 border-b border-white/10 bg-mayura-navy/95 text-white shadow-md backdrop-blur-md">
                    <div className="flex w-full flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
                        <div className="flex items-center gap-3">
                            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 p-1.5 shadow-xs">
                                <MayuraLogo
                                    variant="inverted"
                                    size="md"
                                    showWordmark={false}
                                    alt={`Logo ${appName}`}
                                />
                            </div>
                            <div>
                                <div className="font-sans text-sm font-bold tracking-tight text-white sm:text-base">
                                    {appName} — {appAcronym}
                                </div>
                                <p className="font-sans text-xs font-medium text-teal-200">
                                    {appSlogan}
                                </p>
                            </div>
                        </div>

                        <nav className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                            {satkerSlug && (
                                <>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="text-slate-100 hover:bg-white/10 hover:text-white"
                                        asChild
                                    >
                                        <Link
                                            href={createGuestbook(satkerSlug)}
                                        >
                                            Buku Tamu
                                        </Link>
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="text-slate-100 hover:bg-white/10 hover:text-white"
                                        asChild
                                    >
                                        <Link
                                            href={queueDisplayShow(satkerSlug)}
                                        >
                                            <MonitorPlay className="mr-1.5 size-3.5 text-mayura-gold" />
                                            Display Antrean
                                        </Link>
                                    </Button>
                                </>
                            )}
                            <Button
                                variant="ghost"
                                size="sm"
                                className="text-slate-100 hover:bg-white/10 hover:text-white"
                                asChild
                            >
                                <Link href={guideIndex()}>
                                    <BookOpen className="mr-1.5 size-3.5 text-teal-300" />
                                    {auth.user
                                        ? 'Panduan'
                                        : 'Panduan Pengunjung'}
                                </Link>
                            </Button>
                            {auth.user && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="text-slate-100 hover:bg-white/10 hover:text-white"
                                    asChild
                                >
                                    <Link href={presentationIndex()}>
                                        <Presentation className="mr-1.5 size-3.5 text-amber-300" />
                                        Presentasi
                                    </Link>
                                </Button>
                            )}
                            {auth.user ? (
                                <Button
                                    size="sm"
                                    className="bg-mayura-teal text-white shadow-xs hover:bg-teal-600"
                                    asChild
                                >
                                    <Link href={dashboard()}>
                                        Buka Dashboard
                                    </Link>
                                </Button>
                            ) : (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                                    asChild
                                >
                                    <Link href={login()}>Masuk Pegawai</Link>
                                </Button>
                            )}
                        </nav>
                    </div>
                </header>

                <main className="w-full flex-1 space-y-12 px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
                    {/* Hero & Live Service Overview */}
                    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-mayura-navy via-[#12365f] to-teal-800 p-5 text-white shadow-xl sm:p-8 lg:p-10">
                        {/* Ambient decorative orbs & subtle grid */}
                        <div className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-teal-400/20 blur-3xl" />
                        <div className="pointer-events-none absolute -bottom-28 left-1/4 size-72 rounded-full bg-amber-400/15 blur-3xl" />
                        <div
                            className="pointer-events-none absolute inset-0 opacity-[0.07]"
                            style={{
                                backgroundImage:
                                    'radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)',
                                backgroundSize: '24px 24px',
                            }}
                        />

                        <div className="relative grid gap-8 lg:grid-cols-12 lg:items-center">
                            {/* Left Hero Content */}
                            <div className="space-y-5 lg:col-span-7">
                                <div className="flex flex-wrap items-center gap-2">
                                    <Badge className="border-teal-300/35 bg-teal-400/20 text-teal-100 hover:bg-teal-400/25">
                                        <Sparkles className="mr-1.5 size-3.5 text-amber-300" />
                                        Pelayanan Statistik Terpadu (PST) &amp;
                                        Tamu Resmi
                                    </Badge>
                                    {officeStatus && (
                                        <Badge
                                            variant="outline"
                                            className={
                                                officeStatus.is_open
                                                    ? 'border-emerald-300/50 bg-emerald-500/20 text-emerald-100'
                                                    : 'border-amber-300/60 bg-amber-500/25 text-amber-100'
                                            }
                                            data-test="welcome-office-status"
                                        >
                                            {officeStatus.is_open ? (
                                                <>
                                                    <span className="mr-1.5 inline-flex size-2 rounded-full bg-emerald-400 animate-pulse" />
                                                    Kunjungan Langsung Buka ·{' '}
                                                    {officeStatus.service_hours_label ??
                                                        'Hari Kerja'}
                                                </>
                                            ) : officeStatus.is_outside_service_hours ? (
                                                <>
                                                    <CalendarOff className="mr-1.5 size-3.5 text-amber-200" />
                                                    {officeStatus.reason}
                                                </>
                                            ) : (
                                                <>
                                                    <CalendarOff className="mr-1.5 size-3.5 text-amber-200" />
                                                    Kantor Tutup (
                                                    {officeStatus.reason})
                                                </>
                                            )}
                                        </Badge>
                                    )}
                                </div>

                                <div className="space-y-2.5">
                                    <h1 className="font-sans text-3xl leading-tight font-extrabold tracking-tight text-white sm:text-4xl lg:text-[42px]">
                                        Portal Layanan Publik{' '}
                                        <span className="bg-gradient-to-r from-teal-200 via-white to-amber-200 bg-clip-text text-transparent">
                                            {satkerName}
                                        </span>
                                    </h1>
                                    <p className="max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
                                        Layanan satu pintu yang ramah, cepat,
                                        dan transparan: daftar kunjungan
                                        langsung di lobi, ajukan permintaan data
                                        atau konsultasi statistik secara online
                                        24 jam, pantau progres tiket secara
                                        real-time, dan nilai kualitas layanan
                                        kami.
                                    </p>
                                </div>

                                {/* Notice banner if today is weekend, holiday, or outside service hours */}
                                {officeStatus && !officeStatus.is_open && (
                                    <div className="rounded-2xl border border-amber-300/35 bg-amber-400/15 px-4 py-3 text-xs leading-relaxed text-amber-50 backdrop-blur-xs">
                                        <span className="font-semibold text-amber-200">
                                            {officeStatus.is_outside_service_hours
                                                ? `Info Jam Layanan (${officeStatus.today_label}):`
                                                : `Info Hari Libur (${officeStatus.today_label}):`}
                                        </span>{' '}
                                        Kunjungan langsung dibuka kembali pada{' '}
                                        <strong className="text-white">
                                            {officeStatus.reopen_label ??
                                                officeStatus.next_working_day_label}
                                        </strong>
                                        . Pengajuan layanan online tetap dibuka
                                        24 jam dan akan{' '}
                                        {officeStatus.is_before_open
                                            ? `mulai diproses hari ini pukul ${officeStatus.service_start_time ?? '08:00'} WITA.`
                                            : 'diproses pada hari kerja berikutnya.'}
                                    </div>
                                )}

                                {/* Primary Action Buttons */}
                                {satkerSlug && (
                                    <div className="flex flex-wrap gap-3 pt-1">
                                        <Button
                                            size="lg"
                                            className="min-h-12 bg-mayura-teal px-5 text-sm font-semibold text-white shadow-lg shadow-teal-950/30 hover:bg-teal-500"
                                            asChild
                                            data-test="hero-guestbook-btn"
                                        >
                                            <Link
                                                href={createGuestbook(
                                                    satkerSlug,
                                                )}
                                            >
                                                <BookOpenCheck className="mr-2 size-4" />
                                                Isi Buku Tamu Digital
                                                <ArrowRight className="ml-1.5 size-4" />
                                            </Link>
                                        </Button>
                                        <Button
                                            size="lg"
                                            className="min-h-12 bg-white px-5 text-sm font-semibold text-mayura-navy shadow-md hover:bg-slate-100"
                                            asChild
                                            data-test="hero-request-btn"
                                        >
                                            <Link
                                                href={createPublicRequest(
                                                    satkerSlug,
                                                )}
                                            >
                                                <Ticket className="mr-2 size-4 text-mayura-teal" />
                                                Ajukan Layanan Online
                                            </Link>
                                        </Button>
                                        <Button
                                            size="lg"
                                            variant="outline"
                                            className="min-h-12 border-white/30 bg-white/10 px-5 text-sm font-medium text-white backdrop-blur-xs hover:bg-white/20 hover:text-white"
                                            asChild
                                            data-test="hero-tracking-btn"
                                        >
                                            <Link
                                                href={publicTrackingIndex(
                                                    satkerSlug,
                                                )}
                                            >
                                                <Search className="mr-2 size-4 text-amber-300" />
                                                Lacak Status Tiket
                                            </Link>
                                        </Button>
                                    </div>
                                )}

                                {/* Key Feature Highlights Strip */}
                                <div className="grid gap-2.5 border-t border-white/15 pt-4 text-xs text-slate-200 sm:grid-cols-3">
                                    <div className="flex items-center gap-2">
                                        <Globe className="size-4 shrink-0 text-teal-300" />
                                        <span>
                                            Mendukung WA Indonesia &amp;
                                            Internasional
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <CalendarClock className="size-4 shrink-0 text-amber-300" />
                                        <span>
                                            Kunjungan Langsung: Hari Kerja
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <ShieldCheck className="size-4 shrink-0 text-emerald-300" />
                                        <span>
                                            Target SLA Dihitung Hari Kerja
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Right Floating Live Status Card */}
                            <Card
                                className="flex flex-col justify-between border-white/15 bg-card/98 text-card-foreground shadow-2xl lg:col-span-5"
                                data-test="public-live-summary"
                            >
                                <CardHeader className="space-y-1.5 border-b pb-3.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <Badge
                                            variant="outline"
                                            className="border-mayura-teal/40 bg-teal-50 text-mayura-teal dark:bg-teal-950/50 dark:text-teal-300"
                                        >
                                            <span className="mr-1.5 inline-flex size-1.5 rounded-full bg-mayura-teal animate-pulse" />
                                            Pantauan Layanan Langsung
                                        </Badge>
                                        {satkerSlug && (
                                            <Link
                                                href={queueDisplayShow(
                                                    satkerSlug,
                                                )}
                                                className="inline-flex items-center gap-1 text-xs font-semibold text-mayura-teal hover:underline"
                                            >
                                                <span>Layar TV</span>
                                                <ArrowRight className="size-3" />
                                            </Link>
                                        )}
                                    </div>
                                    <CardTitle className="text-base font-bold text-mayura-navy dark:text-white">
                                        Status Antrean &amp; Kepuasan Publik
                                    </CardTitle>
                                </CardHeader>

                                <CardContent className="space-y-4 pt-4">
                                    {/* Active Serving & Waiting Queue */}
                                    <div className="rounded-xl border bg-muted/40 p-3.5">
                                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                            <span className="font-medium text-muted-foreground">
                                                Antrean PST Sedang Dilayani
                                            </span>
                                            <div className="flex items-center gap-1.5 font-mono text-[11px]">
                                                <Badge
                                                    variant="secondary"
                                                    className="px-2 py-0 text-[11px]"
                                                >
                                                    PST:{' '}
                                                    {summary.waitingPstCount}
                                                </Badge>
                                                <Badge
                                                    variant="secondary"
                                                    className="px-2 py-0 text-[11px]"
                                                >
                                                    Kantor:{' '}
                                                    {summary.waitingKantorCount}
                                                </Badge>
                                            </div>
                                        </div>
                                        {summary.servingPstNumbers.length >
                                        0 ? (
                                            <div className="mt-2.5 flex flex-wrap gap-2">
                                                {summary.servingPstNumbers.map(
                                                    (item) => (
                                                        <Badge
                                                            key={
                                                                item.queue_number
                                                            }
                                                            className="bg-mayura-navy px-2.5 py-1 font-mono text-xs font-bold text-white shadow-xs"
                                                        >
                                                            {item.queue_number}
                                                            <span className="ml-1.5 font-sans text-[11px] font-normal text-teal-200">
                                                                ·{' '}
                                                                {
                                                                    item.service_name
                                                                }
                                                            </span>
                                                        </Badge>
                                                    ),
                                                )}
                                            </div>
                                        ) : (
                                            <p className="mt-2 text-xs text-muted-foreground">
                                                {isOfficeOpen
                                                    ? 'Belum ada nomor antrean PST yang sedang dipanggil saat ini.'
                                                    : 'Layanan antrean lobi sedang libur hari ini.'}
                                            </p>
                                        )}
                                    </div>

                                    {/* Non-PII Visitor Counters */}
                                    <div className="grid grid-cols-3 gap-2.5 text-center">
                                        <div className="rounded-xl border bg-slate-50/80 p-3 dark:bg-slate-900/50">
                                            <div className="font-mono text-xl font-extrabold text-mayura-navy dark:text-white">
                                                {summary.todayVisitsCount}
                                            </div>
                                            <div className="mt-0.5 text-[11px] font-medium text-muted-foreground">
                                                Tamu Hari Ini
                                            </div>
                                        </div>
                                        <div className="rounded-xl border bg-teal-50/70 p-3 dark:bg-teal-950/35">
                                            <div className="font-mono text-xl font-extrabold text-mayura-teal dark:text-teal-300">
                                                {summary.monthVisitsCount}
                                            </div>
                                            <div className="mt-0.5 text-[11px] font-medium text-muted-foreground">
                                                Bulan Ini
                                            </div>
                                        </div>
                                        <div className="rounded-xl border bg-emerald-50/70 p-3 dark:bg-emerald-950/35">
                                            <div className="font-mono text-xl font-extrabold text-emerald-700 dark:text-emerald-300">
                                                {summary.completedRequestsCount}
                                            </div>
                                            <div className="mt-0.5 text-[11px] font-medium text-muted-foreground">
                                                Tiket Selesai
                                            </div>
                                        </div>
                                    </div>

                                    {/* Visual SKM Index Box */}
                                    <div className="space-y-2.5 rounded-xl border border-amber-300/60 bg-gradient-to-br from-amber-50/80 via-card to-orange-50/40 p-3.5 dark:border-amber-800/70 dark:from-amber-950/30 dark:via-card dark:to-orange-950/15">
                                        <div className="flex items-center justify-between gap-2">
                                            <div>
                                                <div className="flex items-center gap-1.5 text-xs font-bold text-mayura-navy dark:text-white">
                                                    <Star className="size-4 fill-amber-400 text-amber-500" />
                                                    <span>
                                                        Indeks Kepuasan (SKM)
                                                    </span>
                                                </div>
                                                <div className="mt-0.5 text-[11px] text-muted-foreground">
                                                    Berdasarkan{' '}
                                                    <strong className="text-foreground">
                                                        {summary.feedbackCount}
                                                    </strong>{' '}
                                                    responden
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className="font-mono text-lg font-extrabold text-amber-700 dark:text-amber-300">
                                                    {summary.avgFeedbackRating.toFixed(
                                                        1,
                                                    )}
                                                    <span className="text-xs font-medium text-muted-foreground">
                                                        {' '}
                                                        / 5.0
                                                    </span>
                                                </div>
                                                <div className="flex items-center justify-end gap-0.5">
                                                    {[1, 2, 3, 4, 5].map(
                                                        (star) => (
                                                            <Star
                                                                key={star}
                                                                className={`size-3 ${
                                                                    star <=
                                                                    Math.round(
                                                                        summary.avgFeedbackRating,
                                                                    )
                                                                        ? 'fill-amber-400 text-amber-500'
                                                                        : 'text-slate-300 dark:text-slate-600'
                                                                }`}
                                                            />
                                                        ),
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3 pt-0.5 text-[11px]">
                                            <div className="space-y-1">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-muted-foreground">
                                                        Petugas
                                                    </span>
                                                    <span className="font-mono font-bold text-foreground">
                                                        {summary.avgStaffRating.toFixed(
                                                            1,
                                                        )}
                                                    </span>
                                                </div>
                                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-amber-200/70 dark:bg-amber-950">
                                                    <div
                                                        className="h-full rounded-full bg-mayura-teal transition-all"
                                                        style={{
                                                            width: `${staffRatingPercent}%`,
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                            <div className="space-y-1">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-muted-foreground">
                                                        Sarpras
                                                    </span>
                                                    <span className="font-mono font-bold text-foreground">
                                                        {summary.avgFacilityRating.toFixed(
                                                            1,
                                                        )}
                                                    </span>
                                                </div>
                                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-amber-200/70 dark:bg-amber-950">
                                                    <div
                                                        className="h-full rounded-full bg-mayura-gold transition-all"
                                                        style={{
                                                            width: `${facilityRatingPercent}%`,
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </section>

                    {/* 4 Main Public Access Cards */}
                    {quickPortals.length > 0 && (
                        <section className="space-y-5">
                            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                                <div>
                                    <Badge
                                        variant="outline"
                                        className="mb-2 border-mayura-teal/40 text-mayura-teal"
                                    >
                                        Layanan Mandiri
                                    </Badge>
                                    <h2 className="text-2xl font-bold tracking-tight text-mayura-navy dark:text-white">
                                        Akses Cepat Layanan Publik
                                    </h2>
                                    <p className="mt-0.5 text-sm text-muted-foreground">
                                        Pilih kanal layanan digital sesuai
                                        keperluan kunjungan atau permintaan data
                                        Anda.
                                    </p>
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                {quickPortals.map((portal) => {
                                    const Icon = portal.icon;
                                    return (
                                        <Link
                                            key={portal.key}
                                            href={portal.href}
                                            className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border bg-card shadow-xs transition-all duration-200 hover:-translate-y-1 hover:shadow-lg ${portal.borderHoverClass}`}
                                        >
                                            <div
                                                className={`h-1.5 w-full bg-gradient-to-r ${portal.topBarClass}`}
                                            />
                                            <div className="flex flex-1 flex-col justify-between p-5">
                                                <div className="space-y-3">
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div
                                                            className={`flex size-12 items-center justify-center rounded-xl shadow-md transition-transform duration-200 group-hover:scale-105 ${portal.iconBgClass}`}
                                                        >
                                                            <Icon className="size-5" />
                                                        </div>
                                                        <span
                                                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${portal.tagClass}`}
                                                        >
                                                            {portal.tag}
                                                        </span>
                                                    </div>
                                                    <div>
                                                        <h3 className="text-base font-bold text-mayura-navy transition-colors group-hover:text-mayura-teal dark:text-white">
                                                            {portal.title}
                                                        </h3>
                                                        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                                                            {portal.description}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="mt-5 flex items-center justify-between border-t pt-3 text-xs font-semibold text-mayura-navy dark:text-teal-300">
                                                    <span>{portal.cta}</span>
                                                    <ArrowRight className="size-4 text-mayura-teal transition-transform duration-200 group-hover:translate-x-1" />
                                                </div>
                                            </div>
                                        </Link>
                                    );
                                })}
                            </div>
                        </section>
                    )}

                    {/* Informative Operational Bento: Working Hours, Duty Officers Today, Official Contact */}
                    <section className="grid gap-5 lg:grid-cols-3">
                        {/* Card 1: Jadwal Operasional & Hari Libur */}
                        <Card className="flex flex-col justify-between overflow-hidden border-mayura-navy/10 shadow-xs">
                            <CardHeader className="border-b bg-muted/25 pb-3.5">
                                <CardTitle className="flex items-center gap-2 text-base text-mayura-navy dark:text-white">
                                    <div className="flex size-8 items-center justify-center rounded-lg bg-mayura-teal/15 text-mayura-teal">
                                        <CalendarClock className="size-4" />
                                    </div>
                                    <span>Jadwal &amp; Ketentuan Layanan</span>
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="flex-1 space-y-3.5 pt-4 text-xs">
                                <div className="rounded-xl border bg-muted/25 p-3">
                                    <div className="flex items-center justify-between gap-2 font-semibold text-foreground">
                                        <span>Kunjungan Langsung (Lobi)</span>
                                        <Badge
                                            variant="outline"
                                            className={
                                                isOfficeOpen
                                                    ? 'border-emerald-300 bg-emerald-50 text-[10px] text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                                    : 'border-amber-300 bg-amber-50 text-[10px] text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                                            }
                                        >
                                            {isOfficeOpen
                                                ? 'Buka Sekarang'
                                                : officeStatus?.is_outside_service_hours
                                                  ? 'Di Luar Jam Layanan'
                                                  : 'Tutup Hari Ini'}
                                        </Badge>
                                    </div>
                                    <p className="mt-1 leading-relaxed text-muted-foreground">
                                        Dilayani khusus{' '}
                                        <strong className="text-foreground">
                                            Hari Kerja (Senin–Jumat) pukul{' '}
                                            {officeStatus?.service_hours_label ??
                                                '08:00 – 16:00 WITA'}
                                        </strong>
                                        . Pada hari{' '}
                                        <strong className="text-foreground">
                                            Sabtu, Minggu, dan hari besar
                                            lainnya
                                        </strong>{' '}
                                        kantor tutup.
                                    </p>
                                </div>

                                <div className="rounded-xl border bg-muted/25 p-3">
                                    <div className="flex items-center justify-between gap-2 font-semibold text-foreground">
                                        <span>
                                            Permintaan Online &amp; Target SLA
                                        </span>
                                        <Badge
                                            variant="outline"
                                            className="border-sky-300 bg-sky-50 text-[10px] text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"
                                        >
                                            Online 24/7
                                        </Badge>
                                    </div>
                                    <p className="mt-1 leading-relaxed text-muted-foreground">
                                        Pengajuan daring dibuka setiap saat.
                                        Perhitungan{' '}
                                        <strong className="text-foreground">
                                            SLA hanya menghitung hari kerja
                                        </strong>{' '}
                                        (di luar Sabtu, Minggu, dan hari besar).
                                    </p>
                                </div>

                                {upcomingHolidays.length > 0 && (
                                    <div className="space-y-1.5 pt-1">
                                        <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                                            <CalendarDays className="size-3.5 text-mayura-gold" />
                                            <span>Hari Libur Terdekat</span>
                                        </div>
                                        <ul className="space-y-1.5">
                                            {upcomingHolidays.map((holiday) => (
                                                <li
                                                    key={holiday.id}
                                                    className="flex items-center justify-between gap-2 rounded-lg border bg-card px-2.5 py-1.5"
                                                >
                                                    <span className="truncate font-medium text-foreground">
                                                        {holiday.name}
                                                    </span>
                                                    <span className="shrink-0 font-mono text-[11px] text-amber-700 dark:text-amber-300">
                                                        {holiday.date_label}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Card 2: Petugas Jaga Hari Ini */}
                        <Card className="flex flex-col justify-between overflow-hidden border-mayura-navy/10 shadow-xs">
                            <CardHeader className="border-b bg-muted/25 pb-3.5">
                                <CardTitle className="flex items-center gap-2 text-base text-mayura-navy dark:text-white">
                                    <div className="flex size-8 items-center justify-center rounded-lg bg-mayura-navy/10 text-mayura-navy dark:bg-white/10 dark:text-teal-300">
                                        <Headphones className="size-4" />
                                    </div>
                                    <span>Petugas Jaga Hari Ini</span>
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="flex-1 space-y-3 pt-4 text-xs">
                                {!isOfficeOpen &&
                                officeStatus?.is_working_day === false ? (
                                    <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed bg-muted/20 p-5 text-center">
                                        <CalendarOff className="size-8 text-amber-500/80" />
                                        <p className="mt-2 font-semibold text-foreground">
                                            Tidak Ada Petugas Lobi Hari Ini
                                        </p>
                                        <p className="mt-1 text-muted-foreground">
                                            Kantor libur ({officeStatus?.reason}
                                            ). Petugas PST dan Resepsionis
                                            kembali bertugas pada{' '}
                                            <strong className="text-foreground">
                                                {officeStatus?.reopen_label ??
                                                    officeStatus?.next_working_day_label}
                                            </strong>
                                            .
                                        </p>
                                    </div>
                                ) : hasDutyRoster && dutyRoster ? (
                                    <div className="space-y-2.5">
                                        {dutyRoster.receptionist && (
                                            <div className="flex items-center gap-3 rounded-xl border border-mayura-gold/35 bg-amber-50/40 p-3 dark:border-amber-800/60 dark:bg-amber-950/20">
                                                <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-mayura-gold/20 text-amber-700 dark:text-amber-300">
                                                    <UserCheck className="size-4" />
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="text-[10px] font-semibold tracking-wider text-amber-700 uppercase dark:text-amber-300">
                                                        Resepsionis Lobi
                                                    </div>
                                                    <div className="truncate text-sm font-bold text-foreground">
                                                        {
                                                            dutyRoster
                                                                .receptionist
                                                                .full_name
                                                        }
                                                    </div>
                                                    {dutyRoster.receptionist
                                                        .unit_name && (
                                                        <div className="truncate text-[11px] text-muted-foreground">
                                                            {
                                                                dutyRoster
                                                                    .receptionist
                                                                    .unit_name
                                                            }
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        {dutyRoster.pst_officers.map(
                                            (officer) => (
                                                <div
                                                    key={officer.slot_number}
                                                    className="flex items-center gap-3 rounded-xl border border-mayura-teal/30 bg-teal-50/40 p-3 dark:border-teal-800/60 dark:bg-teal-950/20"
                                                >
                                                    <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-mayura-teal/15 font-mono text-xs font-bold text-mayura-teal dark:text-teal-300">
                                                        P{officer.slot_number}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="text-[10px] font-semibold tracking-wider text-mayura-teal uppercase dark:text-teal-300">
                                                            Petugas PST{' '}
                                                            {
                                                                officer.slot_number
                                                            }
                                                        </div>
                                                        <div className="truncate text-sm font-bold text-foreground">
                                                            {officer.full_name}
                                                        </div>
                                                        {officer.unit_name && (
                                                            <div className="truncate text-[11px] text-muted-foreground">
                                                                {
                                                                    officer.unit_name
                                                                }
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            ),
                                        )}
                                    </div>
                                ) : (
                                    <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed bg-muted/20 p-5 text-center">
                                        <CheckCircle2 className="size-8 text-mayura-teal/70" />
                                        <p className="mt-2 font-semibold text-foreground">
                                            Tim Pelayanan Siap Melayani
                                        </p>
                                        <p className="mt-1 text-muted-foreground">
                                            Resepsionis dan Petugas Pelayanan
                                            Statistik Terpadu {satkerName} siap
                                            membantu kebutuhan data dan
                                            kunjungan Anda hari ini.
                                        </p>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Card 3: Lokasi & Kontak Resmi */}
                        <Card className="flex flex-col justify-between overflow-hidden border-mayura-navy/10 shadow-xs">
                            <CardHeader className="border-b bg-muted/25 pb-3.5">
                                <CardTitle className="flex items-center gap-2 text-base text-mayura-navy dark:text-white">
                                    <div className="flex size-8 items-center justify-center rounded-lg bg-mayura-gold/15 text-mayura-gold">
                                        <MapPin className="size-4" />
                                    </div>
                                    <span>Lokasi &amp; Kontak Resmi</span>
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="flex-1 space-y-3 pt-4 text-xs">
                                <div className="font-semibold text-mayura-navy dark:text-white">
                                    {satkerName}
                                </div>
                                <div className="space-y-2.5 text-muted-foreground">
                                    {satker?.address && (
                                        <div className="flex items-start gap-2.5">
                                            <MapPin className="mt-0.5 size-4 shrink-0 text-mayura-teal" />
                                            <span className="leading-relaxed">
                                                {satker.address}
                                            </span>
                                        </div>
                                    )}
                                    {satker?.phone && (
                                        <div className="flex items-center gap-2.5">
                                            <Phone className="size-4 shrink-0 text-mayura-teal" />
                                            <span className="font-mono text-foreground">
                                                {satker.phone}
                                            </span>
                                        </div>
                                    )}
                                    {satker?.email && (
                                        <div className="flex items-center gap-2.5">
                                            <Mail className="size-4 shrink-0 text-mayura-teal" />
                                            <a
                                                href={`mailto:${satker.email}`}
                                                className="truncate text-foreground hover:text-mayura-teal hover:underline"
                                            >
                                                {satker.email}
                                            </a>
                                        </div>
                                    )}
                                    {satker?.bps_website_url && (
                                        <div className="flex items-center gap-2.5">
                                            <Globe className="size-4 shrink-0 text-mayura-teal" />
                                            <a
                                                href={satker.bps_website_url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="truncate font-medium text-mayura-teal hover:underline"
                                            >
                                                {satker.bps_website_url.replace(
                                                    /^https?:\/\//,
                                                    '',
                                                )}
                                            </a>
                                        </div>
                                    )}
                                </div>

                                <div className="rounded-xl border border-mayura-teal/25 bg-teal-50/50 p-3 text-[11px] leading-relaxed text-muted-foreground dark:bg-teal-950/25">
                                    <span className="font-semibold text-mayura-navy dark:text-teal-200">
                                        Pengunjung dari Luar Indonesia?
                                    </span>{' '}
                                    Formulir Buku Tamu dan Permintaan Online
                                    kami menerima nomor WhatsApp internasional
                                    dengan kode negara (contoh:{' '}
                                    <code>+60</code>, <code>+65</code>,{' '}
                                    <code>+61</code>, <code>+81</code>,{' '}
                                    <code>+1</code>).
                                </div>
                            </CardContent>
                        </Card>
                    </section>

                    {/* Available Services & SLA Directory */}
                    {(pstServices.length > 0 || officeServices.length > 0) && (
                        <section
                            className="space-y-5"
                            data-test="public-services-directory"
                        >
                            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                                <div>
                                    <Badge
                                        variant="outline"
                                        className="mb-2 border-mayura-navy/30 text-mayura-navy dark:border-teal-400/40 dark:text-teal-300"
                                    >
                                        Standar Pelayanan
                                    </Badge>
                                    <h2 className="text-2xl font-bold tracking-tight text-mayura-navy dark:text-white">
                                        Daftar Layanan &amp; Estimasi
                                        Penyelesaian (SLA)
                                    </h2>
                                    <p className="mt-0.5 text-sm text-muted-foreground">
                                        Jenis layanan aktif di {satkerName}.
                                        Target SLA dihitung pada{' '}
                                        <strong className="text-foreground">
                                            hari kerja saja
                                        </strong>{' '}
                                        (di luar Sabtu, Minggu, dan hari besar).
                                    </p>
                                </div>
                            </div>

                            <div className="grid gap-5 lg:grid-cols-2">
                                <Card className="flex flex-col justify-between overflow-hidden border-mayura-teal/25 shadow-xs">
                                    <div>
                                        <CardHeader className="border-b bg-gradient-to-r from-teal-50/80 to-transparent pb-3.5 dark:from-teal-950/35">
                                            <CardTitle className="flex items-center gap-2.5 text-base">
                                                <div className="flex size-9 items-center justify-center rounded-xl bg-mayura-teal text-white shadow-xs">
                                                    <FileCheck2 className="size-4" />
                                                </div>
                                                <div>
                                                    <div>
                                                        Pelayanan Statistik
                                                        Terpadu (PST)
                                                    </div>
                                                    <CardDescription className="mt-0.5 text-xs font-normal">
                                                        Layanan data, publikasi,
                                                        konsultasi, dan
                                                        rekomendasi statistik.
                                                    </CardDescription>
                                                </div>
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="space-y-2.5 pt-4">
                                            {pstServices.length === 0 ? (
                                                <p className="text-xs text-muted-foreground">
                                                    Belum ada layanan PST
                                                    terdaftar.
                                                </p>
                                            ) : (
                                                pstServices.map(
                                                    (service, idx) => (
                                                        <div
                                                            key={service.id}
                                                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/20 px-3.5 py-3 transition hover:border-mayura-teal/40 hover:bg-teal-50/40 dark:hover:bg-teal-950/20"
                                                        >
                                                            <div className="flex items-start gap-2.5">
                                                                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md bg-mayura-teal/15 font-mono text-[11px] font-bold text-mayura-teal">
                                                                    {idx + 1}
                                                                </span>
                                                                <div>
                                                                    <div className="text-sm font-semibold text-foreground">
                                                                        {
                                                                            service.name
                                                                        }
                                                                    </div>
                                                                    {service.requires_document && (
                                                                        <div className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-300">
                                                                            Disarankan
                                                                            melampirkan
                                                                            surat
                                                                            pengantar
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <Badge
                                                                variant="outline"
                                                                className="border-mayura-teal/45 bg-teal-50/70 font-mono text-xs font-semibold text-mayura-teal dark:bg-teal-950/40 dark:text-teal-300"
                                                            >
                                                                <Clock className="mr-1 size-3" />
                                                                SLA{' '}
                                                                {
                                                                    service.sla_days
                                                                }{' '}
                                                                hari kerja
                                                            </Badge>
                                                        </div>
                                                    ),
                                                )
                                            )}
                                        </CardContent>
                                    </div>
                                    {satkerSlug && (
                                        <div className="border-t bg-muted/20 px-6 py-3">
                                            <Link
                                                href={createPublicRequest(
                                                    satkerSlug,
                                                )}
                                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-mayura-teal hover:underline"
                                            >
                                                <span>
                                                    Ajukan Layanan PST secara
                                                    Online
                                                </span>
                                                <ArrowRight className="size-3.5" />
                                            </Link>
                                        </div>
                                    )}
                                </Card>

                                <Card className="flex flex-col justify-between overflow-hidden border-mayura-orange/25 shadow-xs">
                                    <div>
                                        <CardHeader className="border-b bg-gradient-to-r from-orange-50/80 to-transparent pb-3.5 dark:from-orange-950/30">
                                            <CardTitle className="flex items-center gap-2.5 text-base">
                                                <div className="flex size-9 items-center justify-center rounded-xl bg-mayura-orange text-white shadow-xs">
                                                    <Briefcase className="size-4" />
                                                </div>
                                                <div>
                                                    <div>
                                                        Layanan Kantor &amp;
                                                        Koordinasi Umum
                                                    </div>
                                                    <CardDescription className="mt-0.5 text-xs font-normal">
                                                        Keperluan kedinasan,
                                                        pengantaran surat, atau
                                                        pertemuan pegawai pada
                                                        hari kerja.
                                                    </CardDescription>
                                                </div>
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="space-y-2.5 pt-4">
                                            {officeServices.length === 0 ? (
                                                <p className="text-xs text-muted-foreground">
                                                    Belum ada layanan urusan
                                                    kantor terdaftar.
                                                </p>
                                            ) : (
                                                officeServices.map(
                                                    (service, idx) => (
                                                        <div
                                                            key={service.id}
                                                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/20 px-3.5 py-3 transition hover:border-mayura-orange/40 hover:bg-orange-50/40 dark:hover:bg-orange-950/20"
                                                        >
                                                            <div className="flex items-center gap-2.5">
                                                                <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-mayura-orange/15 font-mono text-[11px] font-bold text-mayura-orange">
                                                                    {idx + 1}
                                                                </span>
                                                                <div className="text-sm font-semibold text-foreground">
                                                                    {
                                                                        service.name
                                                                    }
                                                                </div>
                                                            </div>
                                                            <Badge
                                                                variant="outline"
                                                                className="border-mayura-orange/45 bg-orange-50/70 font-mono text-xs font-semibold text-mayura-orange dark:bg-orange-950/40 dark:text-orange-300"
                                                            >
                                                                Kunjungan
                                                                Langsung
                                                            </Badge>
                                                        </div>
                                                    ),
                                                )
                                            )}
                                        </CardContent>
                                    </div>
                                    {satkerSlug && (
                                        <div className="border-t bg-muted/20 px-6 py-3">
                                            <Link
                                                href={createGuestbook(
                                                    satkerSlug,
                                                )}
                                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-mayura-orange hover:underline"
                                            >
                                                <span>
                                                    Isi Buku Tamu Kunjungan
                                                    Langsung
                                                </span>
                                                <ArrowRight className="size-3.5" />
                                            </Link>
                                        </div>
                                    )}
                                </Card>
                            </div>
                        </section>
                    )}

                    {/* 3-Step Public Guide */}
                    <section className="relative overflow-hidden rounded-3xl border bg-gradient-to-br from-slate-50 via-card to-teal-50/40 p-6 shadow-xs sm:p-8 dark:from-slate-900/70 dark:via-card dark:to-teal-950/20">
                        <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                            <div className="flex items-center gap-2.5">
                                <div className="flex size-10 items-center justify-center rounded-xl bg-mayura-teal/15 text-mayura-teal">
                                    <Users className="size-5" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold tracking-tight text-mayura-navy sm:text-xl dark:text-white">
                                        Alur Singkat Pelayanan Pengunjung
                                    </h2>
                                    <p className="text-xs text-muted-foreground">
                                        Tiga langkah mudah dari pendaftaran
                                        hingga penyelesaian layanan.
                                    </p>
                                </div>
                            </div>
                            <Button variant="outline" size="sm" asChild>
                                <Link href={guideIndex()}>
                                    <BookOpen className="mr-1.5 size-3.5 text-mayura-teal" />
                                    Baca Panduan Lengkap
                                </Link>
                            </Button>
                        </div>

                        <div className="relative grid gap-4 md:grid-cols-3">
                            {/* Desktop horizontal connecting line */}
                            <div className="pointer-events-none absolute top-9 right-16 left-16 hidden h-0.5 bg-gradient-to-r from-mayura-navy/25 via-mayura-teal/40 to-mayura-gold/40 md:block" />

                            {serviceSteps.map((step) => (
                                <div
                                    key={step.number}
                                    className="relative flex flex-col rounded-2xl border bg-card p-5 shadow-xs"
                                >
                                    <div className="mb-3 flex items-center justify-between">
                                        <span
                                            className={`flex size-10 items-center justify-center rounded-full font-mono text-sm font-extrabold ring-4 ${step.accent}`}
                                        >
                                            {step.number}
                                        </span>
                                        <Badge
                                            variant="secondary"
                                            className="text-[11px]"
                                        >
                                            {step.badgeText}
                                        </Badge>
                                    </div>
                                    <h3 className="text-sm font-bold text-mayura-navy dark:text-white">
                                        {step.title}
                                    </h3>
                                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                                        {step.description}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </section>
                </main>

                <footer className="border-t bg-card py-6 text-xs text-muted-foreground">
                    <div className="flex w-full flex-col justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
                        <div className="flex items-center gap-3">
                            <MayuraLogo
                                variant="mark"
                                size="sm"
                                alt={`Logo ${appName}`}
                            />
                            <div className="space-y-0.5">
                                <div className="flex items-center gap-1.5 font-sans">
                                    <span className="font-bold text-mayura-navy dark:text-white">
                                        {appName}
                                    </span>
                                    <span className="text-muted-foreground/60">
                                        —
                                    </span>
                                    <span className="font-medium text-foreground">
                                        {appAcronym}
                                    </span>
                                </div>
                                <p className="font-sans text-[11px] font-semibold text-mayura-teal dark:text-teal-300">
                                    &ldquo;{appSlogan}&rdquo;
                                </p>
                                <p className="font-sans text-[11px] text-muted-foreground">
                                    {satkerName}
                                </p>
                            </div>
                        </div>
                        {satkerSlug && (
                            <div className="flex flex-wrap items-center gap-4">
                                <Link
                                    href={createGuestbook(satkerSlug)}
                                    className="hover:text-foreground hover:underline"
                                >
                                    Buku Tamu
                                </Link>
                                <Link
                                    href={createPublicRequest(satkerSlug)}
                                    className="hover:text-foreground hover:underline"
                                >
                                    Permintaan Online
                                </Link>
                                <Link
                                    href={publicTrackingIndex(satkerSlug)}
                                    className="hover:text-foreground hover:underline"
                                >
                                    Lacak Tiket
                                </Link>
                                <Link
                                    href={createPublicFeedback(satkerSlug)}
                                    className="hover:text-foreground hover:underline"
                                >
                                    Survei Kepuasan
                                </Link>
                                <Link
                                    href={queueDisplayShow(satkerSlug)}
                                    className="hover:text-foreground hover:underline"
                                >
                                    Display Antrean
                                </Link>
                                <Link
                                    href={publicAboutShow(satkerSlug)}
                                    className="font-semibold text-mayura-navy hover:text-mayura-teal hover:underline dark:text-teal-300"
                                >
                                    Tentang &amp; Filosofi {appName}
                                </Link>
                            </div>
                        )}
                    </div>
                </footer>
            </div>
        </>
    );
}
