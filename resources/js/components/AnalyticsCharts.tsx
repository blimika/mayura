import { BarChart3, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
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
import type { SlaPerformanceItem, VisitTrendPoint } from '@/types';

export function VisitTrendsChart({
    dailyTrends,
    monthlyTrends,
    className = '',
}: {
    dailyTrends: VisitTrendPoint[];
    monthlyTrends: VisitTrendPoint[];
    className?: string;
}) {
    const [mode, setMode] = useState<'daily' | 'monthly'>('daily');
    const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
    const data = mode === 'daily' ? dailyTrends : monthlyTrends;

    const totalPst = data.reduce((sum, d) => sum + d.PST, 0);
    const totalOffice = data.reduce((sum, d) => sum + d.URUSAN_KANTOR, 0);
    const totalInvite = data.reduce((sum, d) => sum + d.UNDANGAN, 0);
    const grandTotal = totalPst + totalOffice + totalInvite;

    const activePoint =
        hoveredIdx !== null && data[hoveredIdx] ? data[hoveredIdx] : null;

    const maxTotal = Math.max(1, ...data.map((d) => d.total));
    const yTickMid = Math.round(maxTotal / 2);
    const chartHeight = 185;
    const leftPad = 32;
    const rightPad = 14;
    const topPad = 18;
    const barGap = 5;
    const slotWidth = mode === 'daily' ? 40 : 76;
    const svgWidth = Math.max(
        420,
        leftPad + rightPad + data.length * slotWidth,
    );

    return (
        <Card
            className={`flex flex-col overflow-hidden border-border/80 shadow-xs ${className}`}
            data-test="visit-trends-card"
        >
            <CardHeader className="flex flex-col justify-between gap-3 border-b bg-muted/20 pb-4 sm:flex-row sm:items-center">
                <div>
                    <CardTitle className="flex items-center gap-2 text-base font-bold text-mayura-navy dark:text-white">
                        <span className="flex size-8 items-center justify-center rounded-lg bg-mayura-teal/15 text-mayura-teal">
                            <BarChart3 className="size-4" />
                        </span>
                        <span>Tren Kunjungan per Kategori</span>
                    </CardTitle>
                    <CardDescription className="mt-1 text-xs">
                        {activePoint ? (
                            <span className="font-medium text-foreground">
                                {activePoint.label}:{' '}
                                <strong className="font-mono">
                                    {activePoint.total}
                                </strong>{' '}
                                kunjungan (PST{' '}
                                <span className="font-mono text-mayura-teal">
                                    {activePoint.PST}
                                </span>{' '}
                                · Kantor{' '}
                                <span className="font-mono text-mayura-orange">
                                    {activePoint.URUSAN_KANTOR}
                                </span>{' '}
                                · Undangan{' '}
                                <span className="font-mono text-mayura-gold">
                                    {activePoint.UNDANGAN}
                                </span>
                                )
                            </span>
                        ) : (
                            'Arahkan kursor ke batang grafik untuk melihat rincian tiap periode.'
                        )}
                    </CardDescription>
                </div>

                <div className="inline-flex shrink-0 items-center gap-1 rounded-xl border bg-background p-1 shadow-2xs">
                    <Button
                        type="button"
                        size="sm"
                        variant={mode === 'daily' ? 'default' : 'ghost'}
                        className={`h-7 rounded-lg px-3 text-xs ${
                            mode === 'daily'
                                ? 'bg-mayura-navy text-white hover:bg-mayura-navy/90 dark:bg-mayura-teal'
                                : ''
                        }`}
                        onClick={() => {
                            setMode('daily');
                            setHoveredIdx(null);
                        }}
                    >
                        14 Hari
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant={mode === 'monthly' ? 'default' : 'ghost'}
                        className={`h-7 rounded-lg px-3 text-xs ${
                            mode === 'monthly'
                                ? 'bg-mayura-navy text-white hover:bg-mayura-navy/90 dark:bg-mayura-teal'
                                : ''
                        }`}
                        onClick={() => {
                            setMode('monthly');
                            setHoveredIdx(null);
                        }}
                    >
                        6 Bulan
                    </Button>
                </div>
            </CardHeader>

            <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-4">
                {/* Period Summary Strip */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded-xl border bg-muted/25 px-3 py-2">
                        <div className="text-[11px] font-medium text-muted-foreground">
                            Total ({mode === 'daily' ? '14H' : '6B'})
                        </div>
                        <div className="mt-0.5 font-mono text-lg font-extrabold text-foreground">
                            {grandTotal}
                        </div>
                    </div>
                    <div className="rounded-xl border border-mayura-teal/20 bg-teal-50/40 px-3 py-2 dark:bg-teal-950/20">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-mayura-teal dark:text-teal-300">
                            <span className="size-2 rounded-full bg-mayura-teal" />
                            PST
                        </div>
                        <div className="mt-0.5 font-mono text-lg font-extrabold text-foreground">
                            {totalPst}
                        </div>
                    </div>
                    <div className="rounded-xl border border-mayura-orange/20 bg-orange-50/40 px-3 py-2 dark:bg-orange-950/20">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-mayura-orange dark:text-orange-300">
                            <span className="size-2 rounded-full bg-mayura-orange" />
                            Urusan Kantor
                        </div>
                        <div className="mt-0.5 font-mono text-lg font-extrabold text-foreground">
                            {totalOffice}
                        </div>
                    </div>
                    <div className="rounded-xl border border-mayura-gold/25 bg-amber-50/40 px-3 py-2 dark:bg-amber-950/20">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-mayura-gold dark:text-amber-300">
                            <span className="size-2 rounded-full bg-mayura-gold" />
                            Undangan
                        </div>
                        <div className="mt-0.5 font-mono text-lg font-extrabold text-foreground">
                            {totalInvite}
                        </div>
                    </div>
                </div>

                {/* Interactive Stacked Bar SVG */}
                <div className="overflow-x-auto pb-1">
                    <svg
                        viewBox={`0 0 ${svgWidth} ${chartHeight + topPad + 28}`}
                        className="min-w-full"
                        role="img"
                        aria-label="Grafik Tren Kunjungan"
                        onMouseLeave={() => setHoveredIdx(null)}
                    >
                        {[
                            { ratio: 0, label: '0' },
                            { ratio: 0.5, label: String(yTickMid) },
                            { ratio: 1, label: String(maxTotal) },
                        ].map((tick) => {
                            const usableH = chartHeight - 10;
                            const y = topPad + usableH - tick.ratio * usableH;
                            return (
                                <g key={tick.ratio}>
                                    <line
                                        x1={leftPad}
                                        y1={y}
                                        x2={svgWidth - rightPad}
                                        y2={y}
                                        stroke="currentColor"
                                        strokeOpacity={
                                            tick.ratio === 0 ? 0.16 : 0.08
                                        }
                                        strokeDasharray={
                                            tick.ratio === 0 ? undefined : '4 4'
                                        }
                                    />
                                    <text
                                        x={leftPad - 6}
                                        y={y + 3}
                                        textAnchor="end"
                                        className="fill-muted-foreground font-mono text-[9.5px]"
                                    >
                                        {tick.label}
                                    </text>
                                </g>
                            );
                        })}

                        {data.map((point, idx) => {
                            const slotX = leftPad + idx * slotWidth;
                            const barWidth = Math.max(
                                18,
                                Math.min(34, slotWidth - 14),
                            );
                            const x = slotX + (slotWidth - barWidth) / 2;
                            const usableH = chartHeight - 10;

                            const hPst = (point.PST / maxTotal) * usableH;
                            const hOffice =
                                (point.URUSAN_KANTOR / maxTotal) * usableH;
                            const hInvite =
                                (point.UNDANGAN / maxTotal) * usableH;

                            const yBase = topPad + usableH;
                            const yPst = yBase - hPst;
                            const yOffice = yPst - hOffice;
                            const yInvite = yOffice - hInvite;
                            const isHovered = hoveredIdx === idx;

                            return (
                                <g
                                    key={point.key}
                                    onMouseEnter={() => setHoveredIdx(idx)}
                                    className="cursor-pointer"
                                >
                                    <title>
                                        {`${point.label}: Total ${point.total} (PST: ${point.PST}, Urusan Kantor: ${point.URUSAN_KANTOR}, Undangan: ${point.UNDANGAN})`}
                                    </title>

                                    {/* Subtle column hover highlight */}
                                    <rect
                                        x={slotX + 2}
                                        y={topPad - 8}
                                        width={slotWidth - 4}
                                        height={usableH + 30}
                                        rx={8}
                                        fill="currentColor"
                                        fillOpacity={isHovered ? 0.055 : 0}
                                        className="transition-all duration-150"
                                    />

                                    {point.total === 0 ? (
                                        <rect
                                            x={x}
                                            y={yBase - 2.5}
                                            width={barWidth}
                                            height={2.5}
                                            rx={1.25}
                                            fill="currentColor"
                                            fillOpacity={isHovered ? 0.35 : 0.16}
                                        />
                                    ) : (
                                        <>
                                            {hPst > 0 && (
                                                <rect
                                                    x={x}
                                                    y={yPst}
                                                    width={barWidth}
                                                    height={hPst}
                                                    rx={3}
                                                    className="fill-mayura-teal transition-opacity duration-150"
                                                    fillOpacity={
                                                        hoveredIdx === null ||
                                                        isHovered
                                                            ? 1
                                                            : 0.45
                                                    }
                                                />
                                            )}
                                            {hOffice > 0 && (
                                                <rect
                                                    x={x}
                                                    y={yOffice}
                                                    width={barWidth}
                                                    height={hOffice}
                                                    rx={3}
                                                    className="fill-mayura-orange transition-opacity duration-150"
                                                    fillOpacity={
                                                        hoveredIdx === null ||
                                                        isHovered
                                                            ? 1
                                                            : 0.45
                                                    }
                                                />
                                            )}
                                            {hInvite > 0 && (
                                                <rect
                                                    x={x}
                                                    y={yInvite}
                                                    width={barWidth}
                                                    height={hInvite}
                                                    rx={3}
                                                    className="fill-mayura-gold transition-opacity duration-150"
                                                    fillOpacity={
                                                        hoveredIdx === null ||
                                                        isHovered
                                                            ? 1
                                                            : 0.45
                                                    }
                                                />
                                            )}
                                            <text
                                                x={x + barWidth / 2}
                                                y={Math.max(
                                                    11,
                                                    yInvite - barGap,
                                                )}
                                                textAnchor="middle"
                                                className={`font-mono text-[10px] font-bold tabular-nums transition-opacity ${
                                                    isHovered
                                                        ? 'fill-mayura-navy dark:fill-white'
                                                        : 'fill-foreground/85'
                                                }`}
                                            >
                                                {point.total}
                                            </text>
                                        </>
                                    )}
                                    <text
                                        x={x + barWidth / 2}
                                        y={yBase + 16}
                                        textAnchor="middle"
                                        className={`text-[9.5px] ${
                                            isHovered
                                                ? 'fill-foreground font-semibold'
                                                : 'fill-muted-foreground'
                                        }`}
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

export function SlaPerformanceTable({ rows }: { rows: SlaPerformanceItem[] }) {
    const totalCompleted = rows.reduce((s, r) => s + r.completed_total, 0);
    const totalOnTime = rows.reduce((s, r) => s + r.on_time, 0);
    const totalLate = rows.reduce((s, r) => s + r.late, 0);
    const totalInProgress = rows.reduce((s, r) => s + r.in_progress, 0);
    const overallRate =
        totalCompleted > 0
            ? Math.round((totalOnTime / totalCompleted) * 1000) / 10
            : null;

    return (
        <Card
            className="overflow-hidden border-border/80 shadow-xs"
            data-test="sla-performance-card"
        >
            <CardHeader className="flex flex-col justify-between gap-3 border-b bg-muted/20 pb-4 lg:flex-row lg:items-center">
                <div>
                    <CardTitle className="flex items-center gap-2 text-base font-bold text-mayura-navy dark:text-white">
                        <span className="flex size-8 items-center justify-center rounded-lg bg-mayura-teal/15 text-mayura-teal">
                            <ShieldCheck className="size-4" />
                        </span>
                        <span>Monitoring Kinerja SLA Layanan PST</span>
                    </CardTitle>
                    <CardDescription className="mt-1 text-xs">
                        Persentase tiket selesai tepat waktu dibandingkan
                        standar SLA per jenis layanan.
                    </CardDescription>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                    {overallRate !== null && (
                        <Badge
                            className={`gap-1 font-mono font-bold text-white ${
                                overallRate >= 85
                                    ? 'bg-emerald-600'
                                    : overallRate >= 60
                                      ? 'bg-amber-600'
                                      : 'bg-rose-600'
                            }`}
                        >
                            <CheckCircle2 className="size-3.5" />
                            Kepatuhan {overallRate}%
                        </Badge>
                    )}
                    <Badge variant="outline" className="gap-1 bg-background">
                        <span className="text-muted-foreground">Selesai:</span>
                        <span className="font-mono font-semibold text-foreground">
                            {totalCompleted}
                        </span>
                    </Badge>
                    <Badge variant="outline" className="gap-1 bg-background">
                        <span className="text-muted-foreground">
                            Tepat Waktu:
                        </span>
                        <span className="font-mono font-semibold text-mayura-teal">
                            {totalOnTime}
                        </span>
                    </Badge>
                    <Badge variant="outline" className="gap-1 bg-background">
                        <span className="text-muted-foreground">
                            Terlambat:
                        </span>
                        <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                            {totalLate}
                        </span>
                    </Badge>
                    <Badge variant="outline" className="gap-1 bg-background">
                        <Clock className="size-3 text-muted-foreground" />
                        <span className="font-mono font-semibold text-foreground">
                            {totalInProgress}
                        </span>
                        <span className="text-muted-foreground">berjalan</span>
                    </Badge>
                </div>
            </CardHeader>
            <CardContent className="p-0">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b bg-muted/40 text-xs text-muted-foreground uppercase">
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
                                        className="px-4 py-8 text-center text-muted-foreground"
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
                                              ? 'bg-emerald-500'
                                              : rate >= 60
                                                ? 'bg-amber-500'
                                                : 'bg-rose-500';
                                    const rateTextClass =
                                        rate === null
                                            ? 'text-muted-foreground'
                                            : rate >= 85
                                              ? 'text-emerald-700 dark:text-emerald-400'
                                              : rate >= 60
                                                ? 'text-amber-700 dark:text-amber-400'
                                                : 'text-rose-600 dark:text-rose-400';

                                    return (
                                        <tr
                                            key={row.service_type_id}
                                            className="transition-colors hover:bg-muted/25"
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
                                                    {row.sla_days} hari kerja
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-3 text-center font-mono font-semibold">
                                                {row.completed_total}
                                            </td>
                                            <td className="px-4 py-3 text-center font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                                                {row.on_time}
                                            </td>
                                            <td className="px-4 py-3 text-center font-mono font-semibold text-rose-600 dark:text-rose-400">
                                                {row.late}
                                            </td>
                                            <td className="px-4 py-3 text-center font-mono text-muted-foreground">
                                                {row.in_progress}
                                            </td>
                                            <td className="min-w-48 px-4 py-3">
                                                {rate === null ? (
                                                    <span className="text-xs text-muted-foreground">
                                                        Belum ada tiket selesai
                                                    </span>
                                                ) : (
                                                    <div className="flex items-center gap-2.5">
                                                        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                                                            <div
                                                                className={`h-full rounded-full transition-all ${barColor}`}
                                                                style={{
                                                                    width: `${rate}%`,
                                                                }}
                                                            />
                                                        </div>
                                                        <span
                                                            className={`w-12 text-right font-mono text-xs font-bold ${rateTextClass}`}
                                                        >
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
