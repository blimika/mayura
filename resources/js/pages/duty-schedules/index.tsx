import { Head, router, useForm } from '@inertiajs/react';
import {
    BellRing,
    CalendarClock,
    CheckCircle2,
    Clock,
    FileSpreadsheet,
    MonitorPlay,
    Pencil,
    Plus,
    Trash2,
    UserCheck,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import {
    ExcelImportDialog,
    ExcelImportSummaryAlert,
    type ExcelImportSummary,
} from '@/components/excel-import-dialog';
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
    destroy,
    importMethod,
    importTemplate,
    index,
    notify,
    store,
} from '@/routes/duty-schedules';
import { show as queueDisplayShow } from '@/routes/public/queue-display';
import type { DailyDutyRoster } from '@/types';

type OfficerOption = {
    id: number;
    full_name: string;
    phone_wa: string;
    unit_name: string | null;
};

type Props = {
    satker: {
        id: number;
        code: string;
        slug: string;
        name: string;
    };
    activeMonth: string;
    todayDate: string;
    todayRoster: DailyDutyRoster;
    monthlyRosters: DailyDutyRoster[];
    officers: OfficerOption[];
    canManage: boolean;
    importSummary?: ExcelImportSummary | null;
};

const formatTimeShort = (iso: string | null) => {
    if (!iso) return null;
    return new Date(iso).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    });
};

export default function DutySchedulesIndex({
    satker,
    activeMonth,
    todayDate,
    todayRoster,
    monthlyRosters,
    officers,
    canManage,
    importSummary,
}: Props) {
    const [month, setMonth] = useState(activeMonth);
    const [modalOpen, setModalOpen] = useState(false);
    const [importOpen, setImportOpen] = useState(false);
    const [notifyingDate, setNotifyingDate] = useState<string | null>(null);
    const [deletingDate, setDeletingDate] = useState<string | null>(null);

    const form = useForm({
        duty_date: todayDate,
        receptionist_user_id: '',
        pst_officer_1_user_id: '',
        pst_officer_2_user_id: '',
        notes: '',
    });

    const handleMonthChange = (nextMonth: string) => {
        setMonth(nextMonth);
        if (/^\d{4}-\d{2}$/.test(nextMonth)) {
            router.get(
                index.url({ query: { month: nextMonth } }),
                {},
                { preserveState: true, replace: true },
            );
        }
    };

    const openCreateModal = (targetDate = todayDate) => {
        const existing =
            targetDate === todayRoster.date
                ? todayRoster
                : (monthlyRosters.find((r) => r.date === targetDate) ?? null);

        const pst1 =
            existing?.pst_officers.find((o) => o.slot_number === 1) ??
            existing?.pst_officers[0] ??
            null;
        const pst2 =
            existing?.pst_officers.find((o) => o.slot_number === 2) ??
            existing?.pst_officers[1] ??
            null;

        form.setData({
            duty_date: targetDate,
            receptionist_user_id: existing?.receptionist
                ? String(existing.receptionist.user_id)
                : '',
            pst_officer_1_user_id: pst1 ? String(pst1.user_id) : '',
            pst_officer_2_user_id: pst2 ? String(pst2.user_id) : '',
            notes: existing?.notes ?? '',
        });
        form.clearErrors();
        setModalOpen(true);
    };

    const handleSaveRoster = (e: React.FormEvent) => {
        e.preventDefault();

        form.transform((data) => ({
            ...data,
            receptionist_user_id: data.receptionist_user_id
                ? Number(data.receptionist_user_id)
                : null,
            pst_officer_1_user_id: data.pst_officer_1_user_id
                ? Number(data.pst_officer_1_user_id)
                : null,
            pst_officer_2_user_id: data.pst_officer_2_user_id
                ? Number(data.pst_officer_2_user_id)
                : null,
            notes: data.notes.trim() || null,
        }));

        form.post(store.url(), {
            preserveScroll: true,
            onSuccess: () => setModalOpen(false),
        });
    };

    const handleNotifyDate = (dateStr: string) => {
        setNotifyingDate(dateStr);
        router.post(
            notify.url(dateStr),
            {},
            {
                preserveScroll: true,
                onFinish: () => setNotifyingDate(null),
            },
        );
    };

    const handleDeleteDate = (dateStr: string) => {
        setDeletingDate(dateStr);
        router.delete(destroy.url(dateStr), {
            preserveScroll: true,
            onFinish: () => setDeletingDate(null),
        });
    };

    const todayPst1 =
        todayRoster.pst_officers.find((o) => o.slot_number === 1) ??
        todayRoster.pst_officers[0] ??
        null;
    const todayPst2 =
        todayRoster.pst_officers.find((o) => o.slot_number === 2) ??
        todayRoster.pst_officers[1] ??
        null;

    return (
        <>
            <Head title="Jadwal Petugas Jaga" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                {/* Header */}
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-mayura-navy dark:text-white">
                            <CalendarClock className="size-6 text-mayura-teal" />
                            <span>Jadwal Petugas / Operator Jaga</span>
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Penugasan harian 3 petugas jaga ({satker.name}): 1
                            Petugas Resepsionis &amp; 2 Petugas PST.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" asChild>
                            <a
                                href={queueDisplayShow.url(satker.slug)}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <MonitorPlay className="mr-1.5 size-4 text-mayura-teal" />
                                Display Antrian TV
                            </a>
                        </Button>
                        {canManage && (
                            <>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setImportOpen(true)}
                                    data-test="import-duty-schedules-btn"
                                >
                                    <FileSpreadsheet className="mr-1.5 size-4 text-mayura-teal" />
                                    Impor Excel
                                </Button>
                                <Button
                                    size="sm"
                                    className="bg-mayura-navy text-white hover:bg-mayura-navy/90 dark:bg-mayura-teal dark:hover:bg-teal-600"
                                    onClick={() => openCreateModal(todayDate)}
                                    data-test="open-duty-schedule-modal"
                                >
                                    <Plus className="mr-1.5 size-4" />
                                    Atur Jadwal Harian
                                </Button>
                            </>
                        )}
                    </div>
                </div>

                <ExcelImportSummaryAlert
                    summary={importSummary}
                    entityLabel="Jadwal Petugas Jaga"
                />

                {/* Info Jadwal Notifikasi Otomatis */}
                <Alert className="border-mayura-teal/40 bg-teal-50/45 dark:bg-teal-950/20">
                    <Clock className="size-4 text-mayura-teal" />
                    <AlertTitle className="text-sm font-semibold text-mayura-navy dark:text-teal-200">
                        Notifikasi WhatsApp Otomatis Hari Kerja (07:45 WITA)
                    </AlertTitle>
                    <AlertDescription className="text-xs text-muted-foreground">
                        Sistem otomatis mengirimkan pengingat WhatsApp setiap
                        hari kerja (Senin–Jumat) pukul{' '}
                        <strong>07:45 WITA</strong> kepada 3 petugas yang
                        terjadwal (1 Resepsionis &amp; 2 Petugas PST), serta
                        menampilkan daftar petugas jaga hari ini secara langsung
                        pada layar Display Antrian.
                    </AlertDescription>
                </Alert>

                {/* Spotlight Petugas Jaga Hari Ini */}
                <Card
                    className="overflow-hidden border-mayura-navy/20 shadow-xs"
                    data-test="today-duty-roster-card"
                >
                    <div className="h-1.5 w-full bg-gradient-to-r from-mayura-navy via-mayura-teal to-mayura-gold" />
                    <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <CardTitle className="text-base">
                                    Petugas Jaga Hari Ini
                                </CardTitle>
                                <Badge variant="outline" className="font-mono">
                                    {todayRoster.date_label}
                                </Badge>
                                {todayRoster.all_notified && (
                                    <Badge className="bg-emerald-600 text-white">
                                        <CheckCircle2 className="mr-1 size-3" />
                                        WA Terkirim
                                    </Badge>
                                )}
                            </div>
                            <CardDescription className="mt-1">
                                Susunan 3 petugas operasional aktif yang tampil
                                di Display Antrian hari ini.
                            </CardDescription>
                        </div>
                        {canManage && (
                            <div className="flex flex-wrap gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => openCreateModal(todayDate)}
                                    data-test="edit-today-roster-btn"
                                >
                                    <Pencil className="mr-1.5 size-3.5" />
                                    {todayRoster.total_assigned > 0
                                        ? 'Ubah Jadwal Hari Ini'
                                        : 'Atur Jadwal Hari Ini'}
                                </Button>
                                {todayRoster.total_assigned > 0 && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="secondary"
                                        disabled={notifyingDate === todayDate}
                                        onClick={() =>
                                            handleNotifyDate(todayDate)
                                        }
                                        data-test="notify-today-roster-btn"
                                    >
                                        <BellRing className="mr-1.5 size-3.5 text-mayura-gold" />
                                        {notifyingDate === todayDate
                                            ? 'Mengirim...'
                                            : 'Kirim WA Sekarang'}
                                    </Button>
                                )}
                            </div>
                        )}
                    </CardHeader>
                    <CardContent>
                        <div className="grid gap-4 md:grid-cols-3">
                            {/* Slot 1: Resepsionis */}
                            <div className="rounded-xl border border-amber-300/60 bg-amber-50/40 p-4 dark:border-amber-800 dark:bg-amber-950/20">
                                <div className="flex items-center justify-between gap-2">
                                    <Badge className="bg-mayura-gold text-slate-950">
                                        1 · Petugas Resepsionis
                                    </Badge>
                                    {todayRoster.receptionist?.notified_at && (
                                        <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                                            WA{' '}
                                            {formatTimeShort(
                                                todayRoster.receptionist
                                                    .notified_at,
                                            )}
                                        </span>
                                    )}
                                </div>
                                <div className="mt-3 text-base font-bold text-mayura-navy dark:text-white">
                                    {todayRoster.receptionist?.full_name ??
                                        'Belum dijadwalkan'}
                                </div>
                                <div className="mt-0.5 text-xs text-muted-foreground">
                                    {todayRoster.receptionist?.unit_name ??
                                        'Meja Resepsionis & Buku Tamu'}
                                </div>
                            </div>

                            {/* Slot 2: PST 1 */}
                            <div className="rounded-xl border border-mayura-teal/40 bg-teal-50/40 p-4 dark:border-teal-800 dark:bg-teal-950/20">
                                <div className="flex items-center justify-between gap-2">
                                    <Badge className="bg-mayura-teal text-white">
                                        2 · Petugas PST 1
                                    </Badge>
                                    {todayPst1?.notified_at && (
                                        <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                                            WA{' '}
                                            {formatTimeShort(
                                                todayPst1.notified_at,
                                            )}
                                        </span>
                                    )}
                                </div>
                                <div className="mt-3 text-base font-bold text-mayura-navy dark:text-white">
                                    {todayPst1?.full_name ??
                                        'Belum dijadwalkan'}
                                </div>
                                <div className="mt-0.5 text-xs text-muted-foreground">
                                    {todayPst1?.unit_name ??
                                        'Pelayanan Statistik Terpadu'}
                                </div>
                            </div>

                            {/* Slot 3: PST 2 */}
                            <div className="rounded-xl border border-mayura-navy/25 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-900/40">
                                <div className="flex items-center justify-between gap-2">
                                    <Badge className="bg-mayura-navy text-white">
                                        3 · Petugas PST 2
                                    </Badge>
                                    {todayPst2?.notified_at && (
                                        <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                                            WA{' '}
                                            {formatTimeShort(
                                                todayPst2.notified_at,
                                            )}
                                        </span>
                                    )}
                                </div>
                                <div className="mt-3 text-base font-bold text-mayura-navy dark:text-white">
                                    {todayPst2?.full_name ??
                                        'Belum dijadwalkan'}
                                </div>
                                <div className="mt-0.5 text-xs text-muted-foreground">
                                    {todayPst2?.unit_name ??
                                        'Pelayanan Statistik Terpadu'}
                                </div>
                            </div>
                        </div>

                        {todayRoster.notes && (
                            <p className="mt-3 text-xs text-muted-foreground">
                                <strong>Catatan:</strong> {todayRoster.notes}
                            </p>
                        )}
                    </CardContent>
                </Card>

                {/* Daftar Jadwal Bulanan */}
                <Card>
                    <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div>
                            <CardTitle className="flex items-center gap-2 text-base">
                                <Users className="size-4 text-mayura-teal" />
                                <span>Daftar Jadwal Petugas Bulanan</span>
                            </CardTitle>
                            <CardDescription>
                                Kelola dan pantau jadwal jaga per tanggal dalam
                                bulan terpilih.
                            </CardDescription>
                        </div>
                        <div className="flex items-center gap-2">
                            <Label
                                htmlFor="duty-month-filter"
                                className="text-xs text-muted-foreground"
                            >
                                Bulan:
                            </Label>
                            <Input
                                id="duty-month-filter"
                                type="month"
                                value={month}
                                onChange={(e) =>
                                    handleMonthChange(e.target.value)
                                }
                                className="w-44 font-mono text-sm"
                            />
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-y bg-muted/50 text-xs text-muted-foreground uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Tanggal</th>
                                        <th className="px-4 py-3">
                                            Resepsionis (1)
                                        </th>
                                        <th className="px-4 py-3">
                                            Petugas PST (2)
                                        </th>
                                        <th className="px-4 py-3">
                                            Notifikasi WA
                                        </th>
                                        {canManage && (
                                            <th className="px-4 py-3 text-right">
                                                Aksi
                                            </th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {monthlyRosters.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={canManage ? 5 : 4}
                                                className="px-4 py-8 text-center text-muted-foreground"
                                            >
                                                Belum ada jadwal petugas jaga
                                                pada bulan ini.
                                            </td>
                                        </tr>
                                    ) : (
                                        monthlyRosters.map((roster) => {
                                            const p1 =
                                                roster.pst_officers.find(
                                                    (o) => o.slot_number === 1,
                                                ) ?? roster.pst_officers[0];
                                            const p2 =
                                                roster.pst_officers.find(
                                                    (o) => o.slot_number === 2,
                                                ) ?? roster.pst_officers[1];
                                            const isToday =
                                                roster.date === todayDate;

                                            return (
                                                <tr
                                                    key={roster.date}
                                                    className={`align-top hover:bg-muted/30 ${isToday ? 'bg-teal-50/35 dark:bg-teal-950/15' : ''}`}
                                                >
                                                    <td className="px-4 py-3 whitespace-nowrap">
                                                        <div className="flex items-center gap-2 font-medium">
                                                            <span>
                                                                {
                                                                    roster.date_label
                                                                }
                                                            </span>
                                                            {isToday && (
                                                                <Badge className="bg-mayura-teal text-[10px] text-white">
                                                                    Hari Ini
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        <div className="font-mono text-xs text-muted-foreground">
                                                            {roster.date}
                                                        </div>
                                                        {roster.notes && (
                                                            <div className="mt-1 max-w-xs text-xs text-muted-foreground">
                                                                {roster.notes}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <div className="font-medium">
                                                            {roster.receptionist
                                                                ?.full_name ??
                                                                '—'}
                                                        </div>
                                                        {roster.receptionist
                                                            ?.unit_name && (
                                                            <div className="text-xs text-muted-foreground">
                                                                {
                                                                    roster
                                                                        .receptionist
                                                                        .unit_name
                                                                }
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <div className="space-y-1 text-xs">
                                                            <div className="flex items-center gap-1.5">
                                                                <Badge
                                                                    variant="outline"
                                                                    className="border-mayura-teal/50 text-[10px] text-mayura-teal"
                                                                >
                                                                    PST 1
                                                                </Badge>
                                                                <span className="text-sm font-medium text-foreground">
                                                                    {p1?.full_name ??
                                                                        '—'}
                                                                </span>
                                                            </div>
                                                            <div className="flex items-center gap-1.5">
                                                                <Badge
                                                                    variant="outline"
                                                                    className="border-mayura-navy/40 text-[10px]"
                                                                >
                                                                    PST 2
                                                                </Badge>
                                                                <span className="text-sm font-medium text-foreground">
                                                                    {p2?.full_name ??
                                                                        '—'}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        {roster.all_notified ? (
                                                            <Badge
                                                                variant="outline"
                                                                className="border-emerald-400/70 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
                                                            >
                                                                <CheckCircle2 className="mr-1 size-3" />
                                                                Terkirim
                                                            </Badge>
                                                        ) : (
                                                            <Badge variant="outline">
                                                                Menunggu 07:45
                                                            </Badge>
                                                        )}
                                                    </td>
                                                    {canManage && (
                                                        <td className="px-4 py-3 text-right">
                                                            <div className="flex flex-wrap justify-end gap-1.5">
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="outline"
                                                                    onClick={() =>
                                                                        openCreateModal(
                                                                            roster.date,
                                                                        )
                                                                    }
                                                                    data-test={`edit-roster-${roster.date}`}
                                                                >
                                                                    <Pencil className="mr-1 size-3.5" />
                                                                    Edit
                                                                </Button>
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="secondary"
                                                                    disabled={
                                                                        notifyingDate ===
                                                                        roster.date
                                                                    }
                                                                    onClick={() =>
                                                                        handleNotifyDate(
                                                                            roster.date,
                                                                        )
                                                                    }
                                                                    data-test={`notify-roster-${roster.date}`}
                                                                >
                                                                    <BellRing className="mr-1 size-3.5 text-mayura-gold" />
                                                                    Kirim WA
                                                                </Button>
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    disabled={
                                                                        deletingDate ===
                                                                        roster.date
                                                                    }
                                                                    onClick={() =>
                                                                        handleDeleteDate(
                                                                            roster.date,
                                                                        )
                                                                    }
                                                                    title="Hapus jadwal tanggal ini"
                                                                    data-test={`delete-roster-${roster.date}`}
                                                                >
                                                                    <Trash2 className="size-4 text-destructive" />
                                                                </Button>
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
                    </CardContent>
                </Card>
            </div>

            {/* Modal Atur / Edit Jadwal 3 Petugas Harian */}
            <Dialog open={modalOpen} onOpenChange={setModalOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <UserCheck className="size-5 text-mayura-teal" />
                            <span>Atur Jadwal Petugas Jaga Harian</span>
                        </DialogTitle>
                        <DialogDescription>
                            Pilih 3 pegawai berbeda untuk bertugas pada tanggal
                            terpilih: 1 Petugas Resepsionis dan 2 Petugas PST.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSaveRoster} className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="duty-date">Tanggal Jaga *</Label>
                            <Input
                                id="duty-date"
                                type="date"
                                value={form.data.duty_date}
                                onChange={(e) =>
                                    form.setData('duty_date', e.target.value)
                                }
                                required
                                data-test="duty-date-input"
                            />
                            <InputError message={form.errors.duty_date} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="duty-receptionist">
                                1. Petugas Resepsionis *
                            </Label>
                            <Select
                                value={
                                    form.data.receptionist_user_id || undefined
                                }
                                onValueChange={(val) =>
                                    form.setData('receptionist_user_id', val)
                                }
                            >
                                <SelectTrigger id="duty-receptionist">
                                    <SelectValue placeholder="Pilih petugas resepsionis" />
                                </SelectTrigger>
                                <SelectContent>
                                    {officers.map((officer) => (
                                        <SelectItem
                                            key={officer.id}
                                            value={String(officer.id)}
                                        >
                                            {officer.full_name}
                                            {officer.unit_name
                                                ? ` (${officer.unit_name})`
                                                : ''}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError
                                message={form.errors.receptionist_user_id}
                            />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="duty-pst-1">
                                    2. Petugas PST 1 *
                                </Label>
                                <Select
                                    value={
                                        form.data.pst_officer_1_user_id ||
                                        undefined
                                    }
                                    onValueChange={(val) =>
                                        form.setData(
                                            'pst_officer_1_user_id',
                                            val,
                                        )
                                    }
                                >
                                    <SelectTrigger id="duty-pst-1">
                                        <SelectValue placeholder="Pilih petugas PST 1" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {officers.map((officer) => (
                                            <SelectItem
                                                key={officer.id}
                                                value={String(officer.id)}
                                            >
                                                {officer.full_name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError
                                    message={form.errors.pst_officer_1_user_id}
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="duty-pst-2">
                                    3. Petugas PST 2 *
                                </Label>
                                <Select
                                    value={
                                        form.data.pst_officer_2_user_id ||
                                        undefined
                                    }
                                    onValueChange={(val) =>
                                        form.setData(
                                            'pst_officer_2_user_id',
                                            val,
                                        )
                                    }
                                >
                                    <SelectTrigger id="duty-pst-2">
                                        <SelectValue placeholder="Pilih petugas PST 2" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {officers.map((officer) => (
                                            <SelectItem
                                                key={officer.id}
                                                value={String(officer.id)}
                                            >
                                                {officer.full_name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError
                                    message={form.errors.pst_officer_2_user_id}
                                />
                            </div>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="duty-notes">
                                Catatan Shift (Opsional)
                            </Label>
                            <Input
                                id="duty-notes"
                                value={form.data.notes}
                                onChange={(e) =>
                                    form.setData('notes', e.target.value)
                                }
                                placeholder="Contoh: Layanan pagi dibuka 08.00 WITA"
                            />
                            <InputError message={form.errors.notes} />
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setModalOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={form.processing}
                                data-test="save-duty-schedule-btn"
                            >
                                {form.processing
                                    ? 'Menyimpan...'
                                    : 'Simpan Jadwal'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <ExcelImportDialog
                open={importOpen}
                onOpenChange={setImportOpen}
                title="Impor Jadwal Petugas Jaga dari Excel"
                description="Unggah jadwal petugas jaga bulanan (3 orang per hari: 1 Resepsionis & 2 Petugas PST) dari file Excel/CSV."
                templateUrl={importTemplate.url()}
                importUrl={importMethod.url()}
                dataTestPrefix="duty-schedules-import"
                columnsGuide={[
                    {
                        name: 'duty_date',
                        note: 'Wajib diisi. Format tanggal YYYY-MM-DD (misal 2026-12-14) atau DD/MM/YYYY.',
                    },
                    {
                        name: 'receptionist',
                        note: 'Wajib diisi. Username, NIP, email, atau nama lengkap pegawai Resepsionis.',
                    },
                    {
                        name: 'pst_officer_1 & pst_officer_2',
                        note: 'Wajib diisi dengan 2 pegawai berbeda dari Resepsionis.',
                    },
                    {
                        name: 'notes',
                        note: 'Opsional. Catatan khusus untuk hari tugas tersebut.',
                    },
                ]}
                extraNote="Jika tanggal sudah memiliki jadwal sebelumnya, impor akan memperbarui susunan petugas pada tanggal tersebut."
            />
        </>
    );
}

DutySchedulesIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Jadwal Petugas Jaga', href: index() },
    ],
};
