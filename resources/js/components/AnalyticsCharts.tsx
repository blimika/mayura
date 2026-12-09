import { BarChart3, Building2, ShieldCheck } from 'lucide-react';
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
import type {
    InstitutionBreakdownItem,
    SlaPerformanceItem,
    VisitTrendPoint,
} from '@/types';

export function VisitTrendsChart({
    dailyTrends,
    monthlyTrends,
}: {
    dailyTrends: VisitTrendPoint[];
    monthlyTrends: VisitTrendPoint[];
}) {
    const [mode, setMode] = useState<'daily' | 'monthly'>('daily');
    const data = mode === 'daily' ? dailyTrends : monthlyTrends;

    const maxTotal = Math.max(1, ...data.map((d) => d.total));
    const chartHeight = 170;
    const barGap = 4;
    const slotWidth = mode === 'daily' ? 38 : 68;
    const svgWidth = Math.max(360, data.length * slotWidth + 24);

    return (
        <Card className="shadow-xs lg:col-span-2" data-test="visit-trends-card">
            <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                        <BarChart3 className="size-4 text-mayura-teal" />
                        <span>Tren Kunjungan per Kategori</span>
                    </CardTitle>
                    <CardDescription>
                        Perbandingan kunjungan PST, Urusan Kantor, dan Tamu
                        Undangan.
                    </CardDescription>
                </div>

                <div className="flex items-center gap-1 rounded-lg border p-1">
                    <Button
                        type="button"
                        size="sm"
                        variant={mode === 'daily' ? 'default' : 'ghost'}
                        className="h-7 px-2.5 text-xs"
                        onClick={() => setMode('daily')}
                    >
                        Harian (14H)
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant={mode === 'monthly' ? 'default' : 'ghost'}
                        className="h-7 px-2.5 text-xs"
                        onClick={() => setMode('monthly')}
                    >
                        Bulanan (6B)
                    </Button>
                </div>
            </CardHeader>

            <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-4 text-xs">
                    <span className="flex items-center gap-1.5 font-medium">
                        <span className="inline-block size-2.5 rounded-sm bg-mayura-teal" />
                        <span>PST</span>
                    </span>
                    <span className="flex items-center gap-1.5 font-medium">
                        <span className="inline-block size-2.5 rounded-sm bg-mayura-orange" />
                        <span>Urusan Kantor</span>
                    </span>
                    <span className="flex items-center gap-1.5 font-medium">
                        <span className="inline-block size-2.5 rounded-sm bg-mayura-gold" />
                        <span>Undangan</span>
                    </span>
                </div>

                <div className="overflow-x-auto pb-2">
                    <svg
                        viewBox={`0 0 ${svgWidth} ${chartHeight + 36}`}
                        className="min-w-full"
                        role="img"
                        aria-label="Grafik Tren Kunjungan"
                    >
                        {[0, 0.5, 1].map((ratio) => {
                            const y =
                                chartHeight - ratio * (chartHeight - 16) + 8;
                            return (
                                <line
                                    key={ratio}
                                    x1={8}
                                    y1={y}
                                    x2={svgWidth - 8}
                                    y2={y}
                                    stroke="currentColor"
                                    strokeOpacity={0.1}
                                    strokeDasharray="3 3"
                                />
                            );
                        })}

                        {data.map((point, idx) => {
                            const x = 14 + idx * slotWidth;
                            const barWidth = Math.max(16, slotWidth - 16);
                            const usableH = chartHeight - 20;

                            const hPst = (point.PST / maxTotal) * usableH;
                            const hOffice =
                                (point.URUSAN_KANTOR / maxTotal) * usableH;
                            const hInvite =
                                (point.UNDANGAN / maxTotal) * usableH;

                            const yBase = chartHeight + 8;
                            const yPst = yBase - hPst;
                            const yOffice = yPst - hOffice;
                            const yInvite = yOffice - hInvite;

                            return (
                                <g key={point.key}>
                                    <title>
                                        {`${point.label}: Total ${point.total} (PST: ${point.PST}, Urusan Kantor: ${point.URUSAN_KANTOR}, Undangan: ${point.UNDANGAN})`}
                                    </title>
                                    {point.total === 0 ? (
                                        <rect
                                            x={x}
                                            y={yBase - 2}
                                            width={barWidth}
                                            height={2}
                                            rx={1}
                                            fill="currentColor"
                                            fillOpacity={0.18}
                                        />
                                    ) : (
                                        <>
                                            {hPst > 0 && (
                                                <rect
                                                    x={x}
                                                    y={yPst}
                                                    width={barWidth}
                                                    height={hPst}
                                                    rx={2}
                                                    className="fill-mayura-teal"
                                                />
                                            )}
                                            {hOffice > 0 && (
                                                <rect
                                                    x={x}
                                                    y={yOffice}
                                                    width={barWidth}
                                                    height={hOffice}
                                                    rx={2}
                                                    className="fill-mayura-orange"
                                                />
                                            )}
                                            {hInvite > 0 && (
                                                <rect
                                                    x={x}
                                                    y={yInvite}
                                                    width={barWidth}
                                                    height={hInvite}
                                                    rx={2}
                                                    className="fill-mayura-gold"
                                                />
                                            )}
                                            <text
                                                x={x + barWidth / 2}
                                                y={Math.max(
                                                    10,
                                                    yInvite - barGap,
                                                )}
                                                textAnchor="middle"
                                                className="fill-foreground font-mono text-[10px] font-semibold tabular-nums"
                                            >
                                                {point.total}
                                            </text>
                                        </>
                                    )}
                                    <text
                                        x={x + barWidth / 2}
                                        y={chartHeight + 24}
                                        textAnchor="middle"
                                        className="fill-muted-foreground text-[9.5px]"
                                    >
                                        {point.label}
                                    </text>
                                </g>
                            );
                        })}
                    </svg>
                </div>
            </CardContent>
        </Card>
    );
}

export function InstitutionBreakdownCard({
    items,
}: {
    items: InstitutionBreakdownItem[];
}) {
    const totalVisitors = items.reduce((sum, item) => sum + item.count, 0);

    return (
        <Card className="shadow-xs" data-test="institution-breakdown-card">
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                    <Building2 className="size-4 text-mayura-navy dark:text-slate-300" />
                    <span>Sebaran Asal Pengunjung</span>
                </CardTitle>
                <CardDescription>
                    Rekap berdasarkan kategori instansi ({totalVisitors} profil
                    terdaftar).
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3.5">
                {items.map((item) => (
                    <div key={item.type} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                            <span className="font-medium">{item.label}</span>
                            <span className="font-mono text-muted-foreground">
                                <strong className="text-foreground">
                                    {item.count}
                                </strong>{' '}
                                ({item.percentage}%)
                            </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                                className="h-full rounded-full bg-mayura-navy transition-all dark:bg-mayura-teal"
                                style={{
                                    width: `${Math.min(100, item.percentage)}%`,
                                }}
                            />
                        </div>
                    </div>
                ))}
            </CardContent>
        </Card>
    );
}

export function SlaPerformanceTable({ rows }: { rows: SlaPerformanceItem[] }) {
    return (
        <Card className="shadow-xs" data-test="sla-performance-card">
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                    <ShieldCheck className="size-4 text-mayura-teal" />
                    <span>Monitoring Kinerja SLA Layanan PST</span>
                </CardTitle>
                <CardDescription>
                    Persentase tiket selesai tepat waktu (`completed_at &lt;=
                    due_date`) vs melewati SLA per jenis layanan.
                </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="border-y bg-muted/50 text-xs text-muted-foreground uppercase">
                            <tr>
                                <th className="px-4 py-3">Jenis Layanan PST</th>
                                <th className="px-4 py-3 text-center">
                                    Standar SLA
                                </th>
                                <th className="px-4 py-3 text-center">
                                    Selesai
                                </th>
                                <th className="px-4 py-3 text-center">
                                    Tepat Waktu
                                </th>
                                <th className="px-4 py-3 text-center">
                                    Terlambat
                                </th>
                                <th className="px-4 py-3 text-center">
                                    Sedang Jalan
                                </th>
                                <th className="px-4 py-3">Kepatuhan SLA</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {rows.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={7}
                                        className="px-4 py-6 text-center text-muted-foreground"
                                    >
                                        Belum ada data jenis layanan PST untuk
                                        dianalisis.
                                    </td>
                                </tr>
                            ) : (
                                rows.map((row) => {
                                    const rate = row.on_time_rate;
                                    const barColor =
                                        rate === null
                                            ? 'bg-muted-foreground/30'
                                            : rate >= 85
                                              ? 'bg-mayura-teal'
                                              : rate >= 60
                                                ? 'bg-mayura-orange'
                                                : 'bg-rose-500';

                                    return (
                                        <tr
                                            key={row.service_type_id}
                                            className="hover:bg-muted/20"
                                        >
                                            <td className="px-4 py-3 font-medium">
                                                {row.service_name}
                                                {row.satker_code && (
                                                    <span className="ml-1.5 font-mono text-xs text-muted-foreground">
                                                        [{row.satker_code}]
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-center text-xs">
                                                <Badge
                                                    variant="outline"
                                                    className="font-mono"
                                                >
                                                    {row.sla_days} hari
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-3 text-center font-mono font-medium">
                                                {row.completed_total}
                                            </td>
                                            <td className="px-4 py-3 text-center font-mono font-medium text-mayura-teal">
                                                {row.on_time}
                                            </td>
                                            <td className="px-4 py-3 text-center font-mono font-medium text-rose-600 dark:text-rose-400">
                                                {row.late}
                                            </td>
                                            <td className="px-4 py-3 text-center font-mono text-muted-foreground">
                                                {row.in_progress}
                                            </td>
                                            <td className="min-w-44 px-4 py-3">
                                                {rate === null ? (
                                                    <span className="text-xs text-muted-foreground">
                                                        Belum ada tiket selesai
                                                    </span>
                                                ) : (
                                                    <div className="flex items-center gap-2">
                                                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                                                            <div
                                                                className={`h-full rounded-full ${barColor}`}
                                                                style={{
                                                                    width: `${rate}%`,
                                                                }}
                                                            />
                                                        </div>
                                                        <span className="w-12 text-right font-mono text-xs font-semibold">
                                                            {rate}%
                                                        </span>
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </CardContent>
        </Card>
    );
}
