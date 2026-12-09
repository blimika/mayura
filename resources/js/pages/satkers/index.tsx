import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Building2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import InputError from '@/components/input-error';
import { PaginationBar } from '@/components/pagination-bar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { destroy, index, store, update } from '@/routes/satkers';
import type { PaginatedData, SatkerItem } from '@/types';

type Props = {
    satkers: PaginatedData<SatkerItem>;
    filters: {
        search: string;
        status: string;
    };
};

type SatkerFormData = {
    code: string;
    slug: string;
    name: string;
    address: string;
    phone: string;
    logo_url: string;
    is_active: boolean;
};

export default function SatkersIndex({ satkers, filters }: Props) {
    const { auth } = usePage().props;
    const permissions = auth.user?.permissions ?? [];
    const canCreate = permissions.includes('satkers.create');
    const canUpdate = permissions.includes('satkers.update');
    const canDelete = permissions.includes('satkers.delete');

    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status || 'all');
    const [modalOpen, setModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<SatkerItem | null>(null);
    const [deletingItem, setDeletingItem] = useState<SatkerItem | null>(null);

    const form = useForm<SatkerFormData>({
        code: '',
        slug: '',
        name: '',
        address: '',
        phone: '',
        logo_url: '',
        is_active: true,
    });

    const applyFilters = (nextSearch = search, nextStatus = status) => {
        router.get(
            index.url({
                query: {
                    search: nextSearch || undefined,
                    status: nextStatus !== 'all' ? nextStatus : undefined,
                },
            }),
            {},
            { preserveState: true, replace: true },
        );
    };

    const openCreate = () => {
        setEditingItem(null);
        form.setData({
            code: '',
            slug: '',
            name: '',
            address: '',
            phone: '',
            logo_url: '',
            is_active: true,
        });
        form.clearErrors();
        setModalOpen(true);
    };

    const openEdit = (item: SatkerItem) => {
        setEditingItem(item);
        form.setData({
            code: item.code,
            slug: item.slug,
            name: item.name,
            address: item.address,
            phone: item.phone,
            logo_url: item.logo_url ?? '',
            is_active: item.is_active,
        });
        form.clearErrors();
        setModalOpen(true);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (editingItem) {
            form.put(update.url(editingItem.id), {
                preserveScroll: true,
                onSuccess: () => setModalOpen(false),
            });
            return;
        }

        form.post(store.url(), {
            preserveScroll: true,
            onSuccess: () => setModalOpen(false),
        });
    };

    return (
        <>
            <Head title="Master Data Satker" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
                            <Building2 className="size-6" />
                            <span>Master Data Satker</span>
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Kelola Satuan Kerja (BPS Provinsi/Kabupaten/Kota)
                            dalam ekosistem multi-satker MAYURA.
                        </p>
                    </div>
                    {canCreate && (
                        <Button onClick={openCreate} data-test="add-satker-btn">
                            <Plus className="mr-1.5 size-4" />
                            Tambah Satker
                        </Button>
                    )}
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
                                    placeholder="Cari kode satker, slug, atau nama..."
                                    className="pl-9"
                                />
                            </div>
                            <Select
                                value={status}
                                onValueChange={(value) => {
                                    setStatus(value);
                                    applyFilters(search, value);
                                }}
                            >
                                <SelectTrigger className="w-full sm:w-44">
                                    <SelectValue placeholder="Status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        Semua Status
                                    </SelectItem>
                                    <SelectItem value="active">
                                        Aktif
                                    </SelectItem>
                                    <SelectItem value="inactive">
                                        Nonaktif
                                    </SelectItem>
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
                                    <th className="px-4 py-3">Kode</th>
                                    <th className="px-4 py-3">Nama Satker</th>
                                    <th className="px-4 py-3">Slug URL</th>
                                    <th className="px-4 py-3">Telepon</th>
                                    <th className="px-4 py-3">Statistik</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">
                                        Aksi
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {satkers.data.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={7}
                                            className="px-4 py-8 text-center text-muted-foreground"
                                        >
                                            Belum ada data satker yang sesuai.
                                        </td>
                                    </tr>
                                ) : (
                                    satkers.data.map((item) => (
                                        <tr
                                            key={item.id}
                                            className="hover:bg-muted/30"
                                        >
                                            <td className="px-4 py-3 font-mono font-medium">
                                                {item.code}
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="font-medium">
                                                    {item.name}
                                                </div>
                                                <div className="line-clamp-1 text-xs text-muted-foreground">
                                                    {item.address}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 font-mono text-xs">
                                                /{item.slug}
                                            </td>
                                            <td className="px-4 py-3 text-xs">
                                                {item.phone}
                                            </td>
                                            <td className="px-4 py-3 text-xs text-muted-foreground">
                                                {item.units_count ?? 0} unit ·{' '}
                                                {item.users_count ?? 0} pegawai
                                            </td>
                                            <td className="px-4 py-3">
                                                <Badge
                                                    variant={
                                                        item.is_active
                                                            ? 'default'
                                                            : 'secondary'
                                                    }
                                                >
                                                    {item.is_active
                                                        ? 'Aktif'
                                                        : 'Nonaktif'}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="flex justify-end gap-1">
                                                    {canUpdate && (
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() =>
                                                                openEdit(item)
                                                            }
                                                            title="Edit Satker"
                                                        >
                                                            <Pencil className="size-4" />
                                                        </Button>
                                                    )}
                                                    {canDelete && (
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() =>
                                                                setDeletingItem(
                                                                    item,
                                                                )
                                                            }
                                                            title="Hapus Satker"
                                                        >
                                                            <Trash2 className="size-4 text-destructive" />
                                                        </Button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                    <PaginationBar data={satkers} />
                </Card>
            </div>

            <Dialog open={modalOpen} onOpenChange={setModalOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>
                            {editingItem ? 'Edit Satker' : 'Tambah Satker'}
                        </DialogTitle>
                        <DialogDescription>
                            Lengkapi kode resmi BPS, slug URL satker, dan kontak
                            kantor.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="satker-code">Kode Satker</Label>
                                <Input
                                    id="satker-code"
                                    value={form.data.code}
                                    onChange={(e) =>
                                        form.setData('code', e.target.value)
                                    }
                                    placeholder="5271"
                                    maxLength={10}
                                    required
                                />
                                <InputError message={form.errors.code} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="satker-slug">Slug</Label>
                                <Input
                                    id="satker-slug"
                                    value={form.data.slug}
                                    onChange={(e) =>
                                        form.setData('slug', e.target.value)
                                    }
                                    placeholder="mataram"
                                    maxLength={60}
                                    required
                                />
                                <InputError message={form.errors.slug} />
                            </div>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="satker-name">Nama Satker</Label>
                            <Input
                                id="satker-name"
                                value={form.data.name}
                                onChange={(e) =>
                                    form.setData('name', e.target.value)
                                }
                                placeholder="BPS Kota Mataram"
                                maxLength={150}
                                required
                            />
                            <InputError message={form.errors.name} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="satker-address">
                                Alamat Kantor
                            </Label>
                            <textarea
                                id="satker-address"
                                value={form.data.address}
                                onChange={(e) =>
                                    form.setData('address', e.target.value)
                                }
                                rows={3}
                                required
                                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                                placeholder="Jl. Raya Pemuda No. ..."
                            />
                            <InputError message={form.errors.address} />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="satker-phone">Telepon</Label>
                                <Input
                                    id="satker-phone"
                                    value={form.data.phone}
                                    onChange={(e) =>
                                        form.setData('phone', e.target.value)
                                    }
                                    placeholder="(0370) 635785"
                                    maxLength={30}
                                    required
                                />
                                <InputError message={form.errors.phone} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="satker-logo">
                                    Logo URL (Opsional)
                                </Label>
                                <Input
                                    id="satker-logo"
                                    value={form.data.logo_url}
                                    onChange={(e) =>
                                        form.setData('logo_url', e.target.value)
                                    }
                                    placeholder="https://..."
                                />
                                <InputError message={form.errors.logo_url} />
                            </div>
                        </div>

                        <div className="flex items-center space-x-2">
                            <Checkbox
                                id="satker-active"
                                checked={form.data.is_active}
                                onCheckedChange={(checked) =>
                                    form.setData('is_active', checked === true)
                                }
                            />
                            <Label htmlFor="satker-active">Satker aktif</Label>
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setModalOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {form.processing ? 'Menyimpan...' : 'Simpan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <ConfirmDeleteDialog
                open={deletingItem !== null}
                onOpenChange={(open) => {
                    if (!open) setDeletingItem(null);
                }}
                title="Hapus Satker"
                description={`Yakin ingin menghapus ${deletingItem?.name ?? ''}? Tindakan ini tidak dapat dibatalkan.`}
                deleteUrl={deletingItem ? destroy.url(deletingItem.id) : null}
            />
        </>
    );
}

SatkersIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Satker', href: index() },
    ],
};
