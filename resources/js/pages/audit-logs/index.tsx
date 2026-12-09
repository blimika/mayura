import { Head, router, usePage } from '@inertiajs/react';
import { History, Search } from 'lucide-react';
import { useState } from 'react';
import { PaginationBar } from '@/components/pagination-bar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { index } from '@/routes/audit-logs';
import type { AuditLogItem, PaginatedData } from '@/types';

type Props = {
    logs: PaginatedData<AuditLogItem>;
    filters: {
        search: string;
        action: string;
        entity_name: string;
    };
    actions: string[];
    entities: string[];
};

export default function AuditLogsIndex({
    logs,
    filters,
    actions,
    entities,
}: Props) {
    const { satkerContext } = usePage().props;
    const isMultiSatker = satkerContext?.multiSatker ?? false;
    const [search, setSearch] = useState(filters.search);
    const [actionFilter, setActionFilter] = useState(filters.action || 'all');
    const [entityFilter, setEntityFilter] = useState(
        filters.entity_name || 'all',
    );

    const applyFilters = (
        overrides: Partial<{
            search: string;
            action: string;
            entity_name: string;
        }> = {},
    ) => {
        const nextSearch = overrides.search ?? search;
        const nextAction = overrides.action ?? actionFilter;
        const nextEntity = overrides.entity_name ?? entityFilter;

        router.get(
            index.url({
                query: {
                    ...(nextSearch.trim() ? { search: nextSearch.trim() } : {}),
                    ...(nextAction !== 'all' ? { action: nextAction } : {}),
                    ...(nextEntity !== 'all'
                        ? { entity_name: nextEntity }
                        : {}),
                },
            }),
            {},
            { preserveState: true, replace: true },
        );
    };

    return (
        <>
            <Head title="Audit Log Aktivitas" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
                        <History className="size-6" />
                        <span>Audit Log Aktivitas Sistem</span>
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Jejak perubahan role, disposisi &amp; status tiket,
                        verifikasi undangan, serta aksi operasional penting.
                    </p>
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
                                    placeholder="Cari pelaku, aksi, entitas, atau IP address..."
                                    className="pl-9"
                                />
                            </div>
                            <div className="md:col-span-3">
                                <Select
                                    value={actionFilter}
                                    onValueChange={(value) => {
                                        setActionFilter(value);
                                        applyFilters({ action: value });
                                    }}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Filter Aksi" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            Semua Aksi
                                        </SelectItem>
                                        {actions.map((act) => (
                                            <SelectItem key={act} value={act}>
                                                {act}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="md:col-span-3">
                                <Select
                                    value={entityFilter}
                                    onValueChange={(value) => {
                                        setEntityFilter(value);
                                        applyFilters({ entity_name: value });
                                    }}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Filter Entitas" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            Semua Entitas
                                        </SelectItem>
                                        {entities.map((ent) => (
                                            <SelectItem key={ent} value={ent}>
                                                {ent}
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

                {/* Table */}
                <Card>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/50 text-xs text-muted-foreground uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Waktu</th>
                                        <th className="px-4 py-3">Pelaku</th>
                                        <th className="px-4 py-3">Aksi</th>
                                        <th className="px-4 py-3">
                                            Entitas &amp; ID
                                        </th>
                                        <th className="px-4 py-3">Detail</th>
                                        <th className="px-4 py-3">IP</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {logs.data.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={6}
                                                className="px-4 py-8 text-center text-muted-foreground"
                                            >
                                                Belum ada entri audit log yang
                                                cocok.
                                            </td>
                                        </tr>
                                    ) : (
                                        logs.data.map((log) => (
                                            <tr
                                                key={log.id}
                                                className="hover:bg-muted/20"
                                            >
                                                <td className="px-4 py-3 align-top text-xs whitespace-nowrap text-muted-foreground">
                                                    {formatRequestDateTime(
                                                        log.created_at,
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 align-top text-xs">
                                                    <div className="font-medium">
                                                        {log.user?.full_name ??
                                                            'Sistem / Publik'}
                                                    </div>
                                                    {isMultiSatker &&
                                                        log.satker && (
                                                            <div className="text-muted-foreground">
                                                                {
                                                                    log.satker
                                                                        .code
                                                                }
                                                            </div>
                                                        )}
                                                </td>
                                                <td className="px-4 py-3 align-top">
                                                    <Badge variant="outline">
                                                        {log.action}
                                                    </Badge>
                                                </td>
                                                <td className="px-4 py-3 align-top font-mono text-xs">
                                                    {log.entity_name}
                                                    {log.entity_id
                                                        ? `#${log.entity_id}`
                                                        : ''}
                                                </td>
                                                <td className="max-w-md px-4 py-3 align-top text-xs">
                                                    {log.changes_json ? (
                                                        <details>
                                                            <summary className="cursor-pointer font-medium text-primary hover:underline">
                                                                Lihat Payload
                                                            </summary>
                                                            <pre className="mt-1.5 max-h-40 overflow-auto rounded border bg-muted/40 p-2 font-mono text-[11px]">
                                                                {JSON.stringify(
                                                                    log.changes_json,
                                                                    null,
                                                                    2,
                                                                )}
                                                            </pre>
                                                        </details>
                                                    ) : (
                                                        <span className="text-muted-foreground">
                                                            —
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 align-top font-mono text-xs text-muted-foreground">
                                                    {log.ip_address ?? '—'}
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

AuditLogsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Audit Log', href: index() },
    ],
};
