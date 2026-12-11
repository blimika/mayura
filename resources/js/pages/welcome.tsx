import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    BookOpen,
    BookOpenCheck,
    Briefcase,
    Building2,
    CheckCircle2,
    Clock,
    FileCheck2,
    Globe,
    Mail,
    MapPin,
    MessageSquareHeart,
    MonitorPlay,
    Phone,
    Presentation,
    Search,
    Sparkles,
    Star,
    Ticket,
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
import type { PublicSatkerInfo } from '@/types';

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

type Props = {
    defaultSatkerSlug?: string | null;
    defaultSatkerName?: string | null;
    defaultSatkerCode?: string | null;
    satker?: PublicSatkerInfo | null;
    pstServices?: PublicServiceSummary[];
    officeServices?: PublicServiceSummary[];
    publicSummary?: PublicSummary;
};

export default function Welcome({
    defaultSatkerSlug,
    defaultSatkerName,
    defaultSatkerCode,
    satker,
    pstServices = [],
    officeServices = [],
    publicSummary,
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
    const satkerCode = satker?.code ?? defaultSatkerCode ?? '5271';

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

    const quickPortals = satkerSlug
        ? [
              {
                  key: 'guestbook',
                  title: 'Buku Tamu Digital',
                  description:
                      'Check-in kunjungan langsung PST atau Urusan Kantor secara mandiri dan ambil nomor antrean.',
                  cta: 'Isi Buku Tamu',
                  href: createGuestbook(satkerSlug),
                  icon: BookOpenCheck,
                  accentClass:
                      'border-mayura-teal/35 hover:border-mayura-teal bg-teal-50/35 dark:bg-teal-950/15',
                  iconBgClass: 'bg-mayura-teal text-white',
              },
              {
                  key: 'request',
                  title: 'Permintaan Layanan Online',
                  description:
                      'Ajukan permintaan data statistik, konsultasi, atau rekomendasi kegiatan tanpa harus datang ke kantor.',
                  cta: 'Ajukan Layanan',
                  href: createPublicRequest(satkerSlug),
                  icon: Ticket,
                  accentClass:
                      'border-mayura-navy/25 hover:border-mayura-navy bg-slate-50/50 dark:bg-slate-900/35',
                  iconBgClass: 'bg-mayura-navy text-white',
              },
              {
                  key: 'tracking',
                  title: 'Lacak Tiket & Unduh Hasil',
                  description:
                      'Pantau progres penyelesaian tiket layanan menggunakan nomor tiket dan 4 digit akhir WhatsApp.',
                  cta: 'Lacak Status Tiket',
                  href: publicTrackingIndex(satkerSlug),
                  icon: Search,
                  accentClass:
                      'border-mayura-gold/40 hover:border-mayura-gold bg-amber-50/35 dark:bg-amber-950/15',
                  iconBgClass: 'bg-mayura-gold text-slate-950',
              },
              {
                  key: 'feedback',
                  title: 'Survei Kepuasan Masyarakat',
                  description:
                      'Berikan penilaian Anda terhadap keramahan petugas serta kenyamanan sarana dan prasarana kami.',
                  cta: 'Isi Survei SKM',
                  href: createPublicFeedback(satkerSlug),
                  icon: MessageSquareHeart,
                  accentClass:
                      'border-rose-300/60 hover:border-rose-400 bg-rose-50/35 dark:bg-rose-950/15',
                  iconBgClass: 'bg-rose-600 text-white',
              },
          ]
        : [];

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
                <header className="border-b bg-mayura-navy text-white shadow-sm">
                    <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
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
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-sans text-base font-bold tracking-tight text-white">
                                        {satkerName}
                                    </span>
                                    <Badge className="border-mayura-gold/40 bg-mayura-gold/20 font-mono text-[11px] font-semibold text-amber-200 hover:bg-mayura-gold/25">
                                        BPS {satkerCode}
                                    </Badge>
                                    <Badge className="border-teal-300/35 bg-mayura-teal/25 font-sans text-[11px] font-bold tracking-wide text-teal-100 hover:bg-mayura-teal/30">
                                        {appName}
                                    </Badge>
                                </div>
                                <p className="font-sans text-xs font-medium text-teal-200">
                                    {appName} — {appAcronym}
                                </p>
                            </div>
                        </div>

                        <nav className="flex flex-wrap items-center gap-2">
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
                                    className="bg-mayura-teal text-white hover:bg-teal-600"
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

                <main className="mx-auto w-full max-w-6xl flex-1 space-y-10 px-4 py-8 sm:px-6 sm:py-10">
                    {/* Hero & Live Service Overview */}
                    <section className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
                        <div className="flex flex-col justify-between rounded-2xl border bg-card p-6 shadow-xs sm:p-8 lg:col-span-7">
                            <div className="space-y-4">
                                <Badge className="bg-mayura-teal/15 text-mayura-teal hover:bg-mayura-teal/20">
                                    <Sparkles className="mr-1.5 size-3.5" />
                                    Pelayanan Statistik Terpadu (PST) &amp; Tamu
                                    Resmi
                                </Badge>
                                <h1 className="font-sans text-2xl font-extrabold tracking-tight text-mayura-navy sm:text-4xl dark:text-white">
                                    Selamat Datang di Portal Layanan Publik{' '}
                                    {satkerName}
                                </h1>
                                <p className="font-sans text-sm font-bold tracking-tight text-mayura-teal sm:text-base dark:text-teal-300">
                                    {appName} — &ldquo;{appSlogan}&rdquo;
                                </p>
                                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                                    Akses seluruh layanan pengunjung dengan
                                    mudah dalam satu portal: isi buku tamu
                                    kunjungan langsung, ajukan permohonan data atau
                                    konsultasi statistik secara daring, lacak
                                    progres tiket layanan, hingga berikan
                                    penilaian kepuasan masyarakat.
                                </p>

                                {(satker?.address ||
                                    satker?.phone ||
                                    satker?.email ||
                                    satker?.bps_website_url) && (
                                    <div className="flex flex-col gap-1.5 rounded-xl border bg-muted/35 p-3.5 text-xs text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5">
                                        {satker.address && (
                                            <span className="inline-flex items-start gap-1.5">
                                                <MapPin className="mt-0.5 size-3.5 shrink-0 text-mayura-teal" />
                                                <span>{satker.address}</span>
                                            </span>
                                        )}
                                        {satker.phone && (
                                            <span className="inline-flex items-center gap-1.5 font-mono">
                                                <Phone className="size-3.5 shrink-0 text-mayura-teal" />
                                                <span>{satker.phone}</span>
                                            </span>
                                        )}
                                        {satker.email && (
                                            <span className="inline-flex items-center gap-1.5">
                                                <Mail className="size-3.5 shrink-0 text-mayura-teal" />
                                                <span>{satker.email}</span>
                                            </span>
                                        )}
                                        {satker.bps_website_url && (
                                            <a
                                                href={satker.bps_website_url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1.5 font-medium text-mayura-teal hover:underline"
                                            >
                                                <Globe className="size-3.5 shrink-0" />
                                                <span>
                                                    {satker.bps_website_url.replace(
                                                        /^https?:\/\//,
                                                        '',
                                                    )}
                                                </span>
                                            </a>
                                        )}
                                    </div>
                                )}
                            </div>

                            {satkerSlug && (
                                <div className="mt-6 flex flex-wrap gap-3 pt-2">
                                    <Button
                                        size="lg"
                                        className="min-h-11 bg-mayura-teal text-white hover:bg-teal-600"
                                        asChild
                                        data-test="hero-guestbook-btn"
                                    >
                                        <Link
                                            href={createGuestbook(satkerSlug)}
                                        >
                                            <BookOpenCheck className="mr-2 size-4" />
                                            Isi Buku Tamu Digital
                                        </Link>
                                    </Button>
                                    <Button
                                        size="lg"
                                        variant="secondary"
                                        className="min-h-11"
                                        asChild
                                        data-test="hero-request-btn"
                                    >
                                        <Link
                                            href={createPublicRequest(
                                                satkerSlug,
                                            )}
                                        >
                                            <Ticket className="mr-2 size-4" />
                                            Ajukan Layanan Online
                                        </Link>
                                    </Button>
                                    <Button
                                        size="lg"
                                        variant="outline"
                                        className="min-h-11"
                                        asChild
                                        data-test="hero-tracking-btn"
                                    >
                                        <Link
                                            href={publicTrackingIndex(
                                                satkerSlug,
                                            )}
                                        >
                                            <Search className="mr-2 size-4" />
                                            Lacak Status Tiket
                                        </Link>
                                    </Button>
                                </div>
                            )}
                        </div>

                        {/* Live Queue & Public Stats Card */}
                        <Card
                            className="flex flex-col justify-between border-mayura-teal/35 shadow-xs lg:col-span-5"
                            data-test="public-live-summary"
                        >
                            <CardHeader className="pb-3">
                                <div className="flex items-center justify-between gap-2">
                                    <Badge
                                        variant="outline"
                                        className="border-mayura-teal/50 bg-teal-50/60 text-mayura-teal dark:bg-teal-950/30"
                                    >
                                        Informasi Layanan Terkini
                                    </Badge>
                                    {satkerSlug && (
                                        <Link
                                            href={queueDisplayShow(satkerSlug)}
                                            className="inline-flex items-center gap-1 text-xs font-medium text-mayura-teal hover:underline"
                                        >
                                            <span>Lihat Layar</span>
                                            <ArrowRight className="size-3" />
                                        </Link>
                                    )}
                                </div>
                                <CardTitle className="pt-1 text-lg">
                                    Status Antrean &amp; Kepuasan Publik
                                </CardTitle>
                            </CardHeader>

                            <CardContent className="space-y-4">
                                {/* Active Serving & Waiting Queue */}
                                <div className="rounded-xl border bg-muted/35 p-4">
                                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                                        <span>Antrean PST Sedang Dilayani</span>
                                        <span className="font-medium text-foreground">
                                            Menunggu: {summary.waitingPstCount}{' '}
                                            PST · {summary.waitingKantorCount}{' '}
                                            Kantor
                                        </span>
                                    </div>
                                    {summary.servingPstNumbers.length > 0 ? (
                                        <div className="mt-2.5 flex flex-wrap gap-2">
                                            {summary.servingPstNumbers.map(
                                                (item) => (
                                                    <Badge
                                                        key={item.queue_number}
                                                        className="bg-mayura-navy px-2.5 py-1 font-mono text-sm font-bold text-white"
                                                    >
                                                        {item.queue_number}
                                                        <span className="ml-1.5 font-sans text-[11px] font-normal text-teal-200">
                                                            ·{' '}
                                                            {item.service_name}
                                                        </span>
                                                    </Badge>
                                                ),
                                            )}
                                        </div>
                                    ) : (
                                        <p className="mt-2 text-xs text-muted-foreground">
                                            Saat ini belum ada nomor antrean PST
                                            yang sedang dipanggil di lobi.
                                        </p>
                                    )}
                                </div>

                                {/* Non-PII Visitor Counters */}
                                <div className="grid grid-cols-3 gap-2.5 text-center">
                                    <div className="rounded-xl border bg-card p-3">
                                        <div className="font-mono text-xl font-bold text-mayura-navy dark:text-white">
                                            {summary.todayVisitsCount}
                                        </div>
                                        <div className="mt-0.5 text-[11px] text-muted-foreground">
                                            Tamu Hari Ini
                                        </div>
                                    </div>
                                    <div className="rounded-xl border bg-card p-3">
                                        <div className="font-mono text-xl font-bold text-mayura-teal">
                                            {summary.monthVisitsCount}
                                        </div>
                                        <div className="mt-0.5 text-[11px] text-muted-foreground">
                                            Bulan Ini
                                        </div>
                                    </div>
                                    <div className="rounded-xl border bg-card p-3">
                                        <div className="font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400">
                                            {summary.completedRequestsCount}
                                        </div>
                                        <div className="mt-0.5 text-[11px] text-muted-foreground">
                                            Tiket Selesai
                                        </div>
                                    </div>
                                </div>

                                {/* SKM Index Box */}
                                <div className="rounded-xl border border-amber-300/60 bg-amber-50/45 p-3.5 dark:border-amber-800 dark:bg-amber-950/20">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1.5 text-xs font-semibold text-mayura-navy dark:text-white">
                                            <Star className="size-4 fill-amber-400 text-amber-500" />
                                            <span>
                                                Indeks Kepuasan Masyarakat (SKM)
                                            </span>
                                        </div>
                                        <span className="font-mono text-sm font-bold text-amber-700 dark:text-amber-300">
                                            {summary.avgFeedbackRating.toFixed(
                                                1,
                                            )}{' '}
                                            / 5.0
                                        </span>
                                    </div>
                                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                                        <span>
                                            Petugas:{' '}
                                            <strong className="font-mono text-foreground">
                                                {summary.avgStaffRating.toFixed(
                                                    1,
                                                )}
                                            </strong>{' '}
                                            · Sarana &amp; Prasarana:{' '}
                                            <strong className="font-mono text-foreground">
                                                {summary.avgFacilityRating.toFixed(
                                                    1,
                                                )}
                                            </strong>
                                        </span>
                                        <span>
                                            {summary.feedbackCount} responden
                                        </span>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </section>

                    {/* 4 Main Public Access Cards */}
                    {quickPortals.length > 0 && (
                        <section className="space-y-4">
                            <div>
                                <h2 className="text-xl font-bold tracking-tight text-mayura-navy dark:text-white">
                                    Akses Layanan Publik
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    Pilih portal layanan sesuai kebutuhan Anda.
                                </p>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                {quickPortals.map((portal) => {
                                    const Icon = portal.icon;
                                    return (
                                        <Card
                                            key={portal.key}
                                            className={`flex flex-col justify-between border-2 transition ${portal.accentClass}`}
                                        >
                                            <CardHeader className="space-y-2.5 pb-3">
                                                <div
                                                    className={`flex size-11 items-center justify-center rounded-xl shadow-xs ${portal.iconBgClass}`}
                                                >
                                                    <Icon className="size-5" />
                                                </div>
                                                <CardTitle className="text-base">
                                                    {portal.title}
                                                </CardTitle>
                                                <CardDescription className="text-xs leading-relaxed">
                                                    {portal.description}
                                                </CardDescription>
                                            </CardHeader>
                                            <CardContent className="pt-0">
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="w-full justify-between bg-card"
                                                    asChild
                                                >
                                                    <Link href={portal.href}>
                                                        <span>
                                                            {portal.cta}
                                                        </span>
                                                        <ArrowRight className="size-4" />
                                                    </Link>
                                                </Button>
                                            </CardContent>
                                        </Card>
                                    );
                                })}
                            </div>
                        </section>
                    )}

                    {/* Available Services & SLA Directory */}
                    {(pstServices.length > 0 || officeServices.length > 0) && (
                        <section
                            className="space-y-4"
                            data-test="public-services-directory"
                        >
                            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                                <div>
                                    <h2 className="text-xl font-bold tracking-tight text-mayura-navy dark:text-white">
                                        Daftar Layanan &amp; Estimasi Waktu
                                        Penyelesaian (SLA)
                                    </h2>
                                    <p className="text-sm text-muted-foreground">
                                        Jenis layanan aktif yang tersedia di{' '}
                                        {satkerName} beserta ketentuan dokumen
                                        dan target penyelesaian.
                                    </p>
                                </div>
                            </div>

                            <div className="grid gap-5 lg:grid-cols-2">
                                <Card>
                                    <CardHeader className="pb-3">
                                        <CardTitle className="flex items-center gap-2 text-base">
                                            <FileCheck2 className="size-5 text-mayura-teal" />
                                            <span>
                                                Pelayanan Statistik Terpadu
                                                (PST)
                                            </span>
                                        </CardTitle>
                                        <CardDescription className="text-xs">
                                            Layanan data, publikasi, konsultasi,
                                            dan rekomendasi statistik.
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-2.5">
                                        {pstServices.length === 0 ? (
                                            <p className="text-xs text-muted-foreground">
                                                Belum ada layanan PST terdaftar.
                                            </p>
                                        ) : (
                                            pstServices.map((service) => (
                                                <div
                                                    key={service.id}
                                                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/25 px-3.5 py-2.5"
                                                >
                                                    <div>
                                                        <div className="text-sm font-medium">
                                                            {service.name}
                                                        </div>
                                                        {service.requires_document && (
                                                            <div className="text-[11px] text-muted-foreground">
                                                                Disarankan
                                                                melampirkan
                                                                surat pengantar
                                                            </div>
                                                        )}
                                                    </div>
                                                    <Badge
                                                        variant="outline"
                                                        className="border-mayura-teal/50 font-mono text-xs text-mayura-teal"
                                                    >
                                                        <Clock className="mr-1 size-3" />
                                                        SLA {service.sla_days}{' '}
                                                        hari
                                                    </Badge>
                                                </div>
                                            ))
                                        )}
                                    </CardContent>
                                </Card>

                                <Card>
                                    <CardHeader className="pb-3">
                                        <CardTitle className="flex items-center gap-2 text-base">
                                            <Briefcase className="size-5 text-mayura-orange" />
                                            <span>
                                                Layanan Kantor &amp; Koordinasi
                                                Umum
                                            </span>
                                        </CardTitle>
                                        <CardDescription className="text-xs">
                                            Keperluan kedinasan, pengantaran
                                            surat, atau pertemuan pegawai/unit.
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-2.5">
                                        {officeServices.length === 0 ? (
                                            <p className="text-xs text-muted-foreground">
                                                Belum ada layanan urusan kantor
                                                terdaftar.
                                            </p>
                                        ) : (
                                            officeServices.map((service) => (
                                                <div
                                                    key={service.id}
                                                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/25 px-3.5 py-2.5"
                                                >
                                                    <div className="text-sm font-medium">
                                                        {service.name}
                                                    </div>
                                                    <Badge
                                                        variant="outline"
                                                        className="border-mayura-orange/50 font-mono text-xs text-mayura-orange"
                                                    >
                                                        Kunjungan Langsung
                                                    </Badge>
                                                </div>
                                            ))
                                        )}
                                    </CardContent>
                                </Card>
                            </div>
                        </section>
                    )}

                    {/* 3-Step Public Guide */}
                    <section className="rounded-2xl border bg-muted/25 p-6">
                        <div className="mb-4 flex items-center gap-2">
                            <Users className="size-5 text-mayura-teal" />
                            <h2 className="text-lg font-bold tracking-tight text-mayura-navy dark:text-white">
                                Alur Singkat Pelayanan Pengunjung
                            </h2>
                        </div>
                        <div className="grid gap-4 md:grid-cols-3">
                            <div className="rounded-xl border bg-card p-4">
                                <Badge className="mb-2 bg-mayura-navy text-white">
                                    Langkah 1
                                </Badge>
                                <h3 className="text-sm font-semibold">
                                    Isi Buku Tamu atau Ajukan Online
                                </h3>
                                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                    Siapkan nomor WhatsApp aktif Anda untuk
                                    registrasi kunjungan langsung (perorangan atau
                                    kelompok) maupun pengajuan layanan daring.
                                </p>
                            </div>
                            <div className="rounded-xl border bg-card p-4">
                                <Badge className="mb-2 bg-mayura-teal text-white">
                                    Langkah 2
                                </Badge>
                                <h3 className="text-sm font-semibold">
                                    Pantau Antrean atau Progres Tiket
                                </h3>
                                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                    Tamu lobi akan dipanggil sesuai nomor
                                    antrean pada Display Antrean. Permohonan
                                    tiket dapat dipantau via fitur Lacak Tiket
                                    menggunakan 4 digit akhir WhatsApp.
                                </p>
                            </div>
                            <div className="rounded-xl border bg-card p-4">
                                <Badge className="mb-2 bg-emerald-600 text-white">
                                    Langkah 3
                                </Badge>
                                <h3 className="text-sm font-semibold">
                                    Terima Layanan &amp; Isi Survei SKM
                                </h3>
                                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                    Setelah pelayanan selesai, unduh dokumen
                                    hasil (jika ada) dan nilai kualitas petugas
                                    serta sarana dan prasarana kami di halaman
                                    Survei Kepuasan.
                                </p>
                            </div>
                        </div>
                    </section>
                </main>

                <footer className="border-t bg-card py-5 text-xs text-muted-foreground">
                    <div className="mx-auto flex max-w-6xl flex-col justify-between gap-3 px-4 sm:flex-row sm:items-center sm:px-6">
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
                                <p className="font-sans text-[11px] text-muted-foreground">
                                    <span className="font-semibold text-mayura-teal dark:text-teal-300">
                                        &ldquo;{appSlogan}&rdquo;
                                    </span>{' '}
                                    · {satkerName} (BPS {satkerCode})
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
