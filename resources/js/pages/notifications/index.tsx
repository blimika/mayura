import { Head, router, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    CheckCircle2,
    Clock,
    MessageSquareText,
    RotateCw,
    Search,
    Server,
} from 'lucide-react';
import { useState } from 'react';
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
import { index, retry } from '@/routes/notifications';
import type {
    PaginatedData,
    SelectOption,
    WaLogStatus,
    WaNotificationLogItem,
} from '@/types';

type Props = {
    logs: PaginatedData<WaNotificationLogItem>;
    stats: {
        total: number;
        sent: number;
        failed: number;
        queued: number;
    };
    driver: string;
    webhookConfigured: boolean;
    filters: {
        search: string;
        template_type: string;
        status: string;
    };
    templateTypes: SelectOption[];
    statuses: SelectOption[];
};

const statusBadgeClass = (status: WaLogStatus): string => {
    switch (status) {
        case 'SENT':
            return 'border-emerald-400 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200';
        case 'FAILED':
            return 'border-red-400 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200';
        case 'QUEUED':
            return 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200';
    }
};

export default function NotificationsIndex({
    logs,
    stats,
    driver,
    webhookConfigured,
    filters,
    templateTypes,
    statuses,
}: Props) {
    const { satkerContext } = usePage().props;
    const isMultiSatker = satkerContext?.multiSatker ?? false;
    const [search, setSearch] = useState(filters.search);
    const [templateFilter, setTemplateFilter] = useState(
        filters.template_type || 'all',
    );
    const [statusFilter, setStatusFilter] = useState(filters.status || 'all');
    const [retryingId, setRetryingId] = useState<number | null>(null);

    const applyFilters = (
        overrides: Partial<{
            search: string;
            template_type: string;
            status: string;
        }> = {},
    ) => {
        const nextSearch = overrides.search ?? search;
        const nextTemplate = overrides.template_type ?? templateFilter;
        const nextStatus = overrides.status ?? statusFilter;

        router.get(
            index.url({
                query: {
                    ...(nextSearch.trim() ? { search: nextSearch.trim() } : {}),
                    ...(nextTemplate !== 'all'
                        ? { template_type: nextTemplate }
                        : {}),
                    ...(nextStatus !== 'all' ? { status: nextStatus } : {}),
                },
            }),
            {},
            { preserveState: true, replace: true },
        );
    };

    const handleRetry = (logId: number) => {
        setRetryingId(logId);
        router.post(
            retry.url(logId),
            {},
            {
                preserveScroll: true,
                onFinish: () => setRetryingId(null),
            },
        );
    };

    return (
        <>
            <Head title="Monitoring Notifikasi WhatsApp" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
                            <MessageSquareText className="size-6" />
                            <span>Monitoring Notifikasi WhatsApp</span>
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Riwayat pengiriman pesan WA otomatis (`UNDANGAN`,
                            `KUNJUNGAN_BARU`, `TIKET_BARU`, `UPDATE_STATUS`,
                            `TAMU_DATANG`, `PENGINGAT_SURVEI`, `SURVEI_SKD`,
                            `JADWAL_JAGA`)
                            dan aksi kirim ulang.
                        </p>
                    </div>
                    <Badge
                        variant="outline"
                        className="flex items-center gap-1.5 px-3 py-1"
                    >
                        <Server className="size-3.5" />
                        <span>
                            Driver Aktif:{' '}
                            <strong className="uppercase">{driver}</strong>
                            {driver === 'webhook' &&
                                (webhookConfigured
                                    ? ' (URL Terkonfigurasi)'
                                    : ' (URL Belum Diisi)')}
                        </span>
                    </Badge>
                </div>

                {/* Stats */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs text-muted-foreground uppercase">
                                Total Pesan
                            </CardTitle>
                            <MessageSquareText className="size-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent className="text-2xl font-bold">
                            {stats.total}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs text-muted-foreground uppercase">
                                Terkirim (SENT)
                            </CardTitle>
                            <CheckCircle2 className="size-4 text-emerald-600" />
                        </CardHeader>
                        <CardContent className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                            {stats.sent}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs text-muted-foreground uppercase">
                                Gagal (FAILED)
                            </CardTitle>
                            <AlertCircle className="size-4 text-red-600" />
                        </CardHeader>
                        <CardContent className="text-2xl font-bold text-red-600 dark:text-red-400">
                            {stats.failed}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs text-muted-foreground uppercase">
                                Dalam Antrean (QUEUED)
                            </CardTitle>
                            <Clock className="size-4 text-amber-600" />
                        </CardHeader>
                        <CardContent className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                            {stats.queued}
                        </CardContent>
                    </Card>
                </div>

                {/* Filters */}
                <Card>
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
                                    placeholder="Cari nomor tujuan atau isi pesan..."
                                    className="pl-9"
                                />
                            </div>
                            <div className="md:col-span-3">
                                <Select
                                    value={templateFilter}
                                    onValueChange={(value) => {
                                        setTemplateFilter(value);
                                        applyFilters({ template_type: value });
                                    }}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Tipe Template" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            Semua Template
                                        </SelectItem>
                                        {templateTypes.map((tpl) => (
                                            <SelectItem
                                                key={tpl.value}
                                                value={tpl.value}
                                            >
                                                {tpl.value}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="md:col-span-3">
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
                            <div className="md:col-span-1">
                                <Button
                                    type="submit"
                                    variant="secondary"
                                    className="w-full"
                                >
                                    Cari
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>

                {/* Log Table */}
                <Card>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/50 text-xs text-muted-foreground uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Waktu</th>
                                        <th className="px-4 py-3">
                                            {isMultiSatker
                                                ? 'Penerima & Satker'
                                                : 'Nomor Penerima'}
                                        </th>
                                        <th className="px-4 py-3">Template</th>
                                        <th className="px-4 py-3">Isi Pesan</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">
                                            Aksi
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {logs.data.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={6}
                                                className="px-4 py-8 text-center text-muted-foreground"
                                            >
                                                Belum ada riwayat notifikasi
                                                WhatsApp.
                                            </td>
                                        </tr>
                                    ) : (
                                        logs.data.map((log) => (
                                            <tr
                                                key={log.id}
                                                className="hover:bg-muted/20"
                                            >
                                                <td className="px-4 py-3 align-top text-xs whitespace-nowrap text-muted-foreground">
                                                    <div>
                                                        {formatRequestDateTime(
                                                            log.created_at,
                                                        )}
                                                    </div>
                                                    {log.sent_at && (
                                                        <div className="text-[11px]">
                                                            Terkirim:{' '}
                                                            {formatRequestDateTime(
                                                                log.sent_at,
                                                            )}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 align-top text-xs">
                                                    <div className="font-mono font-semibold">
                                                        {log.recipient_phone}
                                                    </div>
                                                    {isMultiSatker &&
                                                        log.satker && (
                                                            <div className="text-muted-foreground">
                                                                {
                                                                    log.satker
                                                                        .code
                                                                }{' '}
                                                                ·{' '}
                                                                {
                                                                    log.satker
                                                                        .name
                                                                }
                                                            </div>
                                                        )}
                                                </td>
                                                <td className="px-4 py-3 align-top">
                                                    <Badge variant="outline">
                                                        {log.template_type}
                                                    </Badge>
                                                </td>
                                                <td className="max-w-md px-4 py-3 align-top text-xs">
                                                    <pre className="line-clamp-3 font-sans whitespace-pre-wrap text-foreground">
                                                        {log.message_body}
                                                    </pre>
                                                </td>
                                                <td className="px-4 py-3 align-top">
                                                    <Badge
                                                        variant="outline"
                                                        className={statusBadgeClass(
                                                            log.status,
                                                        )}
                                                    >
                                                        {log.status}
                                                    </Badge>
                                                </td>
                                                <td className="px-4 py-3 text-right align-top">
                                                    {log.can_retry && (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            disabled={
                                                                retryingId ===
                                                                log.id
                                                            }
                                                            onClick={() =>
                                                                handleRetry(
                                                                    log.id,
                                                                )
                                                            }
                                                            data-test={`retry-wa-${log.id}`}
                                                        >
                                                            <RotateCw
                                                                className={`mr-1 size-3.5 ${
                                                                    retryingId ===
                                                                    log.id
                                                                        ? 'animate-spin'
                                                                        : ''
                                                                }`}
                                                            />
                                                            Retry
                                                        </Button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <div className="border-t px-4">
                            <PaginationBar data={logs} />
                        </div>
                    </CardContent>
                </Card>
            </div>
        </>
    );
}

NotificationsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Log Notifikasi WA', href: index() },
    ],
};
