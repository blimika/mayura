import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    BookOpen,
    Building2,
    CheckCircle2,
    Download,
    Eye,
    FileText,
    Globe,
    HelpCircle,
    Lightbulb,
    Presentation,
    Search,
    Shield,
    ShieldCheck,
    UserCheck,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { dashboard, home } from '@/routes';
import { pdf as guidePdf } from '@/routes/guide';
import {
    index as presentationIndex,
    pdf as presentationPdf,
    pptx as presentationPptx,
} from '@/routes/presentation';
import type { PublicSatkerInfo } from '@/types';

type GuideSection = {
    code: string;
    title: string;
    menu: string;
    purpose: string;
    steps: string[];
    tips?: string;
};

type GuideModule = {
    id: 'admin' | 'operator' | 'viewer' | 'public';
    role: string;
    badge: string;
    accent: 'navy' | 'teal' | 'gold' | 'orange';
    intro: string;
    sections: GuideSection[];
};

type GuidePayload = {
    meta: {
        title: string;
        subtitle: string;
        app_name: string;
        satker_name: string;
        satker_code: string;
        version: string;
        base_url: string;
    };
    overview: {
        summary: string;
        roles: Array<{
            key: string;
            name: string;
            tagline: string;
            color: string;
            summary: string;
        }>;
        shortcuts: Array<{
            label: string;
            path: string;
            description: string;
        }>;
    };
    modules: GuideModule[];
    permission_matrix: Array<{
        feature: string;
        admin: string;
        operator: string;
        viewer: string;
    }>;
    faqs: Array<{
        q: string;
        a: string;
    }>;
};

type Props = {
    guide: GuidePayload;
    isPublicOnly?: boolean;
    satker?: PublicSatkerInfo | null;
};

type TabKey = 'overview' | 'admin' | 'operator' | 'viewer' | 'public' | 'rbac';

const ACCENT_STYLES: Record<
    string,
    { border: string; bg: string; badge: string; text: string }
> = {
    navy: {
        border: 'border-mayura-navy/30 dark:border-blue-800',
        bg: 'bg-slate-50/80 dark:bg-slate-900/40',
        badge: 'bg-mayura-navy text-white',
        text: 'text-mayura-navy dark:text-blue-200',
    },
    teal: {
        border: 'border-mayura-teal/40 dark:border-teal-800',
        bg: 'bg-teal-50/50 dark:bg-teal-950/25',
        badge: 'bg-mayura-teal text-white',
        text: 'text-mayura-teal dark:text-teal-300',
    },
    gold: {
        border: 'border-amber-400/50 dark:border-amber-800',
        bg: 'bg-amber-50/50 dark:bg-amber-950/25',
        badge: 'bg-amber-600 text-white',
        text: 'text-amber-700 dark:text-amber-300',
    },
    orange: {
        border: 'border-orange-400/50 dark:border-orange-800',
        bg: 'bg-orange-50/50 dark:bg-orange-950/25',
        badge: 'bg-mayura-orange text-white',
        text: 'text-mayura-orange dark:text-orange-300',
    },
};

export default function UserGuideIndex({
    guide,
    isPublicOnly = false,
    satker,
}: Props) {
    const { auth } = usePage().props;
    const [activeTab, setActiveTab] = useState<TabKey>(
        isPublicOnly ? 'public' : 'overview',
    );
    const [searchQuery, setSearchQuery] = useState('');

    const normalizedSearch = searchQuery.trim().toLowerCase();

    const searchResults = useMemo(() => {
        if (!normalizedSearch) {
            return null;
        }

        const matchedSections = guide.modules.flatMap((mod) =>
            mod.sections
                .filter(
                    (sec) =>
                        sec.title.toLowerCase().includes(normalizedSearch) ||
                        sec.menu.toLowerCase().includes(normalizedSearch) ||
                        sec.purpose.toLowerCase().includes(normalizedSearch) ||
                        sec.steps.some((s) =>
                            s.toLowerCase().includes(normalizedSearch),
                        ) ||
                        (sec.tips ?? '')
                            .toLowerCase()
                            .includes(normalizedSearch),
                )
                .map((sec) => ({ module: mod, section: sec })),
        );

        const matchedFaqs = guide.faqs.filter(
            (faq) =>
                faq.q.toLowerCase().includes(normalizedSearch) ||
                faq.a.toLowerCase().includes(normalizedSearch),
        );

        return { matchedSections, matchedFaqs };
    }, [guide, normalizedSearch]);

    const activeModule = guide.modules.find((m) => m.id === activeTab) ?? null;

    const tabs: Array<{ key: TabKey; label: string; icon: typeof BookOpen }> = [
        { key: 'overview', label: 'Ringkasan', icon: BookOpen },
        { key: 'admin', label: 'Modul Admin', icon: Shield },
        { key: 'operator', label: 'Modul Operator', icon: UserCheck },
        { key: 'viewer', label: 'Modul Viewer', icon: Eye },
        { key: 'public', label: 'Portal Pengunjung', icon: Globe },
        { key: 'rbac', label: 'Hak Akses & FAQ', icon: HelpCircle },
    ];

    const renderSectionCard = (section: GuideSection, accent: string) => {
        const style = ACCENT_STYLES[accent] ?? ACCENT_STYLES.teal;

        return (
            <Card key={section.code} className="overflow-hidden shadow-xs">
                <CardHeader className="border-b bg-muted/20 pb-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge className={`font-mono text-xs ${style.badge}`}>
                            {section.code}
                        </Badge>
                        <CardTitle className="text-base font-bold text-mayura-navy dark:text-white">
                            {section.title}
                        </CardTitle>
                    </div>
                    <CardDescription className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded bg-muted px-2 py-0.5 font-mono font-medium text-foreground">
                            Menu: {section.menu}
                        </span>
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 pt-4 text-sm">
                    <p className="text-muted-foreground">{section.purpose}</p>

                    <ol className="space-y-2.5">
                        {section.steps.map((step, index) => (
                            <li
                                key={index}
                                className="flex items-start gap-3 leading-relaxed"
                            >
                                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-mayura-teal/15 font-mono text-xs font-bold text-mayura-teal">
                                    {index + 1}
                                </span>
                                <span className="text-foreground">{step}</span>
                            </li>
                        ))}
                    </ol>

                    {section.tips && (
                        <div className="flex items-start gap-2.5 rounded-lg border border-amber-300/60 bg-amber-50/60 p-3 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                            <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                            <div>
                                <strong className="font-semibold">
                                    Tips Praktis:{' '}
                                </strong>
                                {section.tips}
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
        );
    };

    return (
        <>
            <Head title={guide.meta.title} />

            <div className="flex min-h-screen flex-col bg-background text-foreground">
                <div className="h-1.5 w-full bg-gradient-to-r from-mayura-navy via-mayura-teal to-mayura-gold" />

                {/* Top Navigation Header */}
                <header className="sticky top-0 z-20 border-b bg-mayura-navy text-white shadow-sm">
                    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
                        <div className="flex items-center gap-3">
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-mayura-teal text-white ring-1 ring-white/25">
                                <BookOpen className="size-5" />
                            </div>
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-bold tracking-tight sm:text-base">
                                        {guide.meta.title}
                                    </span>
                                    <Badge className="border-mayura-gold/40 bg-mayura-gold/20 font-mono text-[10px] text-amber-200">
                                        {guide.meta.version}
                                    </Badge>
                                </div>
                                <p className="text-xs text-teal-200">
                                    {guide.meta.satker_name} (
                                    {guide.meta.satker_code})
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                size="sm"
                                variant="ghost"
                                className="text-slate-100 hover:bg-white/10 hover:text-white"
                                asChild
                            >
                                <Link href={auth.user ? dashboard() : home()}>
                                    <ArrowLeft className="mr-1.5 size-3.5" />
                                    {auth.user ? 'Dashboard' : 'Portal Utama'}
                                </Link>
                            </Button>
                            {!isPublicOnly && (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                                    asChild
                                >
                                    <Link href={presentationIndex()}>
                                        <Presentation className="mr-1.5 size-3.5 text-amber-300" />
                                        Materi Presentasi
                                    </Link>
                                </Button>
                            )}
                            <Button
                                size="sm"
                                className="bg-mayura-teal text-white hover:bg-teal-600"
                                asChild
                            >
                                <a
                                    href={guidePdf.url({
                                        query: {
                                            module: isPublicOnly
                                                ? 'public'
                                                : 'all',
                                            download: 1,
                                        },
                                    })}
                                    data-test={
                                        isPublicOnly
                                            ? 'download-public-guide-pdf'
                                            : 'download-full-guide-pdf'
                                    }
                                >
                                    <Download className="mr-1.5 size-3.5" />
                                    {isPublicOnly
                                        ? 'Unduh PDF Panduan'
                                        : 'Unduh PDF Lengkap'}
                                </a>
                            </Button>
                        </div>
                    </div>
                </header>

                <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
                    {/* Hero & Quick Downloads */}
                    <section className="rounded-2xl border bg-gradient-to-br from-slate-50 via-white to-teal-50/40 p-5 shadow-xs sm:p-7 dark:from-slate-900 dark:via-slate-900 dark:to-teal-950/20">
                        <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
                            <div className="space-y-3 lg:col-span-7">
                                <Badge className="bg-mayura-teal/15 text-mayura-teal hover:bg-mayura-teal/20">
                                    {isPublicOnly
                                        ? 'Portal Pengunjung · Panduan Layanan Publik Tanpa Login'
                                        : 'Dokumentasi Resmi · Admin · Operator · Viewer · Pengunjung'}
                                </Badge>
                                <h1 className="text-2xl font-extrabold tracking-tight text-mayura-navy sm:text-3xl dark:text-white">
                                    {guide.meta.title}
                                </h1>
                                <p className="text-sm leading-relaxed text-muted-foreground">
                                    {guide.overview.summary}
                                </p>

                                <div className="relative pt-1">
                                    <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                        value={searchQuery}
                                        onChange={(e) =>
                                            setSearchQuery(e.target.value)
                                        }
                                        placeholder={
                                            isPublicOnly
                                                ? 'Cari panduan (misal: Buku Tamu, Jam Layanan, Lacak, Edit SKM, SKD, Instansi)...'
                                                : 'Cari topik panduan (misal: Jam Layanan, Hari Libur, SKM, SKD, TTD, Lupa Sandi, QR)...'
                                        }
                                        className="h-10 bg-background pl-10"
                                        data-test="guide-search-input"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2.5 rounded-xl border bg-card p-4 lg:col-span-5">
                                <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                    <FileText className="size-4 text-mayura-teal" />
                                    <span>
                                        {isPublicOnly
                                            ? 'Unduh Panduan Pengunjung (PDF)'
                                            : 'Unduh Versi PDF & Presentasi'}
                                    </span>
                                </div>
                                {isPublicOnly ? (
                                    <div className="space-y-2.5">
                                        <p className="text-xs leading-relaxed text-muted-foreground">
                                            Simpan atau cetak panduan layanan
                                            publik (Buku Tamu Digital,
                                            Permintaan Online, Lacak Tiket, dan
                                            Survei SKM/SKD) dalam format PDF.
                                        </p>
                                        <div className="grid grid-cols-2 gap-2">
                                            <Button
                                                size="sm"
                                                className="justify-center bg-mayura-navy text-xs text-white hover:bg-mayura-navy/90 dark:bg-mayura-teal"
                                                asChild
                                            >
                                                <a
                                                    href={guidePdf.url({
                                                        query: {
                                                            module: 'public',
                                                            download: 1,
                                                        },
                                                    })}
                                                >
                                                    <Download className="mr-1.5 size-3.5" />
                                                    Unduh PDF
                                                </a>
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="justify-center text-xs"
                                                asChild
                                            >
                                                <a
                                                    href={guidePdf.url({
                                                        query: {
                                                            module: 'public',
                                                        },
                                                    })}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                >
                                                    <Eye className="mr-1.5 size-3.5" />
                                                    Pratinjau PDF
                                                </a>
                                            </Button>
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                        <div className="grid grid-cols-2 gap-2">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="justify-start text-xs"
                                                asChild
                                            >
                                                <a
                                                    href={guidePdf.url({
                                                        query: {
                                                            module: 'all',
                                                            download: 1,
                                                        },
                                                    })}
                                                >
                                                    <Download className="mr-1.5 size-3.5 text-mayura-navy dark:text-teal-300" />
                                                    PDF Lengkap
                                                </a>
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="justify-start text-xs"
                                                asChild
                                            >
                                                <a
                                                    href={guidePdf.url({
                                                        query: {
                                                            module: 'admin',
                                                            download: 1,
                                                        },
                                                    })}
                                                >
                                                    <Shield className="mr-1.5 size-3.5 text-mayura-navy dark:text-blue-300" />
                                                    PDF Admin
                                                </a>
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="justify-start text-xs"
                                                asChild
                                            >
                                                <a
                                                    href={guidePdf.url({
                                                        query: {
                                                            module: 'operator',
                                                            download: 1,
                                                        },
                                                    })}
                                                >
                                                    <UserCheck className="mr-1.5 size-3.5 text-mayura-teal" />
                                                    PDF Operator
                                                </a>
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="justify-start text-xs"
                                                asChild
                                            >
                                                <a
                                                    href={guidePdf.url({
                                                        query: {
                                                            module: 'viewer',
                                                            download: 1,
                                                        },
                                                    })}
                                                >
                                                    <Eye className="mr-1.5 size-3.5 text-amber-600" />
                                                    PDF Viewer
                                                </a>
                                            </Button>
                                        </div>
                                        <div className="grid grid-cols-3 gap-2 border-t pt-2">
                                            <Button
                                                size="sm"
                                                variant="secondary"
                                                className="justify-start text-xs"
                                                asChild
                                            >
                                                <Link
                                                    href={presentationIndex()}
                                                >
                                                    <Presentation className="mr-1.5 size-3.5 text-indigo-600" />
                                                    Slide Web
                                                </Link>
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="justify-start text-xs"
                                                asChild
                                            >
                                                <a
                                                    href={presentationPptx.url()}
                                                    data-test="guide-download-pptx"
                                                >
                                                    <Download className="mr-1.5 size-3.5 text-amber-600" />
                                                    PPTX Slide
                                                </a>
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="justify-start text-xs"
                                                asChild
                                            >
                                                <a
                                                    href={presentationPdf.url({
                                                        query: { download: 1 },
                                                    })}
                                                >
                                                    <Download className="mr-1.5 size-3.5 text-indigo-600" />
                                                    PDF Slide
                                                </a>
                                            </Button>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    </section>

                    {/* Search Results View OR Tabbed Content */}
                    {searchResults ? (
                        <section className="space-y-4">
                            <div className="flex items-center justify-between">
                                <h2 className="text-lg font-bold text-mayura-navy dark:text-white">
                                    Hasil Pencarian untuk &ldquo;{searchQuery}
                                    &rdquo; (
                                    {searchResults.matchedSections.length +
                                        searchResults.matchedFaqs.length}
                                    )
                                </h2>
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setSearchQuery('')}
                                >
                                    Reset Pencarian
                                </Button>
                            </div>

                            {searchResults.matchedSections.length === 0 &&
                            searchResults.matchedFaqs.length === 0 ? (
                                <Card>
                                    <CardContent className="py-10 text-center text-sm text-muted-foreground">
                                        Tidak ditemukan topik yang cocok. Coba
                                        kata kunci lain seperti{' '}
                                        <strong>SKD</strong>,{' '}
                                        <strong>SLA</strong>,{' '}
                                        <strong>Antrean</strong>, atau{' '}
                                        <strong>PDF</strong>.
                                    </CardContent>
                                </Card>
                            ) : (
                                <div className="space-y-4">
                                    {searchResults.matchedSections.map(
                                        ({ module, section }) => (
                                            <div
                                                key={`${module.id}-${section.code}`}
                                                className="space-y-1.5"
                                            >
                                                <Badge
                                                    variant="outline"
                                                    className="text-xs"
                                                >
                                                    {module.role}
                                                </Badge>
                                                {renderSectionCard(
                                                    section,
                                                    module.accent,
                                                )}
                                            </div>
                                        ),
                                    )}

                                    {searchResults.matchedFaqs.map(
                                        (faq, idx) => (
                                            <Card key={`faq-${idx}`}>
                                                <CardHeader className="pb-2">
                                                    <CardTitle className="text-sm font-bold text-mayura-navy dark:text-white">
                                                        FAQ: {faq.q}
                                                    </CardTitle>
                                                </CardHeader>
                                                <CardContent className="text-sm text-muted-foreground">
                                                    {faq.a}
                                                </CardContent>
                                            </Card>
                                        ),
                                    )}
                                </div>
                            )}
                        </section>
                    ) : (
                        <>
                            {/* Role Tabs (only when logged in) */}
                            {!isPublicOnly && (
                                <div
                                    className="flex flex-wrap gap-2 border-b pb-3"
                                    role="tablist"
                                >
                                    {tabs.map((tab) => {
                                        const Icon = tab.icon;
                                        const isActive = activeTab === tab.key;
                                        return (
                                            <Button
                                                key={tab.key}
                                                type="button"
                                                size="sm"
                                                variant={
                                                    isActive
                                                        ? 'default'
                                                        : 'outline'
                                                }
                                                className={
                                                    isActive
                                                        ? 'bg-mayura-navy text-white hover:bg-mayura-navy/90 dark:bg-mayura-teal'
                                                        : ''
                                                }
                                                onClick={() =>
                                                    setActiveTab(tab.key)
                                                }
                                                data-test={`guide-tab-${tab.key}`}
                                            >
                                                <Icon className="mr-1.5 size-4" />
                                                {tab.label}
                                            </Button>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Overview Tab */}
                            {activeTab === 'overview' && (
                                <section className="space-y-6">
                                    <div className="grid gap-4 md:grid-cols-2">
                                        {guide.overview.roles.map((role) => {
                                            const style =
                                                ACCENT_STYLES[role.color] ??
                                                ACCENT_STYLES.teal;
                                            return (
                                                <Card
                                                    key={role.key}
                                                    className={`border-2 transition hover:shadow-sm ${style.border}`}
                                                >
                                                    <CardHeader className="pb-2">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <CardTitle className="text-base font-bold text-mayura-navy dark:text-white">
                                                                {role.name}
                                                            </CardTitle>
                                                            <Badge
                                                                className={
                                                                    style.badge
                                                                }
                                                            >
                                                                {role.key.toUpperCase()}
                                                            </Badge>
                                                        </div>
                                                        <CardDescription className="text-xs font-medium">
                                                            {role.tagline}
                                                        </CardDescription>
                                                    </CardHeader>
                                                    <CardContent className="space-y-3">
                                                        <p className="text-sm text-muted-foreground">
                                                            {role.summary}
                                                        </p>
                                                        <div className="flex flex-wrap gap-2">
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                onClick={() =>
                                                                    setActiveTab(
                                                                        role.key as TabKey,
                                                                    )
                                                                }
                                                            >
                                                                Baca Panduan{' '}
                                                                {role.key ===
                                                                'public'
                                                                    ? 'Pengunjung'
                                                                    : role.key.toUpperCase()}
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                asChild
                                                            >
                                                                <a
                                                                    href={guidePdf.url(
                                                                        {
                                                                            query: {
                                                                                module: role.key,
                                                                                download: 1,
                                                                            },
                                                                        },
                                                                    )}
                                                                >
                                                                    <Download className="mr-1 size-3.5" />
                                                                    PDF
                                                                </a>
                                                            </Button>
                                                        </div>
                                                    </CardContent>
                                                </Card>
                                            );
                                        })}
                                    </div>

                                    <Card>
                                        <CardHeader>
                                            <CardTitle className="flex items-center gap-2 text-base">
                                                <Globe className="size-5 text-mayura-teal" />
                                                <span>
                                                    Tautan Cepat Portal Publik
                                                    (Tanpa Login)
                                                </span>
                                            </CardTitle>
                                            <CardDescription>
                                                Alamat ringkas yang dapat
                                                dibagikan kepada pengunjung atau
                                                dipasang sebagai QR Code di
                                                ruang pelayanan.
                                            </CardDescription>
                                        </CardHeader>
                                        <CardContent>
                                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                                {guide.overview.shortcuts.map(
                                                    (shortcut) => (
                                                        <Link
                                                            key={shortcut.path}
                                                            href={shortcut.path}
                                                            className="rounded-xl border bg-muted/20 p-3.5 transition hover:border-mayura-teal/60 hover:bg-teal-50/30 dark:hover:bg-teal-950/20"
                                                        >
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span className="text-sm font-semibold text-foreground">
                                                                    {
                                                                        shortcut.label
                                                                    }
                                                                </span>
                                                                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-mayura-teal">
                                                                    {
                                                                        shortcut.path
                                                                    }
                                                                </code>
                                                            </div>
                                                            <p className="mt-1.5 text-xs text-muted-foreground">
                                                                {
                                                                    shortcut.description
                                                                }
                                                            </p>
                                                        </Link>
                                                    ),
                                                )}
                                            </div>
                                        </CardContent>
                                    </Card>
                                </section>
                            )}

                            {/* Specific Module Tabs (Admin / Operator / Viewer / Public) */}
                            {activeModule && (
                                <section className="space-y-5">
                                    <div
                                        className={`flex flex-col justify-between gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center ${(ACCENT_STYLES[activeModule.accent] ?? ACCENT_STYLES.teal).border} ${(ACCENT_STYLES[activeModule.accent] ?? ACCENT_STYLES.teal).bg}`}
                                    >
                                        <div className="space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h2 className="text-xl font-bold text-mayura-navy dark:text-white">
                                                    {activeModule.role}
                                                </h2>
                                                <Badge
                                                    className={
                                                        (
                                                            ACCENT_STYLES[
                                                                activeModule
                                                                    .accent
                                                            ] ??
                                                            ACCENT_STYLES.teal
                                                        ).badge
                                                    }
                                                >
                                                    {activeModule.badge}
                                                </Badge>
                                            </div>
                                            <p className="text-sm text-muted-foreground">
                                                {activeModule.intro}
                                            </p>
                                        </div>
                                        <div className="flex shrink-0 flex-wrap gap-2">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                asChild
                                            >
                                                <a
                                                    href={guidePdf.url({
                                                        query: {
                                                            module: activeModule.id,
                                                        },
                                                    })}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                >
                                                    <Eye className="mr-1.5 size-3.5" />
                                                    Pratinjau PDF
                                                </a>
                                            </Button>
                                            <Button
                                                size="sm"
                                                className="bg-mayura-navy text-white hover:bg-mayura-navy/90 dark:bg-mayura-teal"
                                                asChild
                                            >
                                                <a
                                                    href={guidePdf.url({
                                                        query: {
                                                            module: activeModule.id,
                                                            download: 1,
                                                        },
                                                    })}
                                                >
                                                    <Download className="mr-1.5 size-3.5" />
                                                    Unduh PDF{' '}
                                                    {activeModule.role}
                                                </a>
                                            </Button>
                                        </div>
                                    </div>

                                    <div className="space-y-4">
                                        {activeModule.sections.map((section) =>
                                            renderSectionCard(
                                                section,
                                                activeModule.accent,
                                            ),
                                        )}
                                    </div>

                                    {isPublicOnly && (
                                        <div className="space-y-6 pt-2">
                                            <Card>
                                                <CardHeader>
                                                    <CardTitle className="flex items-center gap-2 text-base">
                                                        <Globe className="size-5 text-mayura-teal" />
                                                        <span>
                                                            Tautan Cepat Portal
                                                            Publik (Tanpa Login)
                                                        </span>
                                                    </CardTitle>
                                                    <CardDescription>
                                                        Akses langsung layanan
                                                        publik BPS tanpa perlu
                                                        membuat akun.
                                                    </CardDescription>
                                                </CardHeader>
                                                <CardContent>
                                                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                                        {guide.overview.shortcuts.map(
                                                            (shortcut) => (
                                                                <Link
                                                                    key={
                                                                        shortcut.path
                                                                    }
                                                                    href={
                                                                        shortcut.path
                                                                    }
                                                                    className="rounded-xl border bg-muted/20 p-3.5 transition hover:border-mayura-teal/60 hover:bg-teal-50/30 dark:hover:bg-teal-950/20"
                                                                >
                                                                    <div className="flex items-center justify-between gap-2">
                                                                        <span className="text-sm font-semibold text-foreground">
                                                                            {
                                                                                shortcut.label
                                                                            }
                                                                        </span>
                                                                        <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-mayura-teal">
                                                                            {
                                                                                shortcut.path
                                                                            }
                                                                        </code>
                                                                    </div>
                                                                    <p className="mt-1.5 text-xs text-muted-foreground">
                                                                        {
                                                                            shortcut.description
                                                                        }
                                                                    </p>
                                                                </Link>
                                                            ),
                                                        )}
                                                    </div>
                                                </CardContent>
                                            </Card>

                                            {guide.faqs.length > 0 && (
                                                <Card>
                                                    <CardHeader>
                                                        <CardTitle className="flex items-center gap-2 text-base">
                                                            <HelpCircle className="size-5 text-amber-600" />
                                                            <span>
                                                                Pertanyaan yang
                                                                Sering Diajukan
                                                                (FAQ Pengunjung)
                                                            </span>
                                                        </CardTitle>
                                                    </CardHeader>
                                                    <CardContent className="space-y-3">
                                                        {guide.faqs.map(
                                                            (faq, idx) => (
                                                                <div
                                                                    key={idx}
                                                                    className="rounded-xl border bg-muted/20 p-4"
                                                                >
                                                                    <div className="flex items-start gap-2 font-semibold text-mayura-navy dark:text-white">
                                                                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-mayura-teal" />
                                                                        <span>
                                                                            {
                                                                                faq.q
                                                                            }
                                                                        </span>
                                                                    </div>
                                                                    <p className="mt-1.5 pl-6 text-sm leading-relaxed text-muted-foreground">
                                                                        {faq.a}
                                                                    </p>
                                                                </div>
                                                            ),
                                                        )}
                                                    </CardContent>
                                                </Card>
                                            )}
                                        </div>
                                    )}
                                </section>
                            )}

                            {/* RBAC Matrix & FAQ Tab */}
                            {activeTab === 'rbac' && (
                                <section className="space-y-6">
                                    <Card>
                                        <CardHeader>
                                            <CardTitle className="flex items-center gap-2 text-base">
                                                <ShieldCheck className="size-5 text-mayura-teal" />
                                                <span>
                                                    Matriks Hak Akses per Peran
                                                    (RBAC)
                                                </span>
                                            </CardTitle>
                                            <CardDescription>
                                                Ringkasan perbedaan kewenangan
                                                antara peran Admin, Operator,
                                                dan Viewer.
                                            </CardDescription>
                                        </CardHeader>
                                        <CardContent className="p-0">
                                            <div className="overflow-x-auto">
                                                <table className="w-full text-sm">
                                                    <thead>
                                                        <tr className="border-y bg-muted/40 text-left text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                                                            <th className="px-4 py-3">
                                                                Modul / Fitur
                                                            </th>
                                                            <th className="px-4 py-3">
                                                                Admin
                                                            </th>
                                                            <th className="px-4 py-3">
                                                                Operator
                                                            </th>
                                                            <th className="px-4 py-3">
                                                                Viewer
                                                            </th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y">
                                                        {guide.permission_matrix.map(
                                                            (row, idx) => (
                                                                <tr
                                                                    key={idx}
                                                                    className="hover:bg-muted/20"
                                                                >
                                                                    <td className="px-4 py-3 font-medium">
                                                                        {
                                                                            row.feature
                                                                        }
                                                                    </td>
                                                                    <td className="px-4 py-3">
                                                                        <Badge
                                                                            variant="outline"
                                                                            className="border-mayura-navy/30 bg-slate-50 text-mayura-navy dark:bg-slate-900 dark:text-blue-200"
                                                                        >
                                                                            {
                                                                                row.admin
                                                                            }
                                                                        </Badge>
                                                                    </td>
                                                                    <td className="px-4 py-3">
                                                                        <Badge
                                                                            variant="outline"
                                                                            className={
                                                                                row.operator ===
                                                                                'Tidak Ada'
                                                                                    ? 'text-muted-foreground'
                                                                                    : 'border-mayura-teal/40 bg-teal-50/70 text-mayura-teal dark:bg-teal-950/30'
                                                                            }
                                                                        >
                                                                            {
                                                                                row.operator
                                                                            }
                                                                        </Badge>
                                                                    </td>
                                                                    <td className="px-4 py-3">
                                                                        <Badge
                                                                            variant="outline"
                                                                            className={
                                                                                row.viewer ===
                                                                                'Tidak Ada'
                                                                                    ? 'text-muted-foreground'
                                                                                    : 'border-amber-400/50 bg-amber-50/70 text-amber-800 dark:bg-amber-950/30 dark:text-amber-200'
                                                                            }
                                                                        >
                                                                            {
                                                                                row.viewer
                                                                            }
                                                                        </Badge>
                                                                    </td>
                                                                </tr>
                                                            ),
                                                        )}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </CardContent>
                                    </Card>

                                    <Card>
                                        <CardHeader>
                                            <CardTitle className="flex items-center gap-2 text-base">
                                                <HelpCircle className="size-5 text-amber-600" />
                                                <span>
                                                    Pertanyaan yang Sering
                                                    Diajukan (FAQ)
                                                </span>
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="space-y-3">
                                            {guide.faqs.map((faq, idx) => (
                                                <div
                                                    key={idx}
                                                    className="rounded-xl border bg-muted/20 p-4"
                                                >
                                                    <div className="flex items-start gap-2 font-semibold text-mayura-navy dark:text-white">
                                                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-mayura-teal" />
                                                        <span>{faq.q}</span>
                                                    </div>
                                                    <p className="mt-1.5 pl-6 text-sm leading-relaxed text-muted-foreground">
                                                        {faq.a}
                                                    </p>
                                                </div>
                                            ))}
                                        </CardContent>
                                    </Card>
                                </section>
                            )}
                        </>
                    )}
                </main>

                <footer className="border-t bg-muted/20 py-4 text-center text-xs text-muted-foreground">
                    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
                        <span className="inline-flex items-center gap-1.5">
                            <Building2 className="size-3.5 text-mayura-teal" />
                            {guide.meta.satker_name} ({guide.meta.satker_code})
                            {satker?.bps_website_url && (
                                <>
                                    {' · '}
                                    <a
                                        href={satker.bps_website_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-mayura-teal hover:underline"
                                    >
                                        {satker.bps_website_url}
                                    </a>
                                </>
                            )}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                            <Users className="size-3.5" />
                            Pedoman Penggunaan {guide.meta.app_name}
                        </span>
                    </div>
                </footer>
            </div>
        </>
    );
}
