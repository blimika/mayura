import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    FileSpreadsheet,
    Pencil,
    Plus,
    Search,
    Trash2,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import {
    ExcelImportDialog,
    ExcelImportSummaryAlert,
    type ExcelImportSummary,
} from '@/components/excel-import-dialog';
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
import { formatRequestDateTime } from '@/lib/service-request-badges';
import { dashboard } from '@/routes';
import {
    destroy,
    importMethod,
    importTemplate,
    index,
    store,
    update,
} from '@/routes/users';
import type {
    ManagedUserItem,
    PaginatedData,
    SatkerSummary,
    SelectOption,
    UnitSummary,
} from '@/types';

type Props = {
    users: PaginatedData<ManagedUserItem>;
    filters: {
        search: string;
        role: string;
    };
    roles: SelectOption[];
    satkers: Pick<SatkerSummary, 'id' | 'code' | 'name'>[];
    units: UnitSummary[];
    defaultSatkerId: number | null;
    importSummary?: ExcelImportSummary | null;
};

type UserFormData = {
    role: string;
    satker_id: string;
    unit_id: string;
    nip: string;
    username: string;
    full_name: string;
    email: string;
    phone_wa: string;
    password: string;
    password_confirmation: string;
    is_active: boolean;
};

export default function UsersIndex({
    users,
    filters,
    roles,
    satkers,
    units,
    defaultSatkerId,
    importSummary,
}: Props) {
    const { auth, satkerContext } = usePage().props;
    const permissions = auth.user?.permissions ?? [];
    const isMultiSatker = satkerContext?.multiSatker ?? false;
    const isSuperAdmin = satkerContext?.isSuperAdmin ?? false;
    const showSatkerSelector = isMultiSatker && isSuperAdmin;
    const canCreate = permissions.includes('users.create');
    const canUpdate = permissions.includes('users.update');
    const canDelete = permissions.includes('users.delete');

    const [search, setSearch] = useState(filters.search);
    const [roleFilter, setRoleFilter] = useState(filters.role || 'all');
    const [modalOpen, setModalOpen] = useState(false);
    const [importOpen, setImportOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<ManagedUserItem | null>(
        null,
    );
    const [deletingItem, setDeletingItem] = useState<ManagedUserItem | null>(
        null,
    );

    const fallbackSatkerId =
        defaultSatkerId ??
        auth.user?.satker_id ??
        (satkers.length > 0 ? satkers[0].id : null);

    const form = useForm<UserFormData>({
        role: 'operator',
        satker_id: fallbackSatkerId ? String(fallbackSatkerId) : '',
        unit_id: 'none',
        nip: '',
        username: '',
        full_name: '',
        email: '',
        phone_wa: '',
        password: '',
        password_confirmation: '',
        is_active: true,
    });

    const applyFilters = (nextSearch = search, nextRole = roleFilter) => {
        router.get(
            index.url({
                query: {
                    search: nextSearch || undefined,
                    role: nextRole !== 'all' ? nextRole : undefined,
                },
            }),
            {},
            { preserveState: true, replace: true },
        );
    };

    const filteredUnits = units.filter((unit) => {
        if (form.data.role === 'super_admin') {
            return false;
        }
        if (!form.data.satker_id) {
            return true;
        }
        return String(unit.satker_id) === form.data.satker_id;
    });

    const openCreate = () => {
        setEditingItem(null);
        form.setData({
            role: 'operator',
            satker_id: fallbackSatkerId ? String(fallbackSatkerId) : '',
            unit_id: 'none',
            nip: '',
            username: '',
            full_name: '',
            email: '',
            phone_wa: '',
            password: '',
            password_confirmation: '',
            is_active: true,
        });
        form.clearErrors();
        setModalOpen(true);
    };

    const openEdit = (item: ManagedUserItem) => {
        setEditingItem(item);
        form.setData({
            role: item.role ?? 'operator',
            satker_id: item.satker_id ? String(item.satker_id) : '',
            unit_id: item.unit_id ? String(item.unit_id) : 'none',
            nip: item.nip ?? '',
            username: item.username,
            full_name: item.full_name,
            email: item.email,
            phone_wa: item.phone_wa,
            password: '',
            password_confirmation: '',
            is_active: item.is_active,
        });
        form.clearErrors();
        setModalOpen(true);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        const submitOptions = {
            preserveScroll: true,
            onSuccess: () => setModalOpen(false),
        };

        form.transform((data) => ({
            ...data,
            satker_id:
                data.role === 'super_admin' || !data.satker_id
                    ? null
                    : Number(data.satker_id),
            unit_id:
                data.role === 'super_admin' || data.unit_id === 'none'
                    ? null
                    : Number(data.unit_id),
        }));

        if (editingItem) {
            form.put(update.url(editingItem.id), submitOptions);
            return;
        }

        form.post(store.url(), submitOptions);
    };

    return (
        <>
            <Head title="Pegawai & Hak Akses" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
                            <Users className="size-6" />
                            <span>Pegawai & Hak Akses</span>
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Kelola akun pegawai, NIP, penempatan unit kerja, dan
                            peran Spatie RBAC.
                        </p>
                    </div>
                    {canCreate && (
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                variant="outline"
                                onClick={() => setImportOpen(true)}
                                data-test="import-users-btn"
                            >
                                <FileSpreadsheet className="mr-1.5 size-4 text-mayura-teal" />
                                Impor Excel
                            </Button>
                            <Button
                                onClick={openCreate}
                                data-test="add-user-btn"
                            >
                                <Plus className="mr-1.5 size-4" />
                                Tambah Pegawai
                            </Button>
                        </div>
                    )}
                </div>

                <ExcelImportSummaryAlert
                    summary={importSummary}
                    entityLabel="Pegawai"
                />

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
                                    placeholder="Cari nama, username, NIP, email, WA, atau IP..."
                                    className="pl-9"
                                />
                            </div>
                            <Select
                                value={roleFilter}
                                onValueChange={(value) => {
                                    setRoleFilter(value);
                                    applyFilters(search, value);
                                }}
                            >
                                <SelectTrigger className="w-full sm:w-52">
                                    <SelectValue placeholder="Filter Role" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        Semua Peran
                                    </SelectItem>
                                    {roles.map((role) => (
                                        <SelectItem
                                            key={role.value}
                                            value={role.value}
                                        >
                                            {role.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Button type="submit" variant="secondary">
                                Cari
                            </Button>
                            {(filters.search !== '' || filters.role !== '') && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => {
                                        setSearch('');
                                        setRoleFilter('all');
                                        applyFilters('', 'all');
                                    }}
                                >
                                    Reset
                                </Button>
                            )}
                        </form>
                    </CardContent>
                </Card>

                <Card>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b bg-muted/50 text-xs text-muted-foreground uppercase">
                                <tr>
                                    <th className="px-4 py-3">
                                        Nama &amp; NIP
                                    </th>
                                    <th className="px-4 py-3">
                                        Email &amp; WhatsApp
                                    </th>
                                    {showSatkerSelector && (
                                        <th className="px-4 py-3">Satker</th>
                                    )}
                                    <th className="px-4 py-3">Unit Kerja</th>
                                    <th className="px-4 py-3">Peran</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3">
                                        Login Terakhir
                                    </th>
                                    <th className="px-4 py-3 text-right">
                                        Aksi
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {users.data.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={showSatkerSelector ? 8 : 7}
                                            className="px-4 py-8 text-center text-muted-foreground"
                                        >
                                            Belum ada akun pegawai yang sesuai.
                                        </td>
                                    </tr>
                                ) : (
                                    users.data.map((item) => (
                                        <tr
                                            key={item.id}
                                            className="hover:bg-muted/30"
                                        >
                                            <td className="px-4 py-3">
                                                <div className="font-medium">
                                                    {item.full_name}
                                                </div>
                                                <div className="font-mono text-xs text-muted-foreground">
                                                    @{item.username} ·{' '}
                                                    {item.nip ?? 'Tanpa NIP'}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-xs">
                                                <div>{item.email}</div>
                                                <div className="text-muted-foreground">
                                                    {item.phone_wa}
                                                </div>
                                            </td>
                                            {showSatkerSelector && (
                                                <td className="px-4 py-3 text-xs text-muted-foreground">
                                                    {item.satker
                                                        ? `${item.satker.code} · ${item.satker.name}`
                                                        : 'Lintas Satker'}
                                                </td>
                                            )}
                                            <td className="px-4 py-3 text-xs">
                                                {item.unit
                                                    ? `${item.unit.code} — ${item.unit.name}`
                                                    : '—'}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap">
                                                <Badge variant="outline">
                                                    {item.role_label ??
                                                        item.role ??
                                                        '—'}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap">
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
                                            <td className="px-4 py-3 text-xs whitespace-nowrap">
                                                {item.last_login_at ? (
                                                    <>
                                                        <div>
                                                            {formatRequestDateTime(
                                                                item.last_login_at,
                                                            )}
                                                        </div>
                                                        <div className="font-mono text-muted-foreground">
                                                            IP:{' '}
                                                            {item.last_login_ip ??
                                                                '—'}
                                                        </div>
                                                    </>
                                                ) : (
                                                    <span className="text-muted-foreground">
                                                        Belum pernah login
                                                    </span>
                                                )}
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
                                                            title="Edit Pegawai"
                                                        >
                                                            <Pencil className="size-4" />
                                                        </Button>
                                                    )}
                                                    {canDelete &&
                                                        auth.user?.id !==
                                                            item.id && (
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                onClick={() =>
                                                                    setDeletingItem(
                                                                        item,
                                                                    )
                                                                }
                                                                title="Hapus Pegawai"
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
                    <PaginationBar data={users} />
                </Card>
            </div>

            <Dialog open={modalOpen} onOpenChange={setModalOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>
                            {editingItem
                                ? 'Edit Akun Pegawai'
                                : 'Tambah Akun Pegawai'}
                        </DialogTitle>
                        <DialogDescription>
                            Pegawai masuk ke portal menggunakan Username beserta
                            kata sandi.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="user-role">Peran (Role)</Label>
                                <Select
                                    value={form.data.role}
                                    onValueChange={(value) => {
                                        form.setData((prev) => ({
                                            ...prev,
                                            role: value,
                                            satker_id:
                                                value === 'super_admin'
                                                    ? ''
                                                    : prev.satker_id ||
                                                      (fallbackSatkerId
                                                          ? String(
                                                                fallbackSatkerId,
                                                            )
                                                          : ''),
                                            unit_id:
                                                value === 'super_admin'
                                                    ? 'none'
                                                    : prev.unit_id,
                                        }));
                                    }}
                                >
                                    <SelectTrigger id="user-role">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {roles.map((role) => (
                                            <SelectItem
                                                key={role.value}
                                                value={role.value}
                                            >
                                                {role.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.role} />
                            </div>

                            {showSatkerSelector &&
                                form.data.role !== 'super_admin' && (
                                    <div className="grid gap-2">
                                        <Label htmlFor="user-satker">
                                            Satker
                                        </Label>
                                        <Select
                                            value={form.data.satker_id}
                                            onValueChange={(value) => {
                                                form.setData((prev) => ({
                                                    ...prev,
                                                    satker_id: value,
                                                    unit_id: 'none',
                                                }));
                                            }}
                                        >
                                            <SelectTrigger id="user-satker">
                                                <SelectValue placeholder="Pilih Satker" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {satkers.map((satker) => (
                                                    <SelectItem
                                                        key={satker.id}
                                                        value={String(
                                                            satker.id,
                                                        )}
                                                    >
                                                        {satker.code} —{' '}
                                                        {satker.name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <InputError
                                            message={form.errors.satker_id}
                                        />
                                    </div>
                                )}
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="user-nip">NIP (Opsional)</Label>
                                <Input
                                    id="user-nip"
                                    value={form.data.nip}
                                    onChange={(e) =>
                                        form.setData('nip', e.target.value)
                                    }
                                    placeholder="199001012015031001"
                                    maxLength={30}
                                />
                                <InputError message={form.errors.nip} />
                            </div>

                            {form.data.role !== 'super_admin' && (
                                <div className="grid gap-2">
                                    <Label htmlFor="user-unit">
                                        Unit Kerja
                                    </Label>
                                    <Select
                                        value={form.data.unit_id}
                                        onValueChange={(value) =>
                                            form.setData('unit_id', value)
                                        }
                                    >
                                        <SelectTrigger id="user-unit">
                                            <SelectValue placeholder="Pilih Unit" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">
                                                Tanpa Unit Spesifik
                                            </SelectItem>
                                            {filteredUnits.map((unit) => (
                                                <SelectItem
                                                    key={unit.id}
                                                    value={String(unit.id)}
                                                >
                                                    {unit.code} — {unit.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={form.errors.unit_id} />
                                </div>
                            )}
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="user-username">
                                    Username Login *
                                </Label>
                                <Input
                                    id="user-username"
                                    value={form.data.username}
                                    onChange={(e) =>
                                        form.setData(
                                            'username',
                                            e.target.value.toLowerCase(),
                                        )
                                    }
                                    placeholder="operator5271"
                                    maxLength={60}
                                    className="font-mono"
                                    required
                                />
                                <InputError message={form.errors.username} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="user-fullname">
                                    Nama Lengkap *
                                </Label>
                                <Input
                                    id="user-fullname"
                                    value={form.data.full_name}
                                    onChange={(e) =>
                                        form.setData(
                                            'full_name',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Nama pegawai beserta gelar"
                                    maxLength={120}
                                    required
                                />
                                <InputError message={form.errors.full_name} />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="user-email">Email Dinas</Label>
                                <Input
                                    id="user-email"
                                    type="email"
                                    value={form.data.email}
                                    onChange={(e) =>
                                        form.setData('email', e.target.value)
                                    }
                                    placeholder="pegawai@bps.go.id"
                                    maxLength={120}
                                    required
                                />
                                <InputError message={form.errors.email} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="user-wa">Nomor WhatsApp</Label>
                                <Input
                                    id="user-wa"
                                    value={form.data.phone_wa}
                                    onChange={(e) =>
                                        form.setData('phone_wa', e.target.value)
                                    }
                                    placeholder="081234567890 atau +6591234567"
                                    maxLength={25}
                                    required
                                />
                                <InputError message={form.errors.phone_wa} />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="user-password">
                                    {editingItem
                                        ? 'Kata Sandi Baru (Opsional)'
                                        : 'Kata Sandi'}
                                </Label>
                                <Input
                                    id="user-password"
                                    type="password"
                                    value={form.data.password}
                                    onChange={(e) =>
                                        form.setData('password', e.target.value)
                                    }
                                    required={!editingItem}
                                    autoComplete="new-password"
                                />
                                <InputError message={form.errors.password} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="user-password-confirm">
                                    Konfirmasi Kata Sandi
                                </Label>
                                <Input
                                    id="user-password-confirm"
                                    type="password"
                                    value={form.data.password_confirmation}
                                    onChange={(e) =>
                                        form.setData(
                                            'password_confirmation',
                                            e.target.value,
                                        )
                                    }
                                    required={
                                        !editingItem ||
                                        form.data.password !== ''
                                    }
                                    autoComplete="new-password"
                                />
                                <InputError
                                    message={form.errors.password_confirmation}
                                />
                            </div>
                        </div>

                        <div className="flex items-center space-x-2">
                            <Checkbox
                                id="user-active"
                                checked={form.data.is_active}
                                onCheckedChange={(checked) =>
                                    form.setData('is_active', checked === true)
                                }
                            />
                            <Label htmlFor="user-active">
                                Akun pegawai aktif
                            </Label>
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
                title="Hapus Akun Pegawai"
                description={`Yakin ingin menghapus akun ${deletingItem?.full_name ?? ''}?`}
                deleteUrl={deletingItem ? destroy.url(deletingItem.id) : null}
            />

            <ExcelImportDialog
                open={importOpen}
                onOpenChange={setImportOpen}
                title="Impor Data Pegawai dari Excel"
                description="Tambahkan banyak akun pegawai sekaligus dari file Excel (.xlsx/.xls) atau CSV."
                templateUrl={importTemplate.url()}
                importUrl={importMethod.url()}
                dataTestPrefix="users-import"
                columnsGuide={[
                    {
                        name: 'username, full_name, email, phone_wa',
                        note: 'Wajib diisi. Username huruf kecil/angka/titik/strip (unik).',
                    },
                    {
                        name: 'nip, unit_code',
                        note: 'Opsional. Kode atau nama unit harus sesuai Master Unit Kerja satker aktif.',
                    },
                    {
                        name: 'role',
                        note: 'Opsional (default: operator). Pilihan: admin, operator, viewer.',
                    },
                    {
                        name: 'password, is_active',
                        note: 'Opsional. Jika password kosong, otomatis disetel ke Mayura2026! dan akun aktif (1).',
                    },
                ]}
                extraNote="Baris dengan username, email, atau NIP yang sudah terdaftar akan dilewati otomatis tanpa menggagalkan baris lainnya."
            />
        </>
    );
}

UsersIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Pegawai & Akses', href: index() },
    ],
};
