import { Head, router, useForm } from '@inertiajs/react';
import {
    CalendarDays,
    CalendarOff,
    CheckCircle2,
    Download,
    Edit,
    Info,
    Plus,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import InputError from '@/components/input-error';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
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
import {
    destroy as destroyHoliday,
    index as holidaysIndex,
    loadPresets as loadHolidayPresets,
    store as storeHoliday,
    update as updateHoliday,
} from '@/routes/holidays';
import type { HolidayItem, OfficeStatus } from '@/types';

type Props = {
    satker: {
        id: number;
        code: string;
        name: string;
    };
    year: number;
    availableYears: number[];
    holidays: HolidayItem[];
    stats: {
        total: number;
        national: number;
        local: number;
    };
    officeStatus: OfficeStatus;
};

export default function HolidaysIndex({
    satker,
    year,
    availableYears,
    holidays,
    stats,
    officeStatus,
}: Props) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<HolidayItem | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<HolidayItem | null>(null);
    const [loadingPresets, setLoadingPresets] = useState(false);

    const form = useForm({
        holiday_date: '',
        name: '',
        is_national: true,
        description: '',
    });

    const handleYearChange = (selectedYear: string) => {
        router.get(
            holidaysIndex.url({ query: { year: selectedYear } }),
            {},
            { preserveScroll: true },
        );
    };

    const openCreateDialog = () => {
        setEditing(null);
        form.reset();
        form.clearErrors();
        form.setData({
            holiday_date: `${year}-01-01`,
            name: '',
            is_national: true,
            description: '',
        });
        setDialogOpen(true);
    };

    const openEditDialog = (item: HolidayItem) => {
        setEditing(item);
        form.clearErrors();
        form.setData({
            holiday_date: item.holiday_date,
            name: item.name,
            is_national: item.is_national,
            description: item.description ?? '',
        });
        setDialogOpen(true);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (editing) {
            form.put(updateHoliday.url(editing.id), {
                preserveScroll: true,
                onSuccess: () => setDialogOpen(false),
            });
            return;
        }

        form.post(storeHoliday.url(), {
            preserveScroll: true,
            onSuccess: () => setDialogOpen(false),
        });
    };

    const handleLoadPresets = () => {
        setLoadingPresets(true);
        router.post(
            loadHolidayPresets.url(),
            { year },
            {
                preserveScroll: true,
                onFinish: () => setLoadingPresets(false),
            },
        );
    };

    return (
        <>
            <Head title="Master Data — Hari Libur & Hari Kerja" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-mayura-navy dark:text-white">
                            <CalendarOff className="size-6 text-mayura-teal" />
                            <span>Hari Libur &amp; Hari Kerja</span>
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Kelola daftar hari besar nasional, cuti bersama, dan
                            hari libur kantor pada{' '}
                            <span className="font-medium text-foreground">
                                {satker.name}
                            </span>{' '}
                            (<span className="font-mono">{satker.code}</span>).
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Select
                            value={String(year)}
                            onValueChange={handleYearChange}
                        >
                            <SelectTrigger
                                className="w-[120px]"
                                data-test="holiday-year-select"
                            >
                                <SelectValue placeholder="Tahun" />
                            </SelectTrigger>
                            <SelectContent>
                                {availableYears.map((y) => (
                                    <SelectItem key={y} value={String(y)}>
                                        Tahun {y}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleLoadPresets}
                            disabled={loadingPresets}
                            data-test="load-holiday-presets-btn"
                        >
                            <Download className="mr-1.5 size-4" />
                            {loadingPresets
                                ? 'Memuat...'
                                : `Muat Libur Nasional ${year}`}
                        </Button>

                        <Button
                            type="button"
                            onClick={openCreateDialog}
                            className="bg-mayura-teal text-white hover:bg-teal-600"
                            data-test="add-holiday-btn"
                        >
                            <Plus className="mr-1.5 size-4" />
                            Tambah Hari Libur
                        </Button>
                    </div>
                </div>

                {/* Operational Rule Info Banner */}
                <Alert
                    className={
                        officeStatus.is_open
                            ? 'border-mayura-teal/35 bg-teal-50/60 dark:border-teal-800 dark:bg-teal-950/30'
                            : 'border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30'
                    }
                >
                    {officeStatus.is_open ? (
                        <CheckCircle2 className="size-4 text-mayura-teal" />
                    ) : (
                        <Info className="size-4 text-amber-600 dark:text-amber-400" />
                    )}
                    <AlertTitle>
                        Status Operasional Hari Ini ({officeStatus.today_label})
                        :{' '}
                        <span
                            className={
                                officeStatus.is_open
                                    ? 'text-emerald-700 dark:text-emerald-300'
                                    : 'text-amber-800 dark:text-amber-300'
                            }
                        >
                            {officeStatus.is_open
                                ? `Hari Kerja — Layanan Buka (${officeStatus.service_hours_label ?? '08:00 – 16:00 WITA'})`
                                : officeStatus.is_outside_service_hours
                                  ? `Hari Kerja — ${officeStatus.reason} · Buka kembali: ${officeStatus.reopen_label ?? officeStatus.next_working_day_label}`
                                  : `Kantor Tutup (${officeStatus.reason}) · Buka kembali: ${officeStatus.reopen_label ?? officeStatus.next_working_day_label}`}
                        </span>
                    </AlertTitle>
                    <AlertDescription className="mt-1 text-xs">
                        Hari <strong>Sabtu, Minggu</strong>, serta tanggal yang
                        terdaftar pada tabel di bawah ini otomatis menutup
                        pendaftaran <strong>Kunjungan Langsung</strong> dan
                        dikecualikan dari perhitungan{' '}
                        <strong>target SLA (hari kerja)</strong>. Pengajuan{' '}
                        <strong>Permintaan Layanan Online</strong> tetap dibuka
                        24 jam dan diproses pada hari kerja berikutnya.
                    </AlertDescription>
                </Alert>

                {/* Summary Stats */}
                <div className="grid gap-4 sm:grid-cols-3">
                    <Card>
                        <CardHeader className="pb-2">
                            <CardDescription>
                                Total Hari Libur ({year})
                            </CardDescription>
                            <CardTitle className="text-2xl font-bold">
                                {stats.total}
                            </CardTitle>
                        </CardHeader>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardDescription>
                                Hari Libur Nasional
                            </CardDescription>
                            <CardTitle className="text-2xl font-bold text-mayura-navy dark:text-white">
                                {stats.national}
                            </CardTitle>
                        </CardHeader>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardDescription>
                                Cuti Bersama / Libur Daerah
                            </CardDescription>
                            <CardTitle className="text-2xl font-bold text-mayura-teal">
                                {stats.local}
                            </CardTitle>
                        </CardHeader>
                    </Card>
                </div>

                {/* Holidays Table */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <CalendarDays className="size-5 text-mayura-teal" />
                            <span>Daftar Hari Besar &amp; Libur Tahun {year}</span>
                        </CardTitle>
                        <CardDescription>
                            Tambahkan Cuti Bersama, libur daerah, atau sesuaikan
                            tanggal hari besar berdasarkan SKB 3 Menteri.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {holidays.length === 0 ? (
                            <div className="rounded-xl border border-dashed p-8 text-center">
                                <CalendarOff className="mx-auto size-10 text-muted-foreground/50" />
                                <p className="mt-3 text-sm font-medium">
                                    Belum ada hari libur terdaftar untuk tahun{' '}
                                    {year}.
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    Klik tombol &ldquo;Muat Libur Nasional{' '}
                                    {year}&rdquo; untuk mengisi otomatis daftar
                                    hari besar nasional Indonesia, atau tambah
                                    secara manual.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b text-left text-xs text-muted-foreground uppercase">
                                            <th className="py-2.5 pr-4">
                                                Tanggal
                                            </th>
                                            <th className="py-2.5 pr-4">
                                                Nama Hari Besar / Libur
                                            </th>
                                            <th className="py-2.5 pr-4">
                                                Kategori
                                            </th>
                                            <th className="py-2.5 pr-4">
                                                Keterangan
                                            </th>
                                            <th className="py-2.5 text-right">
                                                Aksi
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {holidays.map((item) => (
                                            <tr
                                                key={item.id}
                                                className="hover:bg-muted/30"
                                            >
                                                <td className="py-3 pr-4 align-top whitespace-nowrap">
                                                    <div className="font-mono text-xs font-semibold">
                                                        {item.holiday_date}
                                                    </div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {item.date_label}
                                                    </div>
                                                    {item.is_weekend && (
                                                        <Badge
                                                            variant="outline"
                                                            className="mt-1 text-[10px]"
                                                        >
                                                            Akhir Pekan
                                                        </Badge>
                                                    )}
                                                </td>
                                                <td className="py-3 pr-4 align-top font-medium">
                                                    {item.name}
                                                </td>
                                                <td className="py-3 pr-4 align-top">
                                                    {item.is_national ? (
                                                        <Badge className="bg-mayura-navy text-white">
                                                            Libur Nasional
                                                        </Badge>
                                                    ) : (
                                                        <Badge variant="secondary">
                                                            Cuti Bersama / Lokal
                                                        </Badge>
                                                    )}
                                                </td>
                                                <td className="py-3 pr-4 align-top text-xs text-muted-foreground">
                                                    {item.description || '-'}
                                                </td>
                                                <td className="py-3 text-right align-top whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-1">
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() =>
                                                                openEditDialog(
                                                                    item,
                                                                )
                                                            }
                                                            title="Ubah hari libur"
                                                        >
                                                            <Edit className="size-4" />
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() =>
                                                                setDeleteTarget(
                                                                    item,
                                                                )
                                                            }
                                                            title="Hapus hari libur"
                                                            className="text-destructive hover:text-destructive"
                                                        >
                                                            <Trash2 className="size-4" />
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Create / Edit Dialog */}
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {editing
                                ? 'Ubah Hari Libur'
                                : 'Tambah Hari Besar / Libur'}
                        </DialogTitle>
                        <DialogDescription>
                            Tanggal yang disimpan akan menutup layanan kunjungan
                            langsung dan tidak dihitung sebagai hari kerja SLA.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="holiday-date">Tanggal *</Label>
                            <Input
                                id="holiday-date"
                                type="date"
                                value={form.data.holiday_date}
                                onChange={(e) =>
                                    form.setData('holiday_date', e.target.value)
                                }
                                required
                                data-test="input-holiday-date"
                            />
                            <InputError message={form.errors.holiday_date} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="holiday-name">
                                Nama Hari Besar / Libur *
                            </Label>
                            <Input
                                id="holiday-name"
                                value={form.data.name}
                                onChange={(e) =>
                                    form.setData('name', e.target.value)
                                }
                                placeholder="Contoh: Hari Raya Idul Fitri / Cuti Bersama"
                                required
                                data-test="input-holiday-name"
                            />
                            <InputError message={form.errors.name} />
                        </div>

                        <div className="flex items-center gap-2.5">
                            <Checkbox
                                id="holiday-national"
                                checked={form.data.is_national}
                                onCheckedChange={(checked) =>
                                    form.setData(
                                        'is_national',
                                        checked === true,
                                    )
                                }
                            />
                            <Label
                                htmlFor="holiday-national"
                                className="cursor-pointer text-sm font-normal"
                            >
                                Tandai sebagai Hari Libur Nasional (hapus
                                centang untuk Cuti Bersama / Libur Daerah)
                            </Label>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="holiday-description">
                                Keterangan (Opsional)
                            </Label>
                            <textarea
                                id="holiday-description"
                                rows={2}
                                value={form.data.description}
                                onChange={(e) =>
                                    form.setData('description', e.target.value)
                                }
                                placeholder="Contoh: Sesuai SKB 3 Menteri"
                                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                            />
                            <InputError message={form.errors.description} />
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setDialogOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={form.processing}
                                className="bg-mayura-teal text-white hover:bg-teal-600"
                                data-test="save-holiday-btn"
                            >
                                {form.processing ? 'Menyimpan...' : 'Simpan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <ConfirmDeleteDialog
                open={deleteTarget !== null}
                onOpenChange={(open) => !open && setDeleteTarget(null)}
                title="Hapus Hari Libur?"
                description={
                    deleteTarget
                        ? `Tanggal ${deleteTarget.date_label} (${deleteTarget.name}) akan kembali dianggap sebagai hari kerja normal (jika bukan Sabtu/Minggu).`
                        : ''
                }
                deleteUrl={
                    deleteTarget ? destroyHoliday.url(deleteTarget.id) : null
                }
            />
        </>
    );
}

HolidaysIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Hari Libur & Hari Kerja', href: holidaysIndex() },
    ],
};
