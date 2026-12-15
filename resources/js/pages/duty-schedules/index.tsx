import { Head, router, useForm } from '@inertiajs/react';
import {
    BellRing,
    CalendarCheck,
    CalendarClock,
    CalendarDays,
    CalendarOff,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock,
    FileSpreadsheet,
    Filter,
    List,
    MonitorPlay,
    Pencil,
    Plus,
    Save,
    Trash2,
    UserCheck,
    Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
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
import {
    destroy as holidayDestroy,
    store as holidayStore,
} from '@/routes/duty-schedules/holiday';
import { update as reminderTimeUpdate } from '@/routes/duty-schedules/reminder-time';
import { show as queueDisplayShow } from '@/routes/public/queue-display';
import type { DailyDutyRoster } from '@/types';

type OfficerOption = {
    id: number;
    full_name: string;
    phone_wa: string;
    unit_name: string | null;
};

type HolidayInfo = {
    id: number;
    date: string;
    name: string;
    is_national: boolean;
    description: string | null;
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
    monthlyHolidays?: HolidayInfo[];
    todayNonWorkingReason?: string | null;
    dutyReminderTime?: string;
    schedulerLastRunAt?: string | null;
    officers: OfficerOption[];
    canManage: boolean;
    importSummary?: ExcelImportSummary | null;
};

type CalendarCell = {
    date: string;
    day: number;
    inCurrentMonth: boolean;
    isWeekend: boolean;
    isToday: boolean;
};

const MONTH_NAMES_ID = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
];

const WEEKDAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const pad2 = (n: number) => String(n).padStart(2, '0');

const formatYmd = (year: number, monthIndex: number, day: number) =>
    `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;

const shiftMonth = (ym: string, delta: number): string => {
    const [yStr, mStr] = ym.split('-');
    const d = new Date(Number(yStr), Number(mStr) - 1 + delta, 1);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
};

const formatMonthTitle = (ym: string): string => {
    const [yStr, mStr] = ym.split('-');
    const monthIdx = Number(mStr) - 1;
    if (Number.isNaN(monthIdx) || monthIdx < 0 || monthIdx > 11) {
        return ym;
    }
    return `${MONTH_NAMES_ID[monthIdx]} ${yStr}`;
};

const formatFullDateId = (ymd: string): string => {
    const [yStr, mStr, dStr] = ymd.split('-');
    const d = new Date(Number(yStr), Number(mStr) - 1, Number(dStr));
    if (Number.isNaN(d.getTime())) {
        return ymd;
    }
    return d.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
};

const buildMonthCalendarCells = (
    ym: string,
    todayDate: string,
): CalendarCell[] => {
    const [yStr, mStr] = ym.split('-');
    const year = Number(yStr);
    const monthIndex = Number(mStr) - 1;

    const firstDayOfMonth = new Date(year, monthIndex, 1);
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    const cells: CalendarCell[] = [];
    for (let i = 0; i < totalCells; i++) {
        const cellDate = new Date(year, monthIndex, 1 - startOffset + i);
        const cYear = cellDate.getFullYear();
        const cMonth = cellDate.getMonth();
        const cDay = cellDate.getDate();
        const dateStr = formatYmd(cYear, cMonth, cDay);
        const dow = cellDate.getDay();

        cells.push({
            date: dateStr,
            day: cDay,
            inCurrentMonth: cYear === year && cMonth === monthIndex,
            isWeekend: dow === 0 || dow === 6,
            isToday: dateStr === todayDate,
        });
    }

    return cells;
};

const isWeekendYmd = (ymd: string): boolean => {
    const [yStr, mStr, dStr] = ymd.split('-');
    const d = new Date(Number(yStr), Number(mStr) - 1, Number(dStr));
    if (Number.isNaN(d.getTime())) return false;
    const dow = d.getDay();
    return dow === 0 || dow === 6;
};

const weekendLabelYmd = (ymd: string): string => {
    const [yStr, mStr, dStr] = ymd.split('-');
    const d = new Date(Number(yStr), Number(mStr) - 1, Number(dStr));
    return d.getDay() === 6 ? 'hari Sabtu' : 'hari Minggu';
};

const formatTimeShort = (iso: string | null) => {
    if (!iso) return null;
    return new Date(iso).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    });
};

const shortName = (fullName: string) => {
    const parts = fullName.trim().split(/\s+/);
    if (parts.length <= 2) {
        return fullName;
    }
    return `${parts[0]} ${parts[1]}`;
};

const rosterHasOfficer = (
    roster: DailyDutyRoster | undefined,
    officerId: number,
): boolean => {
    if (!roster) return false;
    if (roster.receptionist?.user_id === officerId) return true;
    return roster.pst_officers.some((o) => o.user_id === officerId);
};

export default function DutySchedulesIndex({
    satker,
    activeMonth,
    todayDate,
    todayRoster,
    monthlyRosters,
    monthlyHolidays = [],
    todayNonWorkingReason = null,
    dutyReminderTime = '07:45',
    schedulerLastRunAt = null,
    officers,
    canManage,
    importSummary,
}: Props) {
    const [month, setMonth] = useState(activeMonth);
    const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
    const [officerFilter, setOfficerFilter] = useState<string>('all');
    const [selectedDate, setSelectedDate] = useState<string>(() =>
        todayDate.startsWith(activeMonth)
            ? todayDate
            : (monthlyRosters[0]?.date ?? `${activeMonth}-01`),
    );

    const [modalOpen, setModalOpen] = useState(false);
    const [importOpen, setImportOpen] = useState(false);
    const [notifyingDate, setNotifyingDate] = useState<string | null>(null);
    const [confirmDeleteDate, setConfirmDeleteDate] = useState<string | null>(
        null,
    );
    const [markHolidayDate, setMarkHolidayDate] = useState<string | null>(null);
    const [markHolidayName, setMarkHolidayName] = useState('Libur Kantor');
    const [cancelHolidayDate, setCancelHolidayDate] = useState<string | null>(
        null,
    );
    const [holidayProcessing, setHolidayProcessing] = useState(false);

    const reminderTimeForm = useForm({
        duty_reminder_time: dutyReminderTime,
    });

    useEffect(() => {
        reminderTimeForm.setData('duty_reminder_time', dutyReminderTime);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dutyReminderTime]);

    const handleSaveReminderTime = (e: React.FormEvent) => {
        e.preventDefault();
        reminderTimeForm.patch(reminderTimeUpdate.url(), {
            preserveScroll: true,
        });
    };

    const schedulerIsActive = useMemo(() => {
        if (!schedulerLastRunAt) return false;
        const parsed = new Date(schedulerLastRunAt).getTime();
        if (Number.isNaN(parsed)) return false;
        return Date.now() - parsed <= 15 * 60 * 1000;
    }, [schedulerLastRunAt]);

    useEffect(() => {
        setMonth(activeMonth);
        setSelectedDate((prev) => {
            if (prev.startsWith(activeMonth)) {
                return prev;
            }
            if (todayDate.startsWith(activeMonth)) {
                return todayDate;
            }
            return monthlyRosters[0]?.date ?? `${activeMonth}-01`;
        });
    }, [activeMonth, todayDate, monthlyRosters]);

    const form = useForm({
        duty_date: todayDate,
        receptionist_user_id: '',
        pst_officer_1_user_id: '',
        pst_officer_2_user_id: '',
        notes: '',
    });

    const rostersByDate = useMemo(() => {
        const map = new Map<string, DailyDutyRoster>();
        monthlyRosters.forEach((r) => map.set(r.date, r));
        return map;
    }, [monthlyRosters]);

    const calendarCells = useMemo(
        () => buildMonthCalendarCells(activeMonth, todayDate),
        [activeMonth, todayDate],
    );

    const holidaysByDate = useMemo(() => {
        const map = new Map<string, HolidayInfo>();
        monthlyHolidays.forEach((h) => map.set(h.date, h));
        return map;
    }, [monthlyHolidays]);

    /**
     * Alasan tanggal bukan hari jaga (Sabtu/Minggu/hari libur), atau null jika hari kerja.
     * Data hari libur hanya tersedia untuk bulan aktif (dan hari ini).
     */
    const nonWorkingReasonFor = (ymd: string): string | null => {
        if (!ymd) return null;
        if (isWeekendYmd(ymd)) return weekendLabelYmd(ymd);
        const holiday = holidaysByDate.get(ymd);
        if (holiday) return `hari libur (${holiday.name})`;
        if (ymd === todayDate && todayNonWorkingReason) {
            return todayNonWorkingReason;
        }
        return null;
    };

    const todayIsNonWorking = todayNonWorkingReason !== null;

    const activeOfficerId =
        officerFilter !== 'all' ? Number(officerFilter) : null;

    const filteredMonthlyRosters = useMemo(() => {
        if (activeOfficerId === null) {
            return monthlyRosters;
        }
        return monthlyRosters.filter((r) =>
            rosterHasOfficer(r, activeOfficerId),
        );
    }, [monthlyRosters, activeOfficerId]);

    const monthStats = useMemo(() => {
        const workdaysInMonth = calendarCells.filter(
            (c) =>
                c.inCurrentMonth && !c.isWeekend && !holidaysByDate.has(c.date),
        ).length;
        const scheduledDays = monthlyRosters.length;
        const notifiedDays = monthlyRosters.filter(
            (r) => r.all_notified,
        ).length;

        return {
            workdaysInMonth,
            scheduledDays,
            notifiedDays,
            matchingOfficerDays:
                activeOfficerId !== null ? filteredMonthlyRosters.length : null,
        };
    }, [
        calendarCells,
        holidaysByDate,
        monthlyRosters,
        activeOfficerId,
        filteredMonthlyRosters.length,
    ]);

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

    const populateFormForDate = (targetDate: string) => {
        const existing =
            targetDate === todayRoster.date
                ? todayRoster
                : (rostersByDate.get(targetDate) ?? null);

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
    };

    const openCreateModal = (targetDate = todayDate) => {
        populateFormForDate(targetDate);
        setModalOpen(true);
    };

    const openMarkHolidayDialog = (targetDate: string) => {
        setMarkHolidayName('Libur Kantor');
        setMarkHolidayDate(targetDate);
    };

    const handleMarkHoliday = (e: React.FormEvent) => {
        e.preventDefault();
        if (!markHolidayDate) return;

        setHolidayProcessing(true);
        router.post(
            holidayStore.url(markHolidayDate),
            { name: markHolidayName.trim() || null },
            {
                preserveScroll: true,
                onSuccess: () => setMarkHolidayDate(null),
                onFinish: () => setHolidayProcessing(false),
            },
        );
    };

    const handleCancelHoliday = () => {
        if (!cancelHolidayDate) return;

        setHolidayProcessing(true);
        router.delete(holidayDestroy.url(cancelHolidayDate), {
            preserveScroll: true,
            onSuccess: () => setCancelHolidayDate(null),
            onFinish: () => setHolidayProcessing(false),
        });
    };

    const defaultScheduleDate = (): string => {
        if (!todayIsNonWorking) return todayDate;
        if (selectedDate && nonWorkingReasonFor(selectedDate) === null) {
            return selectedDate;
        }
        const firstWorkday = calendarCells.find(
            (c) =>
                c.inCurrentMonth &&
                c.date >= todayDate &&
                nonWorkingReasonFor(c.date) === null,
        );
        return firstWorkday?.date ?? '';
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
            onSuccess: () => {
                setSelectedDate(form.data.duty_date);
                setModalOpen(false);
            },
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

    const todayPst1 =
        todayRoster.pst_officers.find((o) => o.slot_number === 1) ??
        todayRoster.pst_officers[0] ??
        null;
    const todayPst2 =
        todayRoster.pst_officers.find((o) => o.slot_number === 2) ??
        todayRoster.pst_officers[1] ??
        null;

    const selectedRoster = rostersByDate.get(selectedDate) ?? null;
    const selectedIsWeekend = isWeekendYmd(selectedDate);
    const selectedHoliday = holidaysByDate.get(selectedDate) ?? null;
    const selectedNonWorkingReason = nonWorkingReasonFor(selectedDate);
    const modalNonWorkingReason = nonWorkingReasonFor(form.data.duty_date);
    const selectedPst1 =
        selectedRoster?.pst_officers.find((o) => o.slot_number === 1) ??
        selectedRoster?.pst_officers[0] ??
        null;
    const selectedPst2 =
        selectedRoster?.pst_officers.find((o) => o.slot_number === 2) ??
        selectedRoster?.pst_officers[1] ??
        null;

    const todayMonth = todayDate.slice(0, 7);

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
                                    onClick={() =>
                                        openCreateModal(defaultScheduleDate())
                                    }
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

                {/* Info & Pengaturan Jadwal Notifikasi Otomatis */}
                <Alert className="border-mayura-teal/40 bg-teal-50/45 dark:bg-teal-950/20">
                    <Clock className="size-4 text-mayura-teal" />
                    <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
                        <div className="space-y-1">
                            <AlertTitle className="flex flex-wrap items-center gap-2 text-sm font-semibold text-mayura-navy dark:text-teal-200">
                                <span>
                                    Notifikasi WhatsApp Otomatis Hari Kerja (
                                    {dutyReminderTime} WITA)
                                </span>
                                {schedulerIsActive ? (
                                    <Badge
                                        variant="outline"
                                        className="border-emerald-400/70 bg-emerald-50 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                                    >
                                        Scheduler Aktif
                                    </Badge>
                                ) : (
                                    <Badge
                                        variant="outline"
                                        className="border-amber-400/70 bg-amber-50 text-[11px] font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                                    >
                                        Scheduler Belum Terdeteksi
                                    </Badge>
                                )}
                            </AlertTitle>
                            <AlertDescription className="text-xs text-muted-foreground">
                                Sistem otomatis mengirimkan pengingat WhatsApp
                                setiap hari kerja (Senin–Jumat) mulai pukul{' '}
                                <strong>{dutyReminderTime} WITA</strong> kepada
                                3 petugas yang terjadwal (1 Resepsionis &amp; 2
                                Petugas PST), serta menampilkan daftar petugas
                                jaga hari ini secara langsung pada layar Display
                                Antrian.
                                {!schedulerIsActive && canManage && (
                                    <span className="mt-1 block text-amber-800 dark:text-amber-300">
                                        Pastikan cron/Task Scheduler server
                                        menjalankan{' '}
                                        <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
                                            php artisan schedule:run
                                        </code>{' '}
                                        setiap menit agar notifikasi otomatis
                                        terkirim tepat waktu.
                                    </span>
                                )}
                            </AlertDescription>
                        </div>

                        {canManage && (
                            <form
                                onSubmit={handleSaveReminderTime}
                                className="flex shrink-0 flex-col gap-1.5 sm:items-end"
                            >
                                <div className="flex items-center gap-2">
                                    <Label
                                        htmlFor="duty-reminder-time"
                                        className="text-xs font-medium whitespace-nowrap text-foreground"
                                    >
                                        Jam Kirim (WITA)
                                    </Label>
                                    <Input
                                        id="duty-reminder-time"
                                        type="time"
                                        value={
                                            reminderTimeForm.data
                                                .duty_reminder_time
                                        }
                                        onChange={(e) =>
                                            reminderTimeForm.setData(
                                                'duty_reminder_time',
                                                e.target.value,
                                            )
                                        }
                                        className="h-8 w-28 bg-background font-mono text-xs"
                                        required
                                        data-test="duty-reminder-time-input"
                                    />
                                    <Button
                                        type="submit"
                                        size="sm"
                                        disabled={
                                            reminderTimeForm.processing ||
                                            reminderTimeForm.data
                                                .duty_reminder_time ===
                                                dutyReminderTime
                                        }
                                        className="h-8 bg-mayura-teal text-white hover:bg-teal-600"
                                        data-test="save-duty-reminder-time-btn"
                                    >
                                        <Save className="mr-1.5 size-3.5" />
                                        {reminderTimeForm.processing
                                            ? 'Menyimpan...'
                                            : 'Simpan Jam'}
                                    </Button>
                                </div>
                                <InputError
                                    message={
                                        reminderTimeForm.errors
                                            .duty_reminder_time
                                    }
                                />
                            </form>
                        )}
                    </div>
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
                        {canManage && !todayIsNonWorking && (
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
                        {todayIsNonWorking && (
                            <div
                                className="mb-4 flex items-center gap-2 rounded-lg border border-rose-300/60 bg-rose-50/60 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/20 dark:text-rose-300"
                                data-test="today-non-working-notice"
                            >
                                <CalendarOff className="size-4 shrink-0" />
                                <span>
                                    Hari ini adalah {todayNonWorkingReason}.
                                    Tidak ada jadwal petugas jaga.
                                </span>
                            </div>
                        )}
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

                {/* Jadwal Bulanan: Kalender & Daftar */}
                <Card data-test="monthly-duty-schedule-card">
                    <CardHeader className="space-y-4">
                        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <CardTitle className="flex items-center gap-2 text-base">
                                        <Users className="size-4 text-mayura-teal" />
                                        <span>
                                            Jadwal Petugas —{' '}
                                            {formatMonthTitle(activeMonth)}
                                        </span>
                                    </CardTitle>
                                    <Badge
                                        variant="secondary"
                                        className="font-mono text-xs"
                                    >
                                        {monthStats.scheduledDays}/
                                        {monthStats.workdaysInMonth} Hari Kerja
                                    </Badge>
                                    {monthStats.matchingOfficerDays !==
                                        null && (
                                        <Badge className="bg-mayura-teal text-xs text-white">
                                            {monthStats.matchingOfficerDays}{' '}
                                            hari jaga petugas terpilih
                                        </Badge>
                                    )}
                                </div>
                                <CardDescription className="mt-1">
                                    Pantau dan kelola jadwal petugas bulanan
                                    dalam tampilan kalender maupun daftar tabel.
                                </CardDescription>
                            </div>

                            {/* Switcher Kalender / Daftar */}
                            <div
                                className="inline-flex w-fit rounded-lg border border-input bg-muted/40 p-0.5"
                                role="group"
                                aria-label="Mode tampilan jadwal"
                            >
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={
                                        viewMode === 'calendar'
                                            ? 'default'
                                            : 'ghost'
                                    }
                                    className={
                                        viewMode === 'calendar'
                                            ? 'bg-mayura-navy text-white hover:bg-mayura-navy/90 dark:bg-mayura-teal dark:hover:bg-teal-600'
                                            : 'text-muted-foreground'
                                    }
                                    onClick={() => setViewMode('calendar')}
                                    data-test="view-mode-calendar-btn"
                                >
                                    <CalendarDays className="mr-1.5 size-4" />
                                    Kalender
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={
                                        viewMode === 'list'
                                            ? 'default'
                                            : 'ghost'
                                    }
                                    className={
                                        viewMode === 'list'
                                            ? 'bg-mayura-navy text-white hover:bg-mayura-navy/90 dark:bg-mayura-teal dark:hover:bg-teal-600'
                                            : 'text-muted-foreground'
                                    }
                                    onClick={() => setViewMode('list')}
                                    data-test="view-mode-list-btn"
                                >
                                    <List className="mr-1.5 size-4" />
                                    Daftar Bulanan
                                </Button>
                            </div>
                        </div>

                        {/* Toolbar Navigasi Bulan & Filter Petugas */}
                        <div className="flex flex-col justify-between gap-3 border-t pt-3 md:flex-row md:items-center">
                            <div className="flex flex-wrap items-center gap-1.5">
                                <Button
                                    type="button"
                                    size="icon"
                                    variant="outline"
                                    className="size-8"
                                    onClick={() =>
                                        handleMonthChange(
                                            shiftMonth(activeMonth, -1),
                                        )
                                    }
                                    title="Bulan sebelumnya"
                                    data-test="prev-month-btn"
                                >
                                    <ChevronLeft className="size-4" />
                                </Button>
                                <Input
                                    id="duty-month-filter"
                                    type="month"
                                    value={month}
                                    onChange={(e) =>
                                        handleMonthChange(e.target.value)
                                    }
                                    className="h-8 w-40 font-mono text-xs"
                                    aria-label="Pilih bulan"
                                />
                                <Button
                                    type="button"
                                    size="icon"
                                    variant="outline"
                                    className="size-8"
                                    onClick={() =>
                                        handleMonthChange(
                                            shiftMonth(activeMonth, 1),
                                        )
                                    }
                                    title="Bulan berikutnya"
                                    data-test="next-month-btn"
                                >
                                    <ChevronRight className="size-4" />
                                </Button>
                                {activeMonth !== todayMonth && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        className="h-8 text-xs text-mayura-teal"
                                        onClick={() => {
                                            handleMonthChange(todayMonth);
                                            setSelectedDate(todayDate);
                                        }}
                                    >
                                        Bulan Ini
                                    </Button>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                                {/* Legenda Role (khusus mode kalender) */}
                                {viewMode === 'calendar' && (
                                    <div className="hidden items-center gap-3 text-[11px] text-muted-foreground xl:flex">
                                        <span className="flex items-center gap-1">
                                            <span className="inline-block size-2 rounded-full bg-amber-400" />
                                            Resepsionis
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <span className="inline-block size-2 rounded-full bg-mayura-teal" />
                                            PST 1
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <span className="inline-block size-2 rounded-full bg-mayura-navy dark:bg-slate-400" />
                                            PST 2
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <span className="inline-block size-2 rounded-full bg-rose-400" />
                                            Libur / Akhir Pekan
                                        </span>
                                    </div>
                                )}

                                {/* Filter Petugas */}
                                <div className="flex items-center gap-1.5">
                                    <Filter className="size-3.5 text-muted-foreground" />
                                    <Select
                                        value={officerFilter}
                                        onValueChange={setOfficerFilter}
                                    >
                                        <SelectTrigger
                                            className="h-8 w-52 text-xs"
                                            data-test="duty-officer-filter"
                                        >
                                            <SelectValue placeholder="Filter petugas" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                Semua Petugas
                                            </SelectItem>
                                            {officers.map((o) => (
                                                <SelectItem
                                                    key={o.id}
                                                    value={String(o.id)}
                                                >
                                                    {o.full_name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        </div>
                    </CardHeader>

                    {viewMode === 'calendar' ? (
                        <CardContent
                            className="space-y-4"
                            data-test="duty-calendar-view"
                        >
                            {/* Grid Kalender 7 Kolom (Senin - Minggu) */}
                            <div className="overflow-x-auto">
                                <div className="min-w-[680px] overflow-hidden rounded-xl border">
                                    {/* Header Nama Hari */}
                                    <div className="grid grid-cols-7 border-b bg-muted/50 text-center text-xs font-semibold text-muted-foreground uppercase">
                                        {WEEKDAY_HEADERS.map((label, idx) => (
                                            <div
                                                key={label}
                                                className={`py-2.5 ${idx >= 5 ? 'text-rose-600/80 dark:text-rose-400/80' : ''}`}
                                            >
                                                {label}
                                            </div>
                                        ))}
                                    </div>

                                    {/* Sel Tanggal */}
                                    <div className="grid grid-cols-7 divide-x divide-y">
                                        {calendarCells.map((cell) => {
                                            const roster = rostersByDate.get(
                                                cell.date,
                                            );
                                            const p1 =
                                                roster?.pst_officers.find(
                                                    (o) => o.slot_number === 1,
                                                ) ?? roster?.pst_officers[0];
                                            const p2 =
                                                roster?.pst_officers.find(
                                                    (o) => o.slot_number === 2,
                                                ) ?? roster?.pst_officers[1];
                                            const isSelected =
                                                selectedDate === cell.date;
                                            const cellHoliday =
                                                holidaysByDate.get(cell.date);
                                            const isNonWorking =
                                                cell.isWeekend ||
                                                cellHoliday !== undefined;
                                            const isDimmedByFilter =
                                                activeOfficerId !== null &&
                                                (!roster ||
                                                    !rosterHasOfficer(
                                                        roster,
                                                        activeOfficerId,
                                                    ));

                                            return (
                                                <div
                                                    key={cell.date}
                                                    role="button"
                                                    tabIndex={0}
                                                    onClick={() => {
                                                        if (
                                                            !cell.inCurrentMonth
                                                        ) {
                                                            handleMonthChange(
                                                                cell.date.slice(
                                                                    0,
                                                                    7,
                                                                ),
                                                            );
                                                        }
                                                        setSelectedDate(
                                                            cell.date,
                                                        );
                                                    }}
                                                    onKeyDown={(e) => {
                                                        if (
                                                            e.key === 'Enter' ||
                                                            e.key === ' '
                                                        ) {
                                                            e.preventDefault();
                                                            setSelectedDate(
                                                                cell.date,
                                                            );
                                                        }
                                                    }}
                                                    className={`group flex min-h-28 flex-col justify-between p-2 text-left transition outline-none focus-visible:ring-2 focus-visible:ring-mayura-teal ${
                                                        !cell.inCurrentMonth
                                                            ? 'bg-muted/25 text-muted-foreground/60'
                                                            : cellHoliday
                                                              ? 'bg-rose-50/70 dark:bg-rose-950/20'
                                                              : cell.isWeekend
                                                                ? 'bg-muted/35'
                                                                : 'bg-card hover:bg-muted/25'
                                                    } ${
                                                        isSelected
                                                            ? 'ring-2 ring-mayura-teal ring-inset'
                                                            : ''
                                                    } ${
                                                        isDimmedByFilter
                                                            ? 'opacity-40'
                                                            : ''
                                                    }`}
                                                    data-test={`calendar-cell-${cell.date}`}
                                                >
                                                    {/* Header Tanggal */}
                                                    <div className="flex items-center justify-between gap-1">
                                                        <span
                                                            className={`inline-flex size-6 items-center justify-center rounded-full font-mono text-xs font-semibold ${
                                                                cell.isToday
                                                                    ? 'bg-mayura-teal text-white'
                                                                    : isNonWorking &&
                                                                        cell.inCurrentMonth
                                                                      ? 'text-rose-600/80 dark:text-rose-400/80'
                                                                      : 'text-foreground'
                                                            }`}
                                                        >
                                                            {cell.day}
                                                        </span>
                                                        <div className="flex items-center gap-1">
                                                            {roster?.all_notified && (
                                                                <span
                                                                    title="WA pengingat sudah terkirim"
                                                                    className="text-emerald-600 dark:text-emerald-400"
                                                                >
                                                                    <CheckCircle2 className="size-3.5" />
                                                                </span>
                                                            )}
                                                            {canManage &&
                                                                cell.inCurrentMonth &&
                                                                !isNonWorking && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={(
                                                                            e,
                                                                        ) => {
                                                                            e.stopPropagation();
                                                                            setSelectedDate(
                                                                                cell.date,
                                                                            );
                                                                            openCreateModal(
                                                                                cell.date,
                                                                            );
                                                                        }}
                                                                        className="rounded p-0.5 text-muted-foreground opacity-0 transition hover:bg-muted hover:text-mayura-teal group-hover:opacity-100 focus:opacity-100"
                                                                        title={
                                                                            roster
                                                                                ? 'Ubah jadwal tanggal ini'
                                                                                : 'Atur jadwal tanggal ini'
                                                                        }
                                                                        data-test={`calendar-edit-${cell.date}`}
                                                                    >
                                                                        {roster ? (
                                                                            <Pencil className="size-3" />
                                                                        ) : (
                                                                            <Plus className="size-3.5" />
                                                                        )}
                                                                    </button>
                                                                )}
                                                        </div>
                                                    </div>

                                                    {/* Label Hari Libur */}
                                                    {cell.inCurrentMonth &&
                                                        cellHoliday && (
                                                            <div
                                                                title={
                                                                    cellHoliday.name
                                                                }
                                                                className="mt-1 line-clamp-2 text-[10px] leading-tight font-medium text-rose-700 dark:text-rose-300"
                                                                data-test={`calendar-holiday-${cell.date}`}
                                                            >
                                                                <CalendarOff className="mr-0.5 inline size-3 align-[-2px]" />
                                                                {
                                                                    cellHoliday.name
                                                                }
                                                            </div>
                                                        )}

                                                    {/* Daftar 3 Petugas */}
                                                    {roster ? (
                                                        <div className="mt-1.5 space-y-1">
                                                            {roster.receptionist && (
                                                                <div
                                                                    title={`Resepsionis: ${roster.receptionist.full_name}`}
                                                                    className={`truncate rounded border px-1.5 py-0.5 text-[10px] leading-tight font-medium ${
                                                                        activeOfficerId ===
                                                                        roster
                                                                            .receptionist
                                                                            .user_id
                                                                            ? 'border-amber-500 bg-amber-200/90 text-amber-950'
                                                                            : 'border-amber-300/70 bg-amber-50/90 text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200'
                                                                    }`}
                                                                >
                                                                    <span className="mr-1 font-bold text-amber-700 dark:text-amber-400">
                                                                        R
                                                                    </span>
                                                                    {shortName(
                                                                        roster
                                                                            .receptionist
                                                                            .full_name,
                                                                    )}
                                                                </div>
                                                            )}
                                                            {p1 && (
                                                                <div
                                                                    title={`PST 1: ${p1.full_name}`}
                                                                    className={`truncate rounded border px-1.5 py-0.5 text-[10px] leading-tight font-medium ${
                                                                        activeOfficerId ===
                                                                        p1.user_id
                                                                            ? 'border-mayura-teal bg-teal-200/90 text-teal-950'
                                                                            : 'border-teal-300/70 bg-teal-50/90 text-teal-950 dark:border-teal-800/70 dark:bg-teal-950/40 dark:text-teal-200'
                                                                    }`}
                                                                >
                                                                    <span className="mr-1 font-bold text-mayura-teal">
                                                                        P1
                                                                    </span>
                                                                    {shortName(
                                                                        p1.full_name,
                                                                    )}
                                                                </div>
                                                            )}
                                                            {p2 && (
                                                                <div
                                                                    title={`PST 2: ${p2.full_name}`}
                                                                    className={`truncate rounded border px-1.5 py-0.5 text-[10px] leading-tight font-medium ${
                                                                        activeOfficerId ===
                                                                        p2.user_id
                                                                            ? 'border-mayura-navy bg-slate-300 text-slate-950'
                                                                            : 'border-slate-300/80 bg-slate-100/90 text-slate-900 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200'
                                                                    }`}
                                                                >
                                                                    <span className="mr-1 font-bold text-mayura-navy dark:text-slate-300">
                                                                        P2
                                                                    </span>
                                                                    {shortName(
                                                                        p2.full_name,
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        cell.inCurrentMonth &&
                                                        (isNonWorking ? (
                                                            cell.isWeekend &&
                                                            !cellHoliday && (
                                                                <div className="mt-2 text-[10px] text-muted-foreground/60">
                                                                    Tidak ada
                                                                    jaga
                                                                </div>
                                                            )
                                                        ) : (
                                                            <div className="mt-2 text-[10px] text-muted-foreground/60">
                                                                {canManage
                                                                    ? 'Klik + untuk atur'
                                                                    : 'Kosong'}
                                                            </div>
                                                        ))
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>

                            {/* Panel Detail Tanggal Terpilih */}
                            <div
                                className="rounded-xl border bg-muted/20 p-4"
                                data-test="calendar-selected-day-panel"
                            >
                                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-sm font-semibold text-mayura-navy dark:text-white">
                                                {formatFullDateId(selectedDate)}
                                            </span>
                                            <Badge
                                                variant="outline"
                                                className="font-mono text-[11px]"
                                            >
                                                {selectedDate}
                                            </Badge>
                                            {selectedDate === todayDate && (
                                                <Badge className="bg-mayura-teal text-[10px] text-white">
                                                    Hari Ini
                                                </Badge>
                                            )}
                                            {selectedIsWeekend && (
                                                <Badge
                                                    variant="outline"
                                                    className="border-rose-300 text-[11px] text-rose-700 dark:text-rose-300"
                                                >
                                                    Akhir Pekan
                                                </Badge>
                                            )}
                                            {selectedHoliday && (
                                                <Badge
                                                    className="bg-rose-600 text-[11px] text-white"
                                                    data-test="calendar-selected-holiday-badge"
                                                >
                                                    <CalendarOff className="mr-1 size-3" />
                                                    {selectedHoliday.is_national
                                                        ? 'Libur Nasional'
                                                        : 'Libur'}
                                                    : {selectedHoliday.name}
                                                </Badge>
                                            )}
                                            {selectedRoster?.all_notified && (
                                                <Badge
                                                    variant="outline"
                                                    className="border-emerald-400/70 bg-emerald-50 text-[11px] text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
                                                >
                                                    <CheckCircle2 className="mr-1 size-3" />
                                                    WA Terkirim
                                                </Badge>
                                            )}
                                        </div>
                                        {selectedRoster?.notes && (
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                <strong>Catatan:</strong>{' '}
                                                {selectedRoster.notes}
                                            </p>
                                        )}
                                    </div>

                                    {canManage && (
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            {!selectedIsWeekend &&
                                                !selectedHoliday && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        className="border-rose-300 text-rose-700 hover:bg-rose-50 hover:text-rose-800 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/30"
                                                        onClick={() =>
                                                            openMarkHolidayDialog(
                                                                selectedDate,
                                                            )
                                                        }
                                                        data-test="calendar-selected-mark-holiday-btn"
                                                    >
                                                        <CalendarOff className="mr-1.5 size-3.5" />
                                                        Jadikan Hari Libur
                                                    </Button>
                                                )}
                                            {!selectedIsWeekend &&
                                                selectedHoliday && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        className="border-emerald-300 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 dark:border-emerald-900 dark:text-emerald-300 dark:hover:bg-emerald-950/30"
                                                        onClick={() =>
                                                            setCancelHolidayDate(
                                                                selectedDate,
                                                            )
                                                        }
                                                        data-test="calendar-selected-cancel-holiday-btn"
                                                    >
                                                        <CalendarCheck className="mr-1.5 size-3.5" />
                                                        Batalkan Libur
                                                    </Button>
                                                )}
                                            {selectedNonWorkingReason ===
                                                null && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant={
                                                        selectedRoster
                                                            ? 'outline'
                                                            : 'default'
                                                    }
                                                    className={
                                                        !selectedRoster
                                                            ? 'bg-mayura-navy text-white hover:bg-mayura-navy/90 dark:bg-mayura-teal dark:hover:bg-teal-600'
                                                            : undefined
                                                    }
                                                    onClick={() =>
                                                        openCreateModal(
                                                            selectedDate,
                                                        )
                                                    }
                                                    data-test="calendar-selected-edit-btn"
                                                >
                                                    {selectedRoster ? (
                                                        <>
                                                            <Pencil className="mr-1.5 size-3.5" />
                                                            Ubah Jadwal
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Plus className="mr-1.5 size-3.5" />
                                                            Atur Jadwal Tanggal
                                                            Ini
                                                        </>
                                                    )}
                                                </Button>
                                            )}
                                            {selectedRoster && (
                                                <>
                                                    {selectedNonWorkingReason ===
                                                        null && (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="secondary"
                                                            disabled={
                                                                notifyingDate ===
                                                                selectedDate
                                                            }
                                                            onClick={() =>
                                                                handleNotifyDate(
                                                                    selectedDate,
                                                                )
                                                            }
                                                            data-test="calendar-selected-notify-btn"
                                                        >
                                                            <BellRing className="mr-1.5 size-3.5 text-mayura-gold" />
                                                            {notifyingDate ===
                                                            selectedDate
                                                                ? 'Mengirim...'
                                                                : 'Kirim WA'}
                                                        </Button>
                                                    )}
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        onClick={() =>
                                                            setConfirmDeleteDate(
                                                                selectedDate,
                                                            )
                                                        }
                                                        title="Hapus jadwal tanggal ini"
                                                        data-test="calendar-selected-delete-btn"
                                                    >
                                                        <Trash2 className="size-4 text-destructive" />
                                                    </Button>
                                                </>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {selectedRoster ? (
                                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                                        <div className="rounded-lg border border-amber-300/60 bg-background p-3">
                                            <div className="flex items-center justify-between text-[11px]">
                                                <span className="font-semibold text-amber-700 dark:text-amber-400">
                                                    1 · Petugas Resepsionis
                                                </span>
                                                {selectedRoster.receptionist
                                                    ?.notified_at && (
                                                    <span className="font-mono text-emerald-600">
                                                        WA{' '}
                                                        {formatTimeShort(
                                                            selectedRoster
                                                                .receptionist
                                                                .notified_at,
                                                        )}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="mt-1 text-sm font-semibold text-foreground">
                                                {selectedRoster.receptionist
                                                    ?.full_name ?? '—'}
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                {selectedRoster.receptionist
                                                    ?.unit_name ??
                                                    'Resepsionis & Buku Tamu'}
                                            </div>
                                        </div>

                                        <div className="rounded-lg border border-mayura-teal/40 bg-background p-3">
                                            <div className="flex items-center justify-between text-[11px]">
                                                <span className="font-semibold text-mayura-teal">
                                                    2 · Petugas PST 1
                                                </span>
                                                {selectedPst1?.notified_at && (
                                                    <span className="font-mono text-emerald-600">
                                                        WA{' '}
                                                        {formatTimeShort(
                                                            selectedPst1.notified_at,
                                                        )}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="mt-1 text-sm font-semibold text-foreground">
                                                {selectedPst1?.full_name ?? '—'}
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                {selectedPst1?.unit_name ??
                                                    'Pelayanan Statistik Terpadu'}
                                            </div>
                                        </div>

                                        <div className="rounded-lg border border-mayura-navy/30 bg-background p-3">
                                            <div className="flex items-center justify-between text-[11px]">
                                                <span className="font-semibold text-mayura-navy dark:text-slate-300">
                                                    3 · Petugas PST 2
                                                </span>
                                                {selectedPst2?.notified_at && (
                                                    <span className="font-mono text-emerald-600">
                                                        WA{' '}
                                                        {formatTimeShort(
                                                            selectedPst2.notified_at,
                                                        )}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="mt-1 text-sm font-semibold text-foreground">
                                                {selectedPst2?.full_name ?? '—'}
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                {selectedPst2?.unit_name ??
                                                    'Pelayanan Statistik Terpadu'}
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <p className="mt-2 text-xs text-muted-foreground">
                                        {selectedNonWorkingReason !== null
                                            ? `Tanggal ini adalah ${selectedNonWorkingReason}. Tidak ada jadwal petugas jaga.${
                                                  selectedIsWeekend
                                                      ? ''
                                                      : canManage
                                                        ? ' Klik "Batalkan Libur" untuk menjadikannya hari kerja kembali.'
                                                        : ''
                                              }`
                                            : 'Belum ada petugas jaga yang dijadwalkan pada tanggal ini.'}
                                    </p>
                                )}
                            </div>
                        </CardContent>
                    ) : (
                        <CardContent className="p-0" data-test="duty-list-view">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="border-y bg-muted/50 text-xs text-muted-foreground uppercase">
                                        <tr>
                                            <th className="px-4 py-3">
                                                Tanggal
                                            </th>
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
                                        {filteredMonthlyRosters.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={canManage ? 5 : 4}
                                                    className="px-4 py-8 text-center text-muted-foreground"
                                                >
                                                    {activeOfficerId !== null
                                                        ? 'Petugas terpilih belum memiliki jadwal jaga pada bulan ini.'
                                                        : 'Belum ada jadwal petugas jaga pada bulan ini.'}
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredMonthlyRosters.map(
                                                (roster) => {
                                                    const p1 =
                                                        roster.pst_officers.find(
                                                            (o) =>
                                                                o.slot_number ===
                                                                1,
                                                        ) ??
                                                        roster.pst_officers[0];
                                                    const p2 =
                                                        roster.pst_officers.find(
                                                            (o) =>
                                                                o.slot_number ===
                                                                2,
                                                        ) ??
                                                        roster.pst_officers[1];
                                                    const isToday =
                                                        roster.date ===
                                                        todayDate;
                                                    const rowNonWorkingReason =
                                                        nonWorkingReasonFor(
                                                            roster.date,
                                                        );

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
                                                                            Hari
                                                                            Ini
                                                                        </Badge>
                                                                    )}
                                                                    {rowNonWorkingReason && (
                                                                        <Badge
                                                                            variant="outline"
                                                                            className="border-rose-300 text-[10px] text-rose-700 dark:text-rose-300"
                                                                            title={`Tanggal ini adalah ${rowNonWorkingReason}`}
                                                                        >
                                                                            Hari
                                                                            Libur
                                                                        </Badge>
                                                                    )}
                                                                </div>
                                                                <div className="font-mono text-xs text-muted-foreground">
                                                                    {
                                                                        roster.date
                                                                    }
                                                                </div>
                                                                {roster.notes && (
                                                                    <div className="mt-1 max-w-xs text-xs text-muted-foreground">
                                                                        {
                                                                            roster.notes
                                                                        }
                                                                    </div>
                                                                )}
                                                            </td>
                                                            <td className="px-4 py-3">
                                                                <div className="font-medium">
                                                                    {roster
                                                                        .receptionist
                                                                        ?.full_name ??
                                                                        '—'}
                                                                </div>
                                                                {roster
                                                                    .receptionist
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
                                                                            PST
                                                                            1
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
                                                                            PST
                                                                            2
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
                                                                        Menunggu{' '}
                                                                        {
                                                                            dutyReminderTime
                                                                        }
                                                                    </Badge>
                                                                )}
                                                            </td>
                                                            {canManage && (
                                                                <td className="px-4 py-3 text-right">
                                                                    <div className="flex flex-wrap justify-end gap-1.5">
                                                                        {rowNonWorkingReason ===
                                                                            null && (
                                                                            <>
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
                                                                                    Kirim
                                                                                    WA
                                                                                </Button>
                                                                            </>
                                                                        )}
                                                                        <Button
                                                                            type="button"
                                                                            size="sm"
                                                                            variant="ghost"
                                                                            onClick={() =>
                                                                                setConfirmDeleteDate(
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
                                                },
                                            )
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </CardContent>
                    )}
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
                                onChange={(e) => {
                                    const nextDate = e.target.value;
                                    if (
                                        nextDate &&
                                        rostersByDate.has(nextDate)
                                    ) {
                                        populateFormForDate(nextDate);
                                    } else {
                                        form.setData('duty_date', nextDate);
                                    }
                                }}
                                required
                                data-test="duty-date-input"
                            />
                            <InputError message={form.errors.duty_date} />
                            {modalNonWorkingReason && (
                                <p
                                    className="flex items-start gap-1.5 text-xs text-rose-600 dark:text-rose-400"
                                    data-test="duty-date-non-working-warning"
                                >
                                    <CalendarOff className="mt-0.5 size-3.5 shrink-0" />
                                    <span>
                                        Tanggal ini adalah{' '}
                                        {modalNonWorkingReason}. Jadwal jaga
                                        hanya dapat diatur pada hari kerja
                                        (Senin–Jumat, bukan hari libur).
                                    </span>
                                </p>
                            )}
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
                                disabled={
                                    form.processing ||
                                    !form.data.duty_date ||
                                    modalNonWorkingReason !== null
                                }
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

            <ConfirmDeleteDialog
                open={confirmDeleteDate !== null}
                onOpenChange={(open) => {
                    if (!open) setConfirmDeleteDate(null);
                }}
                title="Hapus Jadwal Petugas Jaga?"
                description={
                    confirmDeleteDate
                        ? `Jadwal 3 petugas jaga untuk tanggal ${formatFullDateId(confirmDeleteDate)} (${confirmDeleteDate}) akan dihapus.`
                        : ''
                }
                deleteUrl={
                    confirmDeleteDate ? destroy.url(confirmDeleteDate) : null
                }
            />

            {/* Dialog Jadikan Hari Libur */}
            <Dialog
                open={markHolidayDate !== null}
                onOpenChange={(open) => {
                    if (!open && !holidayProcessing) setMarkHolidayDate(null);
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <CalendarOff className="size-5 text-rose-600" />
                            <span>Jadikan Hari Libur?</span>
                        </DialogTitle>
                        <DialogDescription>
                            {markHolidayDate
                                ? `Tanggal ${formatFullDateId(markHolidayDate)} akan ditandai sebagai hari libur sehingga tidak ada jadwal petugas jaga dan pengingat WA.`
                                : ''}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleMarkHoliday} className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="mark-holiday-name">
                                Keterangan Libur
                            </Label>
                            <Input
                                id="mark-holiday-name"
                                value={markHolidayName}
                                maxLength={150}
                                onChange={(e) =>
                                    setMarkHolidayName(e.target.value)
                                }
                                placeholder="Contoh: Cuti Bersama / Libur Kantor"
                                data-test="mark-holiday-name-input"
                            />
                        </div>
                        {markHolidayDate &&
                            rostersByDate.has(markHolidayDate) && (
                                <Alert variant="destructive">
                                    <AlertDescription className="text-xs">
                                        Tanggal ini sudah memiliki jadwal
                                        petugas jaga. Jadwal tersebut akan
                                        dihapus.
                                    </AlertDescription>
                                </Alert>
                            )}
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={holidayProcessing}
                                onClick={() => setMarkHolidayDate(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                variant="destructive"
                                disabled={holidayProcessing}
                                data-test="confirm-mark-holiday-btn"
                            >
                                {holidayProcessing
                                    ? 'Menyimpan...'
                                    : 'Jadikan Libur'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Dialog Batalkan Libur */}
            <Dialog
                open={cancelHolidayDate !== null}
                onOpenChange={(open) => {
                    if (!open && !holidayProcessing) setCancelHolidayDate(null);
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <CalendarCheck className="size-5 text-emerald-600" />
                            <span>Batalkan Hari Libur?</span>
                        </DialogTitle>
                        <DialogDescription>
                            {cancelHolidayDate
                                ? `Libur "${holidaysByDate.get(cancelHolidayDate)?.name ?? ''}" pada ${formatFullDateId(cancelHolidayDate)} akan dibatalkan dan tanggal tersebut kembali menjadi hari kerja (dapat diisi petugas jaga).`
                                : ''}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={holidayProcessing}
                            onClick={() => setCancelHolidayDate(null)}
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            className="bg-emerald-600 text-white hover:bg-emerald-700"
                            disabled={holidayProcessing}
                            onClick={handleCancelHoliday}
                            data-test="confirm-cancel-holiday-btn"
                        >
                            {holidayProcessing
                                ? 'Memproses...'
                                : 'Batalkan Libur'}
                        </Button>
                    </DialogFooter>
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
                extraNote="Jika tanggal sudah memiliki jadwal sebelumnya, impor akan memperbarui susunan petugas pada tanggal tersebut. Baris dengan tanggal Sabtu, Minggu, atau hari libur akan dilewati."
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
