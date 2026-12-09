import { Head, Link, router, usePage } from '@inertiajs/react';
import { Contact, Eye, Search } from 'lucide-react';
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
import { dashboard } from '@/routes';
import { index, show } from '@/routes/visitors';
import type { PaginatedData, SelectOption, VisitorItem } from '@/types';

type Props = {
    visitors: PaginatedData<VisitorItem>;
    filters: {
        search: string;
        institution_type: string;
    };
    institutionTypes: SelectOption[];
};

export default function VisitorsIndex({
    visitors,
    filters,
    institutionTypes,
}: Props) {
    const { satkerContext } = usePage().props;
    const showSatkerColumn =
        (satkerContext?.multiSatker ?? false) &&
        (satkerContext?.isSuperAdmin ?? false);

    const [search, setSearch] = useState(filters.search);
    const [institutionType, setInstitutionType] = useState(
        filters.institution_type || 'all',
    );

    const applyFilters = (
        nextSearch = search,
        nextInstitutionType = institutionType,
    ) => {
        router.get(
            index.url({
                query: {
                    search: nextSearch || undefined,
                    institution_type:
                        nextInstitutionType !== 'all'
                            ? nextInstitutionType
                            : undefined,
                },
            }),
            {},
            { preserveState: true, replace: true },
        );
    };

    return (
        <>
            <Head title="Data Pengunjung" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
                        <Contact className="size-6" />
                        <span>Data Pengunjung</span>
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Direktori tamu &amp; pemohon layanan (unik per nomor
                        WhatsApp) beserta rekap aktivitas.
                    </p>
                </div>

                <Card>
                    <CardContent className="p-4">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilters();
                            }}
                            className="flex flex-col gap-3 sm:flex-row sm:items-center"
                        >
                            <div className="relative flex-1">
                                <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari nama, nomor WA, email, atau nama instansi..."
                                    className="pl-9"
                                />
                            </div>
                            <Select
                                value={institutionType}
                                onValueChange={(value) => {
                                    setInstitutionType(value);
                                    applyFilters(search, value);
                                }}
                            >
                                <SelectTrigger className="w-full sm:w-56">
                                    <SelectValue placeholder="Kategori Instansi" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        Semua Kategori Instansi
                                    </SelectItem>
                                    {institutionTypes.map((type) => (
                                        <SelectItem
                                            key={type.value}
                                            value={type.value}
                                        >
                                            {type.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Button type="submit" variant="secondary">
                                Cari
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                <Card>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b bg-muted/50 text-xs text-muted-foreground uppercase">
                                <tr>
                                    <th className="px-4 py-3">Pengunjung</th>
                                    <th className="px-4 py-3">Kontak WA</th>
                                    <th className="px-4 py-3">
                                        Instansi &amp; Jabatan
                                    </th>
                                    {showSatkerColumn && (
                                        <th className="px-4 py-3">Satker</th>
                                    )}
                                    <th className="px-4 py-3">Kunjungan</th>
                                    <th className="px-4 py-3">Tiket Layanan</th>
                                    <th className="px-4 py-3 text-right">
                                        Aksi
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {visitors.data.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={showSatkerColumn ? 7 : 6}
                                            className="px-4 py-8 text-center text-muted-foreground"
                                        >
                                            Belum ada data pengunjung pada
                                            cakupan ini.
                                        </td>
                                    </tr>
                                ) : (
                                    visitors.data.map((item) => (
                                        <tr
                                            key={item.id}
                                            className="hover:bg-muted/30"
                                        >
                                            <td className="px-4 py-3">
                                                <div className="font-medium">
                                                    {item.full_name}
                                                </div>
                                                <div className="text-xs text-muted-foreground">
                                                    {item.email ?? '—'}
                                                    {item.gender
                                                        ? ` · ${item.gender}`
                                                        : ''}
                                                    {item.birth_year
                                                        ? ` · Lahir ${item.birth_year}`
                                                        : ''}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 font-mono text-xs">
                                                {item.phone_wa}
                                            </td>
                                            <td className="px-4 py-3">
                                                <Badge
                                                    variant="outline"
                                                    className="mb-1 text-[11px]"
                                                >
                                                    {item.institution_type}
                                                </Badge>
                                                <div className="text-xs text-muted-foreground">
                                                    {item.institution_name ??
                                                        '—'}
                                                    {item.occupation
                                                        ? ` · ${item.occupation}`
                                                        : ''}
                                                    {item.education
                                                        ? ` · ${item.education}`
                                                        : ''}
                                                </div>
                                            </td>
                                            {showSatkerColumn && (
                                                <td className="px-4 py-3 text-xs text-muted-foreground">
                                                    {item.satker
                                                        ? `${item.satker.code} · ${item.satker.name}`
                                                        : '—'}
                                                </td>
                                            )}
                                            <td className="px-4 py-3 font-medium">
                                                {item.visits_count} kali
                                            </td>
                                            <td className="px-4 py-3 font-medium">
                                                {item.service_requests_count}{' '}
                                                tiket
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    asChild
                                                >
                                                    <Link href={show(item.id)}>
                                                        <Eye className="mr-1.5 size-3.5" />
                                                        Histori
                                                    </Link>
                                                </Button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                    <PaginationBar data={visitors} />
                </Card>
            </div>
        </>
    );
}

VisitorsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Data Pengunjung', href: index() },
    ],
};
