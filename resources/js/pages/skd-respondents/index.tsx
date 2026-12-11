import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    BookOpenCheck,
    ClipboardCheck,
    Download,
    ExternalLink,
    Globe,
    Loader2,
    Mail,
    Phone,
    Search,
    Send,
    Settings,
    Shuffle,
    Ticket,
    Trash2,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import { PaginationBar } from '@/components/pagination-bar';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
import { edit as masterSettingsEdit } from '@/routes/master-settings';
import {
    sendSkd as sendRequestSkd,
    show as showRequest,
} from '@/routes/requests';
import skdRespondents, {
    index,
    randomCandidates,
    sendBatch,
    unflag,
} from '@/routes/skd-respondents';
import { show as showVisitor } from '@/routes/visitors';
import { sendSkd as sendVisitSkd } from '@/routes/visits';
import type { PaginatedData } from '@/types';

type SkdSource = 'VISIT' | 'SERVICE_REQUEST';

type SkdRespondentItem = {
    key: string;
    source: SkdSource;
    source_label: string;
    id: number;
    reference_code: string;
    visitor_id: number;
    visitor_name: string;
    institution_name: string | null;
    phone_wa: string;
    email: string | null;
    service_name: string;
    completed_at: string | null;
    skd_sent_at: string | null;
    skd_sent_count: number;
    flagged_by_name: string | null;
    satker: {
        id: number;
        code: string;
        name: string;
    } | null;
};

type SkdCandidateItem = {
    source: SkdSource;
    source_label: string;
    id: number;
    reference_code: string;
    visitor_name: string;
    institution_name: string | null;
    phone_wa: string;
    email: string | null;
    service_name: string;
    completed_at: string | null;
    satker_name: string | null;
};

type Props = {
    respondents: PaginatedData<SkdRespondentItem>;
    stats: {
        totalRespondents: number;
        fromVisits: number;
        fromRequests: number;
        eligibleUnflagged: number;
    };
    filters: {
        search: string;
        source: string;
        date_from: string;
        date_to: string;
    };
    skdConfig: {
        configured: boolean;
        skd_survey_url: string | null;
        bps_website_url: string | null;
    };
    can: {
        manage: boolean;
        configure_settings: boolean;
    };
};

function formatDateTime(value: string | null | undefined): string {
    if (!value) {
        return '—';
    }

    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        return value;
    }

    return new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    }).format(parsed);
}

export default function SkdRespondentsIndex({
    respondents,
    stats,
    filters,
    skdConfig,
    can,
}: Props) {
    const [search, setSearch] = useState(filters.search);
    const [sourceFilter, setSourceFilter] = useState(filters.source || 'ALL');
    const [dateFrom, setDateFrom] = useState(filters.date_from);
    const [dateTo, setDateTo] = useState(filters.date_to);

    const [resendingKey, setResendingKey] = useState<string | null>(null);
    const [unflagTarget, setUnflagTarget] = useState<SkdRespondentItem | null>(
        null,
    );

    // Random Picker Dialog state
    const [randomOpen, setRandomOpen] = useState(false);
    const [randomCount, setRandomCount] = useState('5');
    const [randomSource, setRandomSource] = useState<string>('ALL');
    const [randomDateFrom, setRandomDateFrom] = useState('');
    const [randomDateTo, setRandomDateTo] = useState('');
    const [loadingRandom, setLoadingRandom] = useState(false);
    const [candidates, setCandidates] = useState<SkdCandidateItem[]>([]);
    const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
    const [hasPicked, setHasPicked] = useState(false);
    const [sendingBatch, setSendingBatch] = useState(false);

    const buildQueryParams = (
        overrides: Partial<{
            search: string;
            source: string;
            date_from: string;
            date_to: string;
        }> = {},
    ) => {
        const nextSearch = overrides.search ?? search;
        const nextSource = overrides.source ?? sourceFilter;
        const nextDateFrom = overrides.date_from ?? dateFrom;
        const nextDateTo = overrides.date_to ?? dateTo;

        return {
            ...(nextSearch.trim() ? { search: nextSearch.trim() } : {}),
            ...(nextSource && nextSource !== 'ALL'
                ? { source: nextSource }
                : {}),
            ...(nextDateFrom ? { date_from: nextDateFrom } : {}),
            ...(nextDateTo ? { date_to: nextDateTo } : {}),
        };
    };

    const applyFilters = (
        overrides: Partial<{
            search: string;
            source: string;
            date_from: string;
            date_to: string;
        }> = {},
    ) => {
        router.get(
            index.url({
                query: buildQueryParams(overrides),
            }),
            {},
            { preserveState: true, replace: true },
        );
    };

    const handleResetFilters = () => {
        setSearch('');
        setSourceFilter('ALL');
        setDateFrom('');
        setDateTo('');
        router.get(index.url(), {}, { preserveState: true, replace: true });
    };

    const handleResendSkd = (item: SkdRespondentItem) => {
        setResendingKey(item.key);
        const url =
            item.source === 'VISIT'
                ? sendVisitSkd.url(item.id)
                : sendRequestSkd.url(item.id);

        router.post(
            url,
            {},
            {
                preserveScroll: true,
                onError: (errors) => {
                    const first = Object.values(errors)[0];
                    if (first) toast.error(first);
                },
                onFinish: () => setResendingKey(null),
            },
        );
    };

    const fetchRandomCandidates = async () => {
        setLoadingRandom(true);
        try {
            const url = randomCandidates.url({
                query: {
                    count: Math.max(
                        1,
                        Math.min(30, Number.parseInt(randomCount, 10) || 5),
                    ),
                    source: randomSource,
                    ...(randomDateFrom ? { date_from: randomDateFrom } : {}),
                    ...(randomDateTo ? { date_to: randomDateTo } : {}),
                },
            });

            const res = await fetch(url, {
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                },
            });
            if (!res.ok) {
                toast.error('Gagal mengambil kandidat responden SKD acak.');
                return;
            }
            const data = (await res.json()) as {
                candidates: SkdCandidateItem[];
            };
            const picked = data.candidates ?? [];
            setCandidates(picked);
            setSelectedKeys(picked.map((c) => `${c.source}-${c.id}`));
            setHasPicked(true);
        } catch {
            toast.error('Terjadi kesalahan saat mengacak kandidat SKD.');
        } finally {
            setLoadingRandom(false);
        }
    };

    const toggleCandidate = (key: string) => {
        setSelectedKeys((prev) =>
            prev.includes(key)
                ? prev.filter((item) => item !== key)
                : [...prev, key],
        );
    };

    const handleSendBatch = () => {
        const chosen = candidates
            .filter((c) => selectedKeys.includes(`${c.source}-${c.id}`))
            .map((c) => ({ source: c.source, id: c.id }));

        if (chosen.length === 0) {
            toast.error('Pilih minimal satu kandidat untuk dikirimi link SKD.');
            return;
        }

        setSendingBatch(true);
        router.post(
            sendBatch.url(),
            { items: chosen },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setRandomOpen(false);
                    setCandidates([]);
                    setSelectedKeys([]);
                    setHasPicked(false);
                },
                onError: (errors) => {
                    const first = Object.values(errors)[0];
                    if (first) toast.error(first);
                },
                onFinish: () => setSendingBatch(false),
            },
        );
    };

    const exportHref = skdRespondents.export.url({
        query: buildQueryParams(),
    });

    return (
        <>
            <Head title="Responden SKD" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-mayura-navy dark:text-white">
                            <ClipboardCheck className="size-6 text-indigo-600 dark:text-indigo-400" />
                            <span>Responden SKD</span>
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Daftar pengunjung dan pemohon layanan selesai yang
                            telah ditandai sebagai Responden Survei Kebutuhan
                            Data (SKD) BPS dan dikirimkan tautan survei via WA
                            &amp; Email.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {can.manage && (
                            <Button
                                type="button"
                                className="bg-indigo-600 text-white hover:bg-indigo-700"
                                onClick={() => {
                                    setRandomOpen(true);
                                    if (!hasPicked) {
                                        void fetchRandomCandidates();
                                    }
                                }}
                                disabled={!skdConfig.configured}
                                data-test="open-random-skd-btn"
                            >
                                <Shuffle className="mr-1.5 size-4" />
                                Pilih Acak &amp; Kirim SKD
                            </Button>
                        )}
                        <Button variant="outline" asChild>
                            <a href={exportHref} data-test="export-skd-btn">
                                <Download className="mr-1.5 size-4" />
                                Ekspor Excel
                            </a>
                        </Button>
                    </div>
                </div>

                {/* Config Banner */}
                {!skdConfig.configured ? (
                    <Alert
                        variant="destructive"
                        className="border-amber-400/70 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-200"
                        data-test="skd-not-configured-alert"
                    >
                        <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
                        <AlertTitle>Link Survei SKD Belum Diatur</AlertTitle>
                        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                            <span>
                                Silakan masukkan Link Survei SKD dan Link
                                Website Resmi BPS di menu{' '}
                                <strong>Master Data → Settings</strong> sebelum
                                mengirimkan tautan SKD kepada responden.
                            </span>
                            {can.configure_settings && (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    className="border-amber-500/70 bg-white text-amber-950 hover:bg-amber-100 dark:bg-amber-950 dark:text-amber-100"
                                    asChild
                                >
                                    <Link href={masterSettingsEdit()}>
                                        <Settings className="mr-1.5 size-3.5" />
                                        Buka Settings
                                    </Link>
                                </Button>
                            )}
                        </AlertDescription>
                    </Alert>
                ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200/80 bg-indigo-50/40 px-4 py-3 text-xs dark:border-indigo-900 dark:bg-indigo-950/20">
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                            <span className="inline-flex items-center gap-1.5 font-medium text-indigo-900 dark:text-indigo-200">
                                <ExternalLink className="size-3.5 text-indigo-600 dark:text-indigo-400" />
                                Link SKD Aktif:{' '}
                                <a
                                    href={skdConfig.skd_survey_url ?? '#'}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-mono underline hover:text-indigo-700"
                                >
                                    {skdConfig.skd_survey_url}
                                </a>
                            </span>
                            {skdConfig.bps_website_url && (
                                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                                    <Globe className="size-3.5 text-mayura-teal" />
                                    Website BPS:{' '}
                                    <a
                                        href={skdConfig.bps_website_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="font-mono text-mayura-teal hover:underline"
                                    >
                                        {skdConfig.bps_website_url}
                                    </a>
                                </span>
                            )}
                        </div>
                        {can.configure_settings && (
                            <Link
                                href={masterSettingsEdit()}
                                className="inline-flex items-center gap-1 font-medium text-indigo-700 hover:underline dark:text-indigo-300"
                            >
                                <Settings className="size-3.5" />
                                Ubah di Settings
                            </Link>
                        )}
                    </div>
                )}

                {/* KPI Stats */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                                Total Responden SKD
                            </CardTitle>
                            <ClipboardCheck className="size-4 text-indigo-600" />
                        </CardHeader>
                        <CardContent>
                            <div
                                className="font-mono text-2xl font-bold"
                                data-test="stat-total-skd"
                            >
                                {stats.totalRespondents}
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Sudah diflag &amp; dikirim link SKD
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                                Dari Kunjungan Langsung
                            </CardTitle>
                            <BookOpenCheck className="size-4 text-mayura-teal" />
                        </CardHeader>
                        <CardContent>
                            <div className="font-mono text-2xl font-bold text-mayura-teal">
                                {stats.fromVisits}
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Kunjungan selesai terpilih SKD
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                                Dari Tiket Layanan
                            </CardTitle>
                            <Ticket className="size-4 text-mayura-orange" />
                        </CardHeader>
                        <CardContent>
                            <div className="font-mono text-2xl font-bold text-mayura-orange">
                                {stats.fromRequests}
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Permintaan layanan selesai terpilih SKD
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                                Kandidat Belum Diflag
                            </CardTitle>
                            <Users className="size-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="font-mono text-2xl font-bold">
                                {stats.eligibleUnflagged}
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Layanan selesai tersedia untuk dipilih acak
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {/* Filter & Table Card */}
                <Card>
                    <CardHeader className="border-b pb-4">
                        <div className="grid gap-3 md:grid-cols-12">
                            <div className="relative md:col-span-4">
                                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            applyFilters();
                                        }
                                    }}
                                    placeholder="Cari nama, WA, email, instansi, kode..."
                                    className="pl-9"
                                    data-test="skd-search-input"
                                />
                            </div>
                            <div className="md:col-span-3">
                                <Select
                                    value={sourceFilter}
                                    onValueChange={(value) => {
                                        setSourceFilter(value);
                                        applyFilters({ source: value });
                                    }}
                                >
                                    <SelectTrigger data-test="skd-source-filter">
                                        <SelectValue placeholder="Semua Sumber" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ALL">
                                            Semua Sumber Layanan
                                        </SelectItem>
                                        <SelectItem value="VISIT">
                                            Kunjungan Langsung
                                        </SelectItem>
                                        <SelectItem value="SERVICE_REQUEST">
                                            Tiket Layanan
                                        </SelectItem>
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
                                    title="Tanggal Kirim Dari"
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
                                    title="Tanggal Kirim Sampai"
                                />
                            </div>
                            <div className="flex items-center gap-1.5 md:col-span-1">
                                <Button
                                    type="button"
                                    size="sm"
                                    className="w-full"
                                    onClick={() => applyFilters()}
                                >
                                    Cari
                                </Button>
                                {(filters.search ||
                                    filters.source !== 'ALL' ||
                                    filters.date_from ||
                                    filters.date_to) && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        onClick={handleResetFilters}
                                    >
                                        Reset
                                    </Button>
                                )}
                            </div>
                        </div>
                    </CardHeader>

                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b bg-muted/40 text-left text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                                        <th className="px-4 py-3">Responden</th>
                                        <th className="px-4 py-3">
                                            Sumber &amp; Kode
                                        </th>
                                        <th className="px-4 py-3">Layanan</th>
                                        <th className="px-4 py-3">
                                            Pengiriman SKD
                                        </th>
                                        <th className="px-4 py-3 text-right">
                                            Aksi
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {respondents.data.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={5}
                                                className="px-4 py-12 text-center text-muted-foreground"
                                            >
                                                <ClipboardCheck className="mx-auto mb-2 size-8 text-muted-foreground/40" />
                                                <p className="font-medium text-foreground">
                                                    Belum ada responden SKD
                                                    tercatat.
                                                </p>
                                                <p className="mt-1 text-xs">
                                                    Kirim link SKD dari daftar{' '}
                                                    <strong>
                                                        Kunjungan Langsung
                                                    </strong>{' '}
                                                    atau{' '}
                                                    <strong>
                                                        Tiket Layanan
                                                    </strong>{' '}
                                                    yang berstatus Selesai, atau
                                                    gunakan tombol{' '}
                                                    <strong>
                                                        Pilih Acak &amp; Kirim
                                                        SKD
                                                    </strong>{' '}
                                                    di atas.
                                                </p>
                                            </td>
                                        </tr>
                                    ) : (
                                        respondents.data.map((item) => (
                                            <tr
                                                key={item.key}
                                                className="hover:bg-muted/20"
                                                data-test={`skd-row-${item.key}`}
                                            >
                                                <td className="px-4 py-3 align-top">
                                                    <div className="font-semibold text-foreground">
                                                        <Link
                                                            href={showVisitor.url(
                                                                item.visitor_id,
                                                            )}
                                                            className="hover:text-mayura-teal hover:underline"
                                                        >
                                                            {item.visitor_name}
                                                        </Link>
                                                    </div>
                                                    {item.institution_name && (
                                                        <div className="text-xs text-muted-foreground">
                                                            {
                                                                item.institution_name
                                                            }
                                                        </div>
                                                    )}
                                                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                                                        {item.phone_wa && (
                                                            <span className="inline-flex items-center gap-1 font-mono">
                                                                <Phone className="size-3 text-mayura-teal" />
                                                                {item.phone_wa}
                                                            </span>
                                                        )}
                                                        {item.email && (
                                                            <span className="inline-flex items-center gap-1">
                                                                <Mail className="size-3 text-indigo-500" />
                                                                {item.email}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>

                                                <td className="px-4 py-3 align-top">
                                                    <Badge
                                                        variant="outline"
                                                        className={
                                                            item.source ===
                                                            'VISIT'
                                                                ? 'border-mayura-teal/50 bg-teal-50/70 text-mayura-teal dark:bg-teal-950/30'
                                                                : 'border-mayura-orange/50 bg-orange-50/70 text-mayura-orange dark:bg-orange-950/30'
                                                        }
                                                    >
                                                        {item.source ===
                                                        'VISIT' ? (
                                                            <BookOpenCheck className="mr-1 size-3" />
                                                        ) : (
                                                            <Ticket className="mr-1 size-3" />
                                                        )}
                                                        {item.source_label}
                                                    </Badge>
                                                    <div className="mt-1 font-mono text-xs font-medium">
                                                        {item.source ===
                                                        'SERVICE_REQUEST' ? (
                                                            <Link
                                                                href={showRequest.url(
                                                                    item.id,
                                                                )}
                                                                className="text-primary hover:underline"
                                                            >
                                                                {
                                                                    item.reference_code
                                                                }
                                                            </Link>
                                                        ) : (
                                                            item.reference_code
                                                        )}
                                                    </div>
                                                </td>

                                                <td className="px-4 py-3 align-top">
                                                    <div className="font-medium">
                                                        {item.service_name}
                                                    </div>
                                                    <div className="mt-0.5 text-xs text-muted-foreground">
                                                        Selesai:{' '}
                                                        {formatDateTime(
                                                            item.completed_at,
                                                        )}
                                                    </div>
                                                </td>

                                                <td className="px-4 py-3 align-top">
                                                    <Badge
                                                        variant="outline"
                                                        className="border-indigo-400/70 bg-indigo-50/80 text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-200"
                                                    >
                                                        <ClipboardCheck className="mr-1 size-3" />
                                                        Terkirim{' '}
                                                        {item.skd_sent_count}x
                                                    </Badge>
                                                    <div className="mt-1 text-xs text-muted-foreground">
                                                        {formatDateTime(
                                                            item.skd_sent_at,
                                                        )}
                                                    </div>
                                                    {item.flagged_by_name && (
                                                        <div className="text-[11px] text-muted-foreground">
                                                            Oleh:{' '}
                                                            {
                                                                item.flagged_by_name
                                                            }
                                                        </div>
                                                    )}
                                                </td>

                                                <td className="px-4 py-3 text-right align-top">
                                                    {can.manage && (
                                                        <div className="flex flex-wrap justify-end gap-1.5">
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="outline"
                                                                disabled={
                                                                    resendingKey ===
                                                                    item.key
                                                                }
                                                                className="h-7 border-indigo-400/70 bg-indigo-50/80 px-2 text-xs text-indigo-900 hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-200"
                                                                onClick={() =>
                                                                    handleResendSkd(
                                                                        item,
                                                                    )
                                                                }
                                                                data-test={`resend-skd-${item.key}`}
                                                            >
                                                                <Send className="mr-1 size-3.5" />
                                                                {resendingKey ===
                                                                item.key
                                                                    ? 'Mengirim...'
                                                                    : 'Kirim Ulang'}
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="ghost"
                                                                className="h-7 px-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                                                onClick={() =>
                                                                    setUnflagTarget(
                                                                        item,
                                                                    )
                                                                }
                                                                title="Hapus Flag Responden SKD"
                                                                data-test={`unflag-skd-${item.key}`}
                                                            >
                                                                <Trash2 className="size-3.5" />
                                                            </Button>
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <div className="border-t px-4">
                            <PaginationBar data={respondents} />
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Modal Pilih Acak Responden SKD */}
            <Dialog open={randomOpen} onOpenChange={setRandomOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Shuffle className="size-5 text-indigo-600" />
                            <span>Pilih Acak Responden SKD</span>
                        </DialogTitle>
                        <DialogDescription>
                            Pilih secara acak pengunjung/pemohon layanan yang
                            sudah berstatus Selesai dan belum pernah diflag
                            sebagai Responden SKD, lalu kirimkan link survei SKD
                            melalui WhatsApp &amp; Email.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4">
                        <div className="grid gap-3 rounded-xl border bg-muted/30 p-3 sm:grid-cols-4">
                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="random-count"
                                    className="text-xs"
                                >
                                    Jumlah Acak
                                </Label>
                                <Input
                                    id="random-count"
                                    type="number"
                                    min={1}
                                    max={30}
                                    value={randomCount}
                                    onChange={(e) =>
                                        setRandomCount(e.target.value)
                                    }
                                />
                            </div>
                            <div className="grid gap-1.5">
                                <Label className="text-xs">Sumber</Label>
                                <Select
                                    value={randomSource}
                                    onValueChange={setRandomSource}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ALL">
                                            Semua
                                        </SelectItem>
                                        <SelectItem value="VISIT">
                                            Kunjungan Langsung
                                        </SelectItem>
                                        <SelectItem value="SERVICE_REQUEST">
                                            Tiket Layanan
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="random-from"
                                    className="text-xs"
                                >
                                    Dari Tanggal
                                </Label>
                                <Input
                                    id="random-from"
                                    type="date"
                                    value={randomDateFrom}
                                    onChange={(e) =>
                                        setRandomDateFrom(e.target.value)
                                    }
                                />
                            </div>
                            <div className="grid gap-1.5">
                                <Label htmlFor="random-to" className="text-xs">
                                    Sampai Tanggal
                                </Label>
                                <Input
                                    id="random-to"
                                    type="date"
                                    value={randomDateTo}
                                    onChange={(e) =>
                                        setRandomDateTo(e.target.value)
                                    }
                                />
                            </div>
                            <div className="sm:col-span-4">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={loadingRandom}
                                    onClick={() => void fetchRandomCandidates()}
                                    data-test="shuffle-candidates-btn"
                                >
                                    {loadingRandom ? (
                                        <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                                    ) : (
                                        <Shuffle className="mr-1.5 size-3.5" />
                                    )}
                                    {loadingRandom
                                        ? 'Mengacak Kandidat...'
                                        : 'Acak Kandidat'}
                                </Button>
                            </div>
                        </div>

                        {loadingRandom ? (
                            <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
                                <Loader2 className="mr-2 size-4 animate-spin" />
                                Mengambil kandidat responden acak...
                            </div>
                        ) : candidates.length === 0 ? (
                            <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                                Tidak ditemukan kandidat layanan selesai yang
                                belum diflag SKD sesuai filter saat ini.
                            </div>
                        ) : (
                            <div className="max-h-72 divide-y overflow-y-auto rounded-xl border">
                                {candidates.map((candidate) => {
                                    const key = `${candidate.source}-${candidate.id}`;
                                    const checked = selectedKeys.includes(key);

                                    return (
                                        <label
                                            key={key}
                                            className="flex cursor-pointer items-start gap-3 p-3 hover:bg-muted/30"
                                        >
                                            <Checkbox
                                                checked={checked}
                                                onCheckedChange={() =>
                                                    toggleCandidate(key)
                                                }
                                                className="mt-0.5"
                                            />
                                            <div className="min-w-0 flex-1 text-xs">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-semibold text-foreground">
                                                        {candidate.visitor_name}
                                                    </span>
                                                    <Badge
                                                        variant="outline"
                                                        className="text-[10px]"
                                                    >
                                                        {candidate.source_label}
                                                    </Badge>
                                                    <span className="font-mono text-muted-foreground">
                                                        {
                                                            candidate.reference_code
                                                        }
                                                    </span>
                                                </div>
                                                <div className="mt-0.5 text-muted-foreground">
                                                    {candidate.service_name}
                                                    {candidate.institution_name
                                                        ? ` · ${candidate.institution_name}`
                                                        : ''}
                                                </div>
                                                <div className="mt-0.5 flex flex-wrap gap-3 font-mono text-[11px] text-muted-foreground">
                                                    {candidate.phone_wa && (
                                                        <span>
                                                            WA:{' '}
                                                            {candidate.phone_wa}
                                                        </span>
                                                    )}
                                                    {candidate.email && (
                                                        <span className="font-sans">
                                                            Email:{' '}
                                                            {candidate.email}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </label>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setRandomOpen(false)}
                        >
                            Tutup
                        </Button>
                        <Button
                            type="button"
                            className="bg-indigo-600 text-white hover:bg-indigo-700"
                            disabled={
                                sendingBatch || selectedKeys.length === 0
                            }
                            onClick={handleSendBatch}
                            data-test="send-batch-skd-btn"
                        >
                            <Send className="mr-1.5 size-4" />
                            {sendingBatch
                                ? 'Mengirim Link SKD...'
                                : `Kirim Link SKD (${selectedKeys.length})`}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Konfirmasi Hapus Flag Responden SKD */}
            <ConfirmDeleteDialog
                open={unflagTarget !== null}
                onOpenChange={(open) => {
                    if (!open) setUnflagTarget(null);
                }}
                title="Hapus Flag Responden SKD?"
                description={
                    unflagTarget
                        ? `Flag Responden SKD untuk ${unflagTarget.visitor_name} (${unflagTarget.reference_code}) akan dihapus dari daftar Responden SKD. Data kunjungan/tiket aslinya tidak akan terhapus.`
                        : ''
                }
                deleteUrl={
                    unflagTarget
                        ? unflag.url({
                              source: unflagTarget.source,
                              id: unflagTarget.id,
                          })
                        : null
                }
            />
        </>
    );
}

SkdRespondentsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Responden SKD', href: index() },
    ],
};
