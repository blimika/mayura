import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Network,
    Pencil,
    Plus,
    PowerOff,
    Search,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { PaginationBar } from '@/components/pagination-bar';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
import { destroy, index, store, update } from '@/routes/units';
import type { PaginatedData, SatkerSummary, UnitItem } from '@/types';

type SimpleUnitOption = {
    id: number;
    satker_id: number;
    code: string;
    name: string;
    is_active: boolean;
};

type Props = {
    units: PaginatedData<UnitItem>;
    allUnits: SimpleUnitOption[];
    filters: {
        search: string;
        status: string;
    };
    satkers: Pick<SatkerSummary, 'id' | 'code' | 'name'>[];
    defaultSatkerId: number | null;
};

type UnitFormData = {
    satker_id: string;
    code: string;
    name: string;
    is_pst: boolean;
    is_active: boolean;
};

const getUnitUsageBadges = (item: UnitItem): string[] => {
    const parts: string[] = [];
    if ((item.users_count ?? 0) > 0) {
        parts.push(`${item.users_count} pegawai`);
    }
    if ((item.visits_count ?? 0) > 0) {
        parts.push(`${item.visits_count} kunjungan`);
    }
    if ((item.assigned_requests_count ?? 0) > 0) {
        parts.push(`${item.assigned_requests_count} tiket`);
    }
    if ((item.events_count ?? 0) > 0) {
        parts.push(`${item.events_count} event`);
    }
    return parts;
};

export default function UnitsIndex({
    units,
    allUnits,
    filters,
    satkers,
    defaultSatkerId,
}: Props) {
    const { auth, satkerContext } = usePage().props;
    const permissions = auth.user?.permissions ?? [];
    const isMultiSatker = satkerContext?.multiSatker ?? false;
    const isSuperAdmin = satkerContext?.isSuperAdmin ?? false;
    const showSatkerField = isMultiSatker && isSuperAdmin;
    const canCreate = permissions.includes('units.create');
    const canUpdate = permissions.includes('units.update');
    const canDelete = permissions.includes('units.delete');

    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status || 'all');
    const [modalOpen, setModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<UnitItem | null>(null);
    const [deletingItem, setDeletingItem] = useState<UnitItem | null>(null);
    const [reassignUnitId, setReassignUnitId] = useState<string>('detach');
    const [deletingBusy, setDeletingBusy] = useState(false);

    const fallbackSatkerId =
        defaultSatkerId ??
        auth.user?.satker_id ??
        (satkers.length > 0 ? satkers[0].id : null);

    const form = useForm<UnitFormData>({
        satker_id: fallbackSatkerId ? String(fallbackSatkerId) : '',
        code: '',
        name: '',
        is_pst: false,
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
            satker_id: fallbackSatkerId ? String(fallbackSatkerId) : '',
            code: '',
            name: '',
            is_pst: false,
            is_active: true,
        });
        form.clearErrors();
        setModalOpen(true);
    };

    const openEdit = (item: UnitItem) => {
        setEditingItem(item);
        form.setData({
            satker_id: String(item.satker_id),
            code: item.code,
            name: item.name,
            is_pst: item.is_pst,
            is_active: item.is_active,
        });
        form.clearErrors();
        setModalOpen(true);
    };

    const openDeleteDialog = (item: UnitItem) => {
        setDeletingItem(item);
        setReassignUnitId('detach');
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

    const handleDeactivateDeletingUnit = () => {
        if (!deletingItem) return;
        setDeletingBusy(true);
        router.put(
            update.url(deletingItem.id),
            {
                satker_id: deletingItem.satker_id,
                code: deletingItem.code,
                name: deletingItem.name,
                is_pst: deletingItem.is_pst,
                is_active: false,
            },
            {
                preserveScroll: true,
                onSuccess: () => setDeletingItem(null),
                onFinish: () => setDeletingBusy(false),
            },
        );
    };

    const handleConfirmDelete = () => {
        if (!deletingItem) return;
        const usageParts = getUnitUsageBadges(deletingItem);
        const hasRelations = usageParts.length > 0;

        setDeletingBusy(true);
        router.delete(destroy.url(deletingItem.id), {
            data: hasRelations
                ? {
                      force: true,
                      reassign_to_unit_id:
                          reassignUnitId !== 'detach'
                              ? Number(reassignUnitId)
                              : null,
                  }
                : {},
            preserveScroll: true,
            onSuccess: () => setDeletingItem(null),
            onFinish: () => setDeletingBusy(false),
        });
    };

    const deletingUsageParts = deletingItem
        ? getUnitUsageBadges(deletingItem)
        : [];
    const deletingHasRelations = deletingUsageParts.length > 0;
    const reassignOptions = deletingItem
        ? allUnits.filter(
              (u) =>
                  u.satker_id === deletingItem.satker_id &&
                  u.id !== deletingItem.id,
          )
        : [];

    return (
        <>
            <Head title="Master Unit Kerja" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
                            <Network className="size-6" />
                            <span>Master Unit Kerja</span>
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Daftar unit kerja / fungsi tujuan tamu dan
                            penanggung jawab layanan.
                        </p>
                    </div>
                    {canCreate && (
                        <Button onClick={openCreate} data-test="add-unit-btn">
                            <Plus className="mr-1.5 size-4" />
                            Tambah Unit Kerja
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
                                    placeholder="Cari kode atau nama unit kerja..."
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
                                    <th className="px-4 py-3">
                                        Nama Unit Kerja
                                    </th>
                                    {showSatkerField && (
                                        <th className="px-4 py-3">Satker</th>
                                    )}
                                    <th className="px-4 py-3">Tipe</th>
                                    <th className="px-4 py-3">
                                        Penggunaan / Relasi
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
                                {units.data.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={
                                                5 +
                                                (showSatkerField ? 1 : 0) +
                                                (canUpdate || canDelete ? 1 : 0)
                                            }
                                            className="px-4 py-8 text-center text-muted-foreground"
                                        >
                                            Belum ada unit kerja pada konteks
                                            satker ini.
                                        </td>
                                    </tr>
                                ) : (
                                    units.data.map((item) => {
                                        const usageParts =
                                            getUnitUsageBadges(item);

                                        return (
                                            <tr
                                                key={item.id}
                                                className="hover:bg-muted/30"
                                            >
                                                <td className="px-4 py-3 font-mono font-medium">
                                                    {item.code}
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
                                                    {item.is_pst ? (
                                                        <Badge variant="outline">
                                                            Unit PST
                                                        </Badge>
                                                    ) : (
                                                        <span className="text-xs text-muted-foreground">
                                                            Fungsi / Bagian
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3">
                                                    {usageParts.length === 0 ? (
                                                        <span className="text-xs text-muted-foreground">
                                                            Belum dipakai
                                                        </span>
                                                    ) : (
                                                        <div className="flex flex-wrap gap-1">
                                                            {usageParts.map(
                                                                (part) => (
                                                                    <Badge
                                                                        key={
                                                                            part
                                                                        }
                                                                        variant="secondary"
                                                                        className="text-[11px] font-normal"
                                                                    >
                                                                        {part}
                                                                    </Badge>
                                                                ),
                                                            )}
                                                        </div>
                                                    )}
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
                                                                    title="Edit Unit"
                                                                >
                                                                    <Pencil className="size-4" />
                                                                </Button>
                                                            )}
                                                            {canDelete && (
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    onClick={() =>
                                                                        openDeleteDialog(
                                                                            item,
                                                                        )
                                                                    }
                                                                    title="Hapus Unit"
                                                                    data-test={`delete-unit-${item.id}`}
                                                                >
                                                                    <Trash2 className="size-4 text-destructive" />
                                                                </Button>
                                                            )}
                                                        </div>
                                                    </td>
                                                )}
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                    <PaginationBar data={units} />
                </Card>
            </div>

            {/* Modal Tambah / Edit Unit Kerja */}
            <Dialog open={modalOpen} onOpenChange={setModalOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {editingItem
                                ? 'Edit Unit Kerja'
                                : 'Tambah Unit Kerja'}
                        </DialogTitle>
                        <DialogDescription>
                            Atur kode unik per satker dan tandai bila unit
                            merupakan Pelayanan Statistik Terpadu (PST).
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {showSatkerField && (
                            <div className="grid gap-2">
                                <Label htmlFor="unit-satker">Satker</Label>
                                <Select
                                    value={form.data.satker_id}
                                    onValueChange={(value) =>
                                        form.setData('satker_id', value)
                                    }
                                >
                                    <SelectTrigger id="unit-satker">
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
                            <Label htmlFor="unit-code">Kode Unit</Label>
                            <Input
                                id="unit-code"
                                value={form.data.code}
                                onChange={(e) =>
                                    form.setData(
                                        'code',
                                        e.target.value.toUpperCase(),
                                    )
                                }
                                placeholder="PST / IPDS / UMUM"
                                maxLength={20}
                                required
                            />
                            <InputError message={form.errors.code} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="unit-name">Nama Unit Kerja</Label>
                            <Input
                                id="unit-name"
                                value={form.data.name}
                                onChange={(e) =>
                                    form.setData('name', e.target.value)
                                }
                                placeholder="Pelayanan Statistik Terpadu"
                                maxLength={100}
                                required
                            />
                            <InputError message={form.errors.name} />
                        </div>

                        <div className="flex flex-col gap-3">
                            <div className="flex items-center space-x-2">
                                <Checkbox
                                    id="unit-pst"
                                    checked={form.data.is_pst}
                                    onCheckedChange={(checked) =>
                                        form.setData('is_pst', checked === true)
                                    }
                                />
                                <Label htmlFor="unit-pst">
                                    Unit Layanan PST
                                </Label>
                            </div>

                            <div className="flex items-center space-x-2">
                                <Checkbox
                                    id="unit-active"
                                    checked={form.data.is_active}
                                    onCheckedChange={(checked) =>
                                        form.setData(
                                            'is_active',
                                            checked === true,
                                        )
                                    }
                                />
                                <Label htmlFor="unit-active">Unit aktif</Label>
                            </div>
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

            {/* Modal Hapus Unit Kerja (mendukung Nonaktifkan, Pindah Relasi, atau Lepas Relasi) */}
            <Dialog
                open={deletingItem !== null}
                onOpenChange={(open) => {
                    if (!open && !deletingBusy) {
                        setDeletingItem(null);
                    }
                }}
            >
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>
                            Hapus Unit Kerja — {deletingItem?.name}
                        </DialogTitle>
                        <DialogDescription>
                            {deletingHasRelations
                                ? 'Unit kerja ini masih terhubung dengan data operasional. Pilih apakah ingin menonaktifkan saja atau tetap menghapusnya.'
                                : `Yakin ingin menghapus unit kerja "${deletingItem?.name ?? ''}" (${deletingItem?.code ?? ''})?`}
                        </DialogDescription>
                    </DialogHeader>

                    {deletingHasRelations && (
                        <div className="space-y-4">
                            <Alert className="border-amber-300 bg-amber-50/75 dark:border-amber-800 dark:bg-amber-950/30">
                                <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
                                <AlertTitle className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                                    Unit Masih Terhubung Data Terkait
                                </AlertTitle>
                                <AlertDescription className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                                    Data yang masih merujuk unit ini:{' '}
                                    <strong>
                                        {deletingUsageParts.join(', ')}
                                    </strong>
                                    . Data tersebut tidak akan ikut terhapus
                                    jika unit ini dihapus.
                                </AlertDescription>
                            </Alert>

                            <div className="grid gap-2">
                                <Label htmlFor="unit-reassign-select">
                                    Penanganan Data Terkait Saat Dihapus
                                </Label>
                                <Select
                                    value={reassignUnitId}
                                    onValueChange={setReassignUnitId}
                                >
                                    <SelectTrigger
                                        id="unit-reassign-select"
                                        data-test="unit-reassign-select"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="detach">
                                            Lepaskan relasi (kosongkan unit pada
                                            data terkait)
                                        </SelectItem>
                                        {reassignOptions.map((opt) => (
                                            <SelectItem
                                                key={opt.id}
                                                value={String(opt.id)}
                                            >
                                                Pindahkan ke: [{opt.code}]{' '}
                                                {opt.name}
                                                {!opt.is_active
                                                    ? ' (Nonaktif)'
                                                    : ''}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <p className="text-xs text-muted-foreground">
                                    Jika ingin mempertahankan riwayat nama unit
                                    lama tanpa muncul di form baru, gunakan
                                    tombol <strong>Nonaktifkan Saja</strong>.
                                </p>
                            </div>
                        </div>
                    )}

                    <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-end">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={deletingBusy}
                            onClick={() => setDeletingItem(null)}
                        >
                            Batal
                        </Button>
                        {deletingHasRelations &&
                            canUpdate &&
                            deletingItem?.is_active && (
                                <Button
                                    type="button"
                                    variant="secondary"
                                    disabled={deletingBusy}
                                    onClick={handleDeactivateDeletingUnit}
                                    data-test="deactivate-unit-instead-btn"
                                >
                                    <PowerOff className="mr-1.5 size-4" />
                                    Nonaktifkan Saja
                                </Button>
                            )}
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={deletingBusy}
                            onClick={handleConfirmDelete}
                            data-test="confirm-delete-unit-btn"
                        >
                            <Trash2 className="mr-1.5 size-4" />
                            {deletingBusy
                                ? 'Memproses...'
                                : deletingHasRelations
                                  ? 'Tetap Hapus Unit'
                                  : 'Hapus Unit'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

UnitsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Unit Kerja', href: index() },
    ],
};
