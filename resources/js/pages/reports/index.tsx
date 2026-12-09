import { Head, router } from '@inertiajs/react';
import {
    BookOpenCheck,
    FileDown,
    FileSpreadsheet,
    Filter,
    MessageSquareHeart,
    Ticket,
} from 'lucide-react';
import { useState } from 'react';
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
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { dashboard } from '@/routes';
import { exportMethod, index } from '@/routes/reports';
import type { SelectOption } from '@/types';

type PreviewRow = Record<string, string | number | null>;

type Props = {
    filters: {
        date_from: string;
        date_to: string;
        visit_category: string;
        request_status: string;
    };
    summary: {
        visitsCount: number;
        requestsCount: number;
        slaOnTimeRate: number | null;
        feedbacksCount: number;
        avgFeedbackRating: number;
    };
    previews: {
        visits: PreviewRow[];
        requests: PreviewRow[];
        feedbacks: PreviewRow[];
    };
    visitCategories: SelectOption[];
    requestStatuses: SelectOption[];
};

export default function ReportsIndex({
    filters,
    summary,
    previews,
    visitCategories,
    requestStatuses,
}: Props) {
    const [dateFrom, setDateFrom] = useState(filters.date_from);
    const [dateTo, setDateTo] = useState(filters.date_to);
    const [visitCategory, setVisitCategory] = useState(
        filters.visit_category || 'all',
    );
    const [requestStatus, setRequestStatus] = useState(
        filters.request_status || 'all',
    );

    const buildFilterQuery = () => ({
        ...(dateFrom ? { date_from: dateFrom } : {}),
        ...(dateTo ? { date_to: dateTo } : {}),
        ...(visitCategory !== 'all' ? { visit_category: visitCategory } : {}),
        ...(requestStatus !== 'all' ? { request_status: requestStatus } : {}),
    });

    const applyFilters = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(
            index.url({ query: buildFilterQuery() }),
            {},
            {
                preserveState: true,
                replace: true,
            },
        );
    };

    const buildExportUrl = (
        type: 'visits' | 'requests' | 'feedbacks',
        format: 'xlsx' | 'pdf',
    ) =>
        exportMethod.url({
            query: {
                type,
                format,
                ...buildFilterQuery(),
            },
        });

    return (
        <>
            <Head title="Laporan & Ekspor Resmi" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
                        <FileSpreadsheet className="size-6" />
                        <span>Laporan Resmi &amp; Ekspor Data</span>
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Unduh rekapitulasi resmi format Excel (.xlsx) dan PDF
                        ber-kop satker untuk Buku Tamu, Layanan &amp; SLA, dan
                        Survei Kepuasan.
                    </p>
                </div>

                {/* Filter Bar */}
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Filter className="size-4" />
                            <span>Filter Periode &amp; Kriteria Laporan</span>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form
                            onSubmit={applyFilters}
                            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
                        >
                            <div className="grid gap-1.5">
                                <Label htmlFor="rep-from">Dari Tanggal</Label>
                                <Input
                                    id="rep-from"
                                    type="date"
                                    value={dateFrom}
                                    onChange={(e) =>
                                        setDateFrom(e.target.value)
                                    }
                                />
                            </div>
                            <div className="grid gap-1.5">
                                <Label htmlFor="rep-to">Sampai Tanggal</Label>
                                <Input
                                    id="rep-to"
                                    type="date"
                                    value={dateTo}
                                    onChange={(e) => setDateTo(e.target.value)}
                                />
                            </div>
                            <div className="grid gap-1.5">
                                <Label>Kategori Kunjungan</Label>
                                <Select
                                    value={visitCategory}
                                    onValueChange={setVisitCategory}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            Semua Kategori
                                        </SelectItem>
                                        {visitCategories.map((cat) => (
                                            <SelectItem
                                                key={cat.value}
                                                value={cat.value}
                                            >
                                                {cat.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="grid gap-1.5">
                                <Label>Status Tiket Layanan</Label>
                                <Select
                                    value={requestStatus}
                                    onValueChange={setRequestStatus}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            Semua Status
                                        </SelectItem>
                                        {requestStatuses.map((st) => (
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
                            <div className="flex items-end">
                                <Button
                                    type="submit"
                                    className="w-full"
                                    data-test="apply-report-filters"
                                >
                                    Terapkan Filter
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>

                {/* 3 Export Cards */}
                <div className="grid gap-4 lg:grid-cols-3">
                    <Card>
                        <CardHeader>
                            <div className="flex items-center justify-between">
                                <BookOpenCheck className="size-5 text-primary" />
                                <Badge variant="secondary">
                                    {summary.visitsCount} data
                                </Badge>
                            </div>
                            <CardTitle className="text-base">
                                1. Rekap Buku Tamu
                            </CardTitle>
                            <CardDescription>
                                Seluruh kunjungan PST, Urusan Kantor, dan Tamu
                                Undangan.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-wrap gap-2">
                            <Button variant="outline" size="sm" asChild>
                                <a
                                    href={buildExportUrl('visits', 'xlsx')}
                                    data-test="export-visits-xlsx"
                                >
                                    <FileSpreadsheet className="mr-1.5 size-4 text-emerald-600" />
                                    Excel (.xlsx)
                                </a>
                            </Button>
                            <Button size="sm" asChild>
                                <a
                                    href={buildExportUrl('visits', 'pdf')}
                                    data-test="export-visits-pdf"
                                >
                                    <FileDown className="mr-1.5 size-4" />
                                    PDF Resmi
                                </a>
                            </Button>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <div className="flex items-center justify-between">
                                <Ticket className="size-5 text-primary" />
                                <Badge variant="secondary">
                                    {summary.requestsCount} tiket
                                    {summary.slaOnTimeRate !== null
                                        ? ` · ${summary.slaOnTimeRate}% SLA`
                                        : ''}
                                </Badge>
                            </div>
                            <CardTitle className="text-base">
                                2. Rekap Layanan &amp; Kepatuhan SLA
                            </CardTitle>
                            <CardDescription>
                                Permintaan online, disposisi unit/PIC, dan
                                ketepatan waktu SLA.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-wrap gap-2">
                            <Button variant="outline" size="sm" asChild>
                                <a
                                    href={buildExportUrl('requests', 'xlsx')}
                                    data-test="export-requests-xlsx"
                                >
                                    <FileSpreadsheet className="mr-1.5 size-4 text-emerald-600" />
                                    Excel (.xlsx)
                                </a>
                            </Button>
                            <Button size="sm" asChild>
                                <a
                                    href={buildExportUrl('requests', 'pdf')}
                                    data-test="export-requests-pdf"
                                >
                                    <FileDown className="mr-1.5 size-4" />
                                    PDF Resmi
                                </a>
                            </Button>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <div className="flex items-center justify-between">
                                <MessageSquareHeart className="size-5 text-rose-500" />
                                <Badge variant="secondary">
                                    {summary.feedbacksCount} respon · ★{' '}
                                    {summary.avgFeedbackRating.toFixed(1)}
                                </Badge>
                            </div>
                            <CardTitle className="text-base">
                                3. Rekap Survei Kepuasan
                            </CardTitle>
                            <CardDescription>
                                Penilaian petugas serta sarana dan prasarana
                                (1–5) beserta saran pengunjung.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-wrap gap-2">
                            <Button variant="outline" size="sm" asChild>
                                <a
                                    href={buildExportUrl('feedbacks', 'xlsx')}
                                    data-test="export-feedbacks-xlsx"
                                >
                                    <FileSpreadsheet className="mr-1.5 size-4 text-emerald-600" />
                                    Excel (.xlsx)
                                </a>
                            </Button>
                            <Button size="sm" asChild>
                                <a
                                    href={buildExportUrl('feedbacks', 'pdf')}
                                    data-test="export-feedbacks-pdf"
                                >
                                    <FileDown className="mr-1.5 size-4" />
                                    PDF Resmi
                                </a>
                            </Button>
                        </CardContent>
                    </Card>
                </div>

                {/* Live Previews */}
                <div className="grid gap-6">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">
                                Pratinjau Data Buku Tamu (10 Terbaru)
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-y bg-muted/50 text-muted-foreground uppercase">
                                        <tr>
                                            <th className="px-4 py-2.5">
                                                Kode
                                            </th>
                                            <th className="px-4 py-2.5">
                                                Check-In
                                            </th>
                                            <th className="px-4 py-2.5">
                                                Pengunjung
                                            </th>
                                            <th className="px-4 py-2.5">
                                                Kategori
                                            </th>
                                            <th className="px-4 py-2.5">
                                                Status
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {previews.visits.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={5}
                                                    className="px-4 py-4 text-center text-muted-foreground"
                                                >
                                                    Tidak ada data pada filter
                                                    ini.
                                                </td>
                                            </tr>
                                        ) : (
                                            previews.visits.map((row) => (
                                                <tr
                                                    key={String(row.visit_code)}
                                                >
                                                    <td className="px-4 py-2 font-mono font-medium">
                                                        {row.visit_code}
                                                    </td>
                                                    <td className="px-4 py-2">
                                                        {row.checkin_at}
                                                    </td>
                                                    <td className="px-4 py-2">
                                                        {row.visitor_name}
                                                    </td>
                                                    <td className="px-4 py-2">
                                                        {row.category}
                                                    </td>
                                                    <td className="px-4 py-2">
                                                        {row.status}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">
                                Pratinjau Data Tiket &amp; Kepatuhan SLA (10
                                Terbaru)
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-y bg-muted/50 text-muted-foreground uppercase">
                                        <tr>
                                            <th className="px-4 py-2.5">
                                                Nomor Tiket
                                            </th>
                                            <th className="px-4 py-2.5">
                                                Pemohon
                                            </th>
                                            <th className="px-4 py-2.5">
                                                Layanan PST
                                            </th>
                                            <th className="px-4 py-2.5">
                                                Status
                                            </th>
                                            <th className="px-4 py-2.5">
                                                Kepatuhan SLA
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {previews.requests.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={5}
                                                    className="px-4 py-4 text-center text-muted-foreground"
                                                >
                                                    Tidak ada data pada filter
                                                    ini.
                                                </td>
                                            </tr>
                                        ) : (
                                            previews.requests.map((row) => (
                                                <tr
                                                    key={String(
                                                        row.ticket_number,
                                                    )}
                                                >
                                                    <td className="px-4 py-2 font-mono font-medium">
                                                        {row.ticket_number}
                                                    </td>
                                                    <td className="px-4 py-2">
                                                        {row.visitor_name}
                                                    </td>
                                                    <td className="px-4 py-2">
                                                        {row.service_name}
                                                    </td>
                                                    <td className="px-4 py-2">
                                                        {row.status}
                                                    </td>
                                                    <td className="px-4 py-2 font-medium">
                                                        {row.sla_compliance}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </>
    );
}

ReportsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Laporan & Ekspor', href: index() },
    ],
};
