import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    ClipboardList,
    Clock,
    FileText,
    Pencil,
    Plus,
    Search,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import InputError from '@/components/input-error';
import { PaginationBar } from '@/components/pagination-bar';
import { ServiceCustomFieldBuilder } from '@/components/ServiceCustomFieldBuilder';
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
import { destroy, index, store, update } from '@/routes/service-types';
import type {
    PaginatedData,
    SatkerSummary,
    SelectOption,
    ServiceCustomField,
    ServiceTypeItem,
} from '@/types';

type Props = {
    serviceTypes: PaginatedData<ServiceTypeItem>;
    filters: {
        search: string;
        category: string;
    };
    categories: SelectOption[];
    satkers: Pick<SatkerSummary, 'id' | 'code' | 'name'>[];
    defaultSatkerId: number | null;
};

type ServiceTypeFormData = {
    satker_id: string;
    category: 'PST' | 'URUSAN_KANTOR';
    name: string;
    sla_days: number;
    sort_order: number;
    requires_document: boolean;
    custom_fields: ServiceCustomField[];
    is_active: boolean;
};

export default function ServiceTypesIndex({
    serviceTypes,
    filters,
    categories,
    satkers,
    defaultSatkerId,
}: Props) {
    const { auth, satkerContext } = usePage().props;
    const permissions = auth.user?.permissions ?? [];
    const isMultiSatker = satkerContext?.multiSatker ?? false;
    const isSuperAdmin = satkerContext?.isSuperAdmin ?? false;
    const showSatkerField = isMultiSatker && isSuperAdmin;
    const canCreate = permissions.includes('service_types.create');
    const canUpdate = permissions.includes('service_types.update');
    const canDelete = permissions.includes('service_types.delete');

    const [search, setSearch] = useState(filters.search);
    const [category, setCategory] = useState(filters.category || 'all');
    const [modalOpen, setModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<ServiceTypeItem | null>(
        null,
    );
    const [deletingItem, setDeletingItem] = useState<ServiceTypeItem | null>(
        null,
    );

    const fallbackSatkerId =
        defaultSatkerId ??
        auth.user?.satker_id ??
        (satkers.length > 0 ? satkers[0].id : null);

    const form = useForm<ServiceTypeFormData>({
        satker_id: fallbackSatkerId ? String(fallbackSatkerId) : '',
        category: 'PST',
        name: '',
        sla_days: 3,
        sort_order: 0,
        requires_document: false,
        custom_fields: [],
        is_active: true,
    });

    const applyFilters = (nextSearch = search, nextCategory = category) => {
        router.get(
            index.url({
                query: {
                    search: nextSearch || undefined,
                    category: nextCategory !== 'all' ? nextCategory : undefined,
                },
            }),
            {},
            { preserveState: true, replace: true },
        );
    };

    const openCreate = () => {
        setEditingItem(null);
        form.setData({
            satker_id: fallbackSatkerId ? String(fallbackSatkerId) : '',
            category: 'PST',
            name: '',
            sla_days: 3,
            sort_order: 0,
            requires_document: false,
            custom_fields: [],
            is_active: true,
        });
        form.clearErrors();
        setModalOpen(true);
    };

    const openEdit = (item: ServiceTypeItem) => {
        setEditingItem(item);
        form.setData({
            satker_id: String(item.satker_id),
            category: item.category,
            name: item.name,
            sla_days: item.sla_days,
            sort_order: item.sort_order ?? 0,
            requires_document: item.requires_document,
            custom_fields: (item.custom_fields ?? []).map((f) => ({
                ...f,
                options: [...(f.options ?? [])],
            })),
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
            <Head title="Jenis Layanan & SLA" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
                            <ClipboardList className="size-6" />
                            <span>Jenis Layanan & Pengaturan SLA</span>
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Konfigurasi jenis layanan PST maupun Urusan Kantor
                            beserta target SLA (hari kerja).
                        </p>
                    </div>
                    {canCreate && (
                        <Button
                            onClick={openCreate}
                            data-test="add-service-type-btn"
                        >
                            <Plus className="mr-1.5 size-4" />
                            Tambah Jenis Layanan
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
                                    placeholder="Cari nama jenis layanan..."
                                    className="pl-9"
                                />
                            </div>
                            <Select
                                value={category}
                                onValueChange={(value) => {
                                    setCategory(value);
                                    applyFilters(search, value);
                                }}
                            >
                                <SelectTrigger className="w-full sm:w-56">
                                    <SelectValue placeholder="Kategori" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        Semua Kategori
                                    </SelectItem>
                                    {categories.map((cat) => (
                                        <SelectItem
                                            key={cat.value}
                                            value={cat.value}
                                        >
                                            {cat.label}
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
                                    <th className="px-4 py-3">Urutan</th>
                                    <th className="px-4 py-3">Kategori</th>
                                    <th className="px-4 py-3">Nama Layanan</th>
                                    {showSatkerField && (
                                        <th className="px-4 py-3">Satker</th>
                                    )}
                                    <th className="px-4 py-3">Target SLA</th>
                                    <th className="px-4 py-3">
                                        Persyaratan &amp; Form Custom
                                    </th>
                                    <th className="px-4 py-3">Status</th>
                                    {(canUpdate || canDelete) && (
                                        <th className="px-4 py-3 text-right">
                                            Aksi
                                        </th>
                                    )}
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {serviceTypes.data.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={
                                                6 +
                                                (showSatkerField ? 1 : 0) +
                                                (canUpdate || canDelete ? 1 : 0)
                                            }
                                            className="px-4 py-8 text-center text-muted-foreground"
                                        >
                                            Belum ada jenis layanan pada konteks
                                            satker ini.
                                        </td>
                                    </tr>
                                ) : (
                                    serviceTypes.data.map((item) => (
                                        <tr
                                            key={item.id}
                                            className="hover:bg-muted/30"
                                        >
                                            <td className="px-4 py-3">
                                                <Badge
                                                    variant="outline"
                                                    className="font-mono text-xs"
                                                >
                                                    #{item.sort_order ?? 0}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-3">
                                                <Badge
                                                    variant={
                                                        item.category === 'PST'
                                                            ? 'default'
                                                            : 'outline'
                                                    }
                                                >
                                                    {item.category}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-3 font-medium">
                                                {item.name}
                                            </td>
                                            {showSatkerField && (
                                                <td className="px-4 py-3 text-xs text-muted-foreground">
                                                    {item.satker
                                                        ? `${item.satker.code} · ${item.satker.name}`
                                                        : '—'}
                                                </td>
                                            )}
                                            <td className="px-4 py-3">
                                                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium">
                                                    <Clock className="size-3.5 text-muted-foreground" />
                                                    {item.sla_days} Hari Kerja
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-xs">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    {item.requires_document ? (
                                                        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                                                            <FileText className="size-3.5" />
                                                            Wajib Lampiran
                                                        </span>
                                                    ) : (
                                                        <span className="text-muted-foreground">
                                                            Opsional
                                                        </span>
                                                    )}
                                                    {(item.custom_fields
                                                        ?.length ?? 0) > 0 && (
                                                        <Badge
                                                            variant="outline"
                                                            className="border-mayura-teal/40 bg-teal-50 text-mayura-teal dark:bg-teal-950/30 dark:text-teal-300"
                                                        >
                                                            {
                                                                item
                                                                    .custom_fields
                                                                    ?.length
                                                            }{' '}
                                                            Isian Custom
                                                        </Badge>
                                                    )}
                                                </div>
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
                                            {(canUpdate || canDelete) && (
                                                <td className="px-4 py-3 text-right">
                                                    <div className="flex justify-end gap-1">
                                                        {canUpdate && (
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                onClick={() =>
                                                                    openEdit(
                                                                        item,
                                                                    )
                                                                }
                                                                title="Edit Layanan"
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
                                                                title="Hapus Layanan"
                                                            >
                                                                <Trash2 className="size-4 text-destructive" />
                                                            </Button>
                                                        )}
                                                    </div>
                                                </td>
                                            )}
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                    <PaginationBar data={serviceTypes} />
                </Card>
            </div>

            <Dialog open={modalOpen} onOpenChange={setModalOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>
                            {editingItem
                                ? 'Edit Jenis Layanan'
                                : 'Tambah Jenis Layanan'}
                        </DialogTitle>
                        <DialogDescription>
                            Tentukan kategori layanan, urutan tampil, target SLA
                            hari kerja, dokumen syarat, dan form isian custom.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {showSatkerField && (
                            <div className="grid gap-2">
                                <Label htmlFor="service-satker">Satker</Label>
                                <Select
                                    value={form.data.satker_id}
                                    onValueChange={(value) =>
                                        form.setData('satker_id', value)
                                    }
                                >
                                    <SelectTrigger id="service-satker">
                                        <SelectValue placeholder="Pilih Satker" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {satkers.map((satker) => (
                                            <SelectItem
                                                key={satker.id}
                                                value={String(satker.id)}
                                            >
                                                {satker.code} — {satker.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.satker_id} />
                            </div>
                        )}

                        <div className="grid gap-2">
                            <Label htmlFor="service-category">Kategori</Label>
                            <Select
                                value={form.data.category}
                                onValueChange={(value) =>
                                    form.setData(
                                        'category',
                                        value as 'PST' | 'URUSAN_KANTOR',
                                    )
                                }
                            >
                                <SelectTrigger id="service-category">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {categories.map((cat) => (
                                        <SelectItem
                                            key={cat.value}
                                            value={cat.value}
                                        >
                                            {cat.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={form.errors.category} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="service-name">Nama Layanan</Label>
                            <Input
                                id="service-name"
                                value={form.data.name}
                                onChange={(e) =>
                                    form.setData('name', e.target.value)
                                }
                                placeholder="Permintaan Data Mikro & Publikasi"
                                maxLength={120}
                                required
                            />
                            <InputError message={form.errors.name} />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="service-sla">
                                    Target SLA (Hari Kerja)
                                </Label>
                                <Input
                                    id="service-sla"
                                    type="number"
                                    min={1}
                                    max={365}
                                    value={form.data.sla_days}
                                    onChange={(e) =>
                                        form.setData(
                                            'sla_days',
                                            Number(e.target.value) || 1,
                                        )
                                    }
                                    required
                                />
                                <InputError message={form.errors.sla_days} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="service-sort-order">
                                    Urutan Tampil (`sort_order`)
                                </Label>
                                <Input
                                    id="service-sort-order"
                                    type="number"
                                    min={0}
                                    max={65535}
                                    value={form.data.sort_order}
                                    onChange={(e) =>
                                        form.setData(
                                            'sort_order',
                                            Number(e.target.value) || 0,
                                        )
                                    }
                                    className="font-mono"
                                />
                                <InputError message={form.errors.sort_order} />
                            </div>
                        </div>

                        <div className="flex flex-col gap-3">
                            <div className="flex items-center space-x-2">
                                <Checkbox
                                    id="service-doc"
                                    checked={form.data.requires_document}
                                    onCheckedChange={(checked) =>
                                        form.setData(
                                            'requires_document',
                                            checked === true,
                                        )
                                    }
                                />
                                <Label htmlFor="service-doc">
                                    Wajib melampirkan dokumen pendukung
                                </Label>
                            </div>

                            <div className="flex items-center space-x-2">
                                <Checkbox
                                    id="service-active"
                                    checked={form.data.is_active}
                                    onCheckedChange={(checked) =>
                                        form.setData(
                                            'is_active',
                                            checked === true,
                                        )
                                    }
                                />
                                <Label htmlFor="service-active">
                                    Layanan aktif
                                </Label>
                            </div>
                        </div>

                        <ServiceCustomFieldBuilder
                            fields={form.data.custom_fields}
                            onChange={(nextFields) =>
                                form.setData('custom_fields', nextFields)
                            }
                            errors={form.errors}
                        />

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
                title="Hapus Jenis Layanan"
                description={`Yakin ingin menghapus layanan ${deletingItem?.name ?? ''}?`}
                deleteUrl={deletingItem ? destroy.url(deletingItem.id) : null}
            />
        </>
    );
}

ServiceTypesIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Jenis Layanan & SLA', href: index() },
    ],
};
