import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Building2,
    Contact,
    Eye,
    Mail,
    Phone,
    Search,
    Trash2,
    X,
} from 'lucide-react';
import { useState } from 'react';
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import { PaginationBar } from '@/components/pagination-bar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { dashboard } from '@/routes';
import { destroy as destroyVisitor, index, show } from '@/routes/visitors';
import type { PaginatedData, VisitorItem } from '@/types';

type Props = {
    visitors: PaginatedData<VisitorItem>;
    filters: {
        search: string;
    };
};

const formatGenderLabel = (gender: 'L' | 'P' | null): string | null => {
    if (gender === 'L') return 'Laki-laki';
    if (gender === 'P') return 'Perempuan';
    return null;
};

export default function VisitorsIndex({ visitors, filters }: Props) {
    const { auth, satkerContext } = usePage().props;
    const roles = auth.user?.roles ?? [];
    const canDelete = roles.includes('super_admin') || roles.includes('admin');
    const showSatkerColumn =
        (satkerContext?.multiSatker ?? false) &&
        (satkerContext?.isSuperAdmin ?? false);

    const [search, setSearch] = useState(filters.search);
    const [deletingVisitor, setDeletingVisitor] = useState<VisitorItem | null>(
        null,
    );

    const applyFilters = (nextSearch = search) => {
        router.get(
            index.url({
                query: {
                    search: nextSearch.trim() || undefined,
                },
            }),
            {},
            { preserveState: true, replace: true },
        );
    };

    const handleReset = () => {
        setSearch('');
        applyFilters('');
    };

    return (
        <>
            <Head title="Data Pengunjung" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
                            <Contact className="size-6 text-mayura-teal" />
                            <span>Data Pengunjung</span>
                        </h1>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                            Direktori tamu &amp; pemohon layanan (unik per nomor
                            WhatsApp) beserta rekap kunjungan dan tiket.
                        </p>
                    </div>
                    <Badge
                        variant="outline"
                        className="w-fit border-mayura-teal/40 bg-teal-50/70 px-3 py-1 text-xs font-semibold text-mayura-teal dark:bg-teal-950/30 dark:text-teal-300"
                    >
                        Total {visitors.total} Pengunjung
                    </Badge>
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
                                    placeholder="Cari nama pengunjung, nomor WA, email, atau nama instansi..."
                                    className="pl-9"
                                />
                            </div>
                            <div className="flex items-center gap-2">
                                <Button type="submit" variant="secondary">
                                    Cari
                                </Button>
                                {(search !== '' || filters.search !== '') && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={handleReset}
                                    >
                                        <X className="mr-1 size-4" />
                                        Reset
                                    </Button>
                                )}
                            </div>
                        </form>
                    </CardContent>
                </Card>

                <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b bg-muted/50 text-xs text-muted-foreground uppercase">
                                <tr>
                                    <th className="px-4 py-3">Pengunjung</th>
                                    <th className="px-4 py-3">Kontak</th>
                                    <th className="px-4 py-3">
                                        Instansi &amp; Profil
                                    </th>
                                    {showSatkerColumn && (
                                        <th className="px-4 py-3">Satker</th>
                                    )}
                                    <th className="px-4 py-3 text-center">
                                        Aktivitas
                                    </th>
                                    <th className="px-4 py-3 text-right">
                                        Aksi
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {visitors.data.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={showSatkerColumn ? 6 : 5}
                                            className="px-4 py-10 text-center text-muted-foreground"
                                        >
                                            Belum ada data pengunjung pada
                                            cakupan ini.
                                        </td>
                                    </tr>
                                ) : (
                                    visitors.data.map((item) => {
                                        const genderLabel = formatGenderLabel(
                                            item.gender,
                                        );
                                        const bioParts = [
                                            genderLabel,
                                            item.birth_year
                                                ? `Lahir ${item.birth_year}`
                                                : null,
                                        ].filter(Boolean);
                                        const profileParts = [
                                            item.occupation,
                                            item.education,
                                        ].filter(Boolean);

                                        return (
                                            <tr
                                                key={item.id}
                                                className="align-top transition-colors hover:bg-muted/30"
                                            >
                                                <td className="px-4 py-3.5">
                                                    <Link
                                                        href={show(item.id)}
                                                        className="font-semibold text-foreground hover:text-mayura-teal hover:underline"
                                                    >
                                                        {item.full_name}
                                                    </Link>
                                                    {bioParts.length > 0 && (
                                                        <div className="mt-0.5 text-xs text-muted-foreground">
                                                            {bioParts.join(
                                                                ' · ',
                                                            )}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5 text-xs">
                                                    <div className="flex items-center gap-1.5 font-mono font-medium text-foreground">
                                                        <Phone className="size-3 shrink-0 text-muted-foreground" />
                                                        <span>
                                                            {item.phone_wa}
                                                        </span>
                                                    </div>
                                                    {item.email && (
                                                        <div className="mt-1 flex items-center gap-1.5 text-muted-foreground">
                                                            <Mail className="size-3 shrink-0" />
                                                            <span className="max-w-[200px] truncate">
                                                                {item.email}
                                                            </span>
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5 text-xs">
                                                    <div className="flex items-center gap-1.5 font-medium text-foreground">
                                                        <Building2 className="size-3.5 shrink-0 text-muted-foreground" />
                                                        <span>
                                                            {item.institution_name ||
                                                                '—'}
                                                        </span>
                                                    </div>
                                                    {profileParts.length >
                                                        0 && (
                                                        <div className="mt-1 text-muted-foreground">
                                                            {profileParts.join(
                                                                ' · ',
                                                            )}
                                                        </div>
                                                    )}
                                                </td>
                                                {showSatkerColumn && (
                                                    <td className="px-4 py-3.5 text-xs text-muted-foreground">
                                                        {item.satker
                                                            ? `${item.satker.code} · ${item.satker.name}`
                                                            : '—'}
                                                    </td>
                                                )}
                                                <td className="px-4 py-3.5">
                                                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                                                        <Badge
                                                            variant="outline"
                                                            className="font-mono text-[11px]"
                                                        >
                                                            {item.visits_count}{' '}
                                                            kunjungan
                                                        </Badge>
                                                        <Badge
                                                            variant="secondary"
                                                            className="font-mono text-[11px]"
                                                        >
                                                            {
                                                                item.service_requests_count
                                                            }{' '}
                                                            tiket
                                                        </Badge>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3.5 text-right">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            asChild
                                                        >
                                                            <Link
                                                                href={show(
                                                                    item.id,
                                                                )}
                                                            >
                                                                <Eye className="mr-1.5 size-3.5" />
                                                                Histori
                                                            </Link>
                                                        </Button>
                                                        {canDelete && (
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="icon"
                                                                disabled={
                                                                    item.service_requests_count >
                                                                    0
                                                                }
                                                                onClick={() =>
                                                                    setDeletingVisitor(
                                                                        item,
                                                                    )
                                                                }
                                                                title={
                                                                    item.service_requests_count >
                                                                    0
                                                                        ? 'Pengunjung yang memiliki tiket layanan tidak dapat dihapus'
                                                                        : 'Hapus Data Pengunjung'
                                                                }
                                                                data-test={`delete-visitor-${item.id}`}
                                                            >
                                                                <Trash2 className="size-4 text-destructive" />
                                                            </Button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                    <PaginationBar data={visitors} />
                </Card>
            </div>

            <ConfirmDeleteDialog
                open={deletingVisitor !== null}
                onOpenChange={(open) => {
                    if (!open) setDeletingVisitor(null);
                }}
                title="Hapus Data Pengunjung"
                description={
                    deletingVisitor && deletingVisitor.visits_count > 0
                        ? `Yakin ingin menghapus data pengunjung ${deletingVisitor.full_name} (${deletingVisitor.phone_wa})? Seluruh ${deletingVisitor.visits_count} riwayat kunjungan pengunjung ini juga akan dihapus.`
                        : `Yakin ingin menghapus data pengunjung ${deletingVisitor?.full_name ?? ''} (${deletingVisitor?.phone_wa ?? ''})?`
                }
                deleteUrl={
                    deletingVisitor
                        ? destroyVisitor.url(deletingVisitor.id)
                        : null
                }
            />
        </>
    );
}

VisitorsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Data Pengunjung', href: index() },
    ],
};
