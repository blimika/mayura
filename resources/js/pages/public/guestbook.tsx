import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    BarChart3,
    BellRing,
    Briefcase,
    CalendarOff,
    Check,
    CheckCircle2,
    Clock3,
    Copy,
    FileUp,
    Mail,
    Printer,
    RotateCcw,
    Search,
    Sparkles,
    Ticket,
    User,
    Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CustomFieldsRenderer } from '@/components/CustomFieldsRenderer';
import { GuestbookPhotoCapture } from '@/components/GuestbookPhotoCapture';
import InputError from '@/components/input-error';
import { MayuraLogo } from '@/components/MayuraLogo';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { VisitorBiodataFields } from '@/components/VisitorBiodataFields';
import { useVisitorLookup } from '@/hooks/use-visitor-lookup';
import PublicSatkerLayout from '@/layouts/PublicSatkerLayout';
import { store as storeGuestbook } from '@/routes/public/guestbook';
import { create as createPublicRequest } from '@/routes/public/requests';
import { index as publicTrackingIndex } from '@/routes/public/tracking';
import { lookup as lookupVisitor } from '@/routes/public/visitors';
import type {
    GuestbookReceipt,
    OfficeStatus,
    PublicEmployeeOption,
    PublicSatkerInfo,
    PublicServiceOption,
    PublicUnitOption,
    SelectOption,
    VisitorProfilePayload,
} from '@/types';

type Props = {
    satker: PublicSatkerInfo;
    pstServices: PublicServiceOption[];
    officeServices: PublicServiceOption[];
    units: PublicUnitOption[];
    employees: PublicEmployeeOption[];
    institutionTypes?: SelectOption[];
    genders: SelectOption[];
    occupations?: SelectOption[];
    educations?: SelectOption[];
    partyTypes?: SelectOption[];
    photoEnabled?: boolean;
    officeStatus?: OfficeStatus;
    guestbookReceipt?: GuestbookReceipt | null;
};

type GuestbookFormData = {
    phone_wa: string;
    full_name: string;
    birth_year: string;
    gender: string;
    education: string;
    occupation: string;
    institution_name: string;
    email: string;
    address: string;
    photo: File | null;
    visit_category: 'PST' | 'URUSAN_KANTOR';
    visit_party_type: 'PERORANGAN' | 'KELOMPOK';
    male_count: string;
    female_count: string;
    service_type_id: string;
    target_unit_id: string;
    target_employee_id: string;
    purpose_detail: string;
    custom_answers: Record<string, string>;
    attachment: File | null;
};

export default function PublicGuestbook({
    satker,
    pstServices,
    officeServices,
    units,
    employees,
    genders,
    occupations = [],
    educations = [],
    photoEnabled = true,
    officeStatus,
    guestbookReceipt,
}: Props) {
    const [step, setStep] = useState<1 | 2>(1);
    const [stepOneError, setStepOneError] = useState<string | null>(null);
    const [photoDeclined, setPhotoDeclined] = useState(false);
    const [receipt, setReceipt] = useState<GuestbookReceipt | null>(
        guestbookReceipt ?? null,
    );
    const [copiedCode, setCopiedCode] = useState(false);
    const currentYear = new Date().getFullYear();

    useEffect(() => {
        if (guestbookReceipt) {
            setReceipt(guestbookReceipt);
        }
    }, [guestbookReceipt]);

    const form = useForm<GuestbookFormData>({
        phone_wa: '',
        full_name: '',
        birth_year: '',
        gender: '',
        education: '',
        occupation: '',
        institution_name: '',
        email: '',
        address: '',
        photo: null,
        visit_category: 'PST',
        visit_party_type: 'PERORANGAN',
        male_count: '0',
        female_count: '0',
        service_type_id: pstServices[0] ? String(pstServices[0].id) : '',
        target_unit_id: '',
        target_employee_id: '',
        purpose_detail: '',
        custom_answers: {},
        attachment: null,
    });

    const handleVisitorFound = useCallback(
        (visitor: VisitorProfilePayload) => {
            form.setData((prev) => ({
                ...prev,
                full_name: visitor.full_name ?? prev.full_name,
                birth_year:
                    visitor.birth_year !== null &&
                    visitor.birth_year !== undefined
                        ? String(visitor.birth_year)
                        : '',
                gender: visitor.gender ?? '',
                education: visitor.education ?? '',
                occupation: visitor.occupation ?? '',
                institution_name: visitor.institution_name ?? '',
                email: visitor.email ?? '',
                address: visitor.address ?? '',
            }));
        },
        [form],
    );

    const buildLookupUrl = useCallback(
        (phone: string) =>
            lookupVisitor.url(satker.slug, {
                query: { phone_wa: phone },
            }),
        [satker.slug],
    );

    const { lookupStatus, triggerLookup, scheduleLookup, resetLookup } =
        useVisitorLookup(buildLookupUrl, handleVisitorFound);

    useEffect(() => {
        return scheduleLookup(form.data.phone_wa);
    }, [form.data.phone_wa, scheduleLookup]);

    const activeServiceList =
        form.data.visit_category === 'PST' ? pstServices : officeServices;

    const selectedService = activeServiceList.find(
        (item) => String(item.id) === form.data.service_type_id,
    );

    const filteredEmployees = form.data.target_unit_id
        ? employees.filter(
              (emp) => String(emp.unit_id ?? '') === form.data.target_unit_id,
          )
        : employees;

    const handleCategoryChange = (category: 'PST' | 'URUSAN_KANTOR') => {
        const list = category === 'PST' ? pstServices : officeServices;
        form.setData((prev) => ({
            ...prev,
            visit_category: category,
            service_type_id: list[0] ? String(list[0].id) : '',
            custom_answers: {},
            target_unit_id: '',
            target_employee_id: '',
            attachment: category === 'PST' ? prev.attachment : null,
        }));
    };

    const handleServiceChange = (serviceId: string) => {
        form.setData((prev) => ({
            ...prev,
            service_type_id: serviceId,
            custom_answers: {},
        }));
    };

    const handleCustomAnswerChange = (key: string, value: string) => {
        form.setData((prev) => ({
            ...prev,
            custom_answers: {
                ...prev.custom_answers,
                [key]: value,
            },
        }));
    };

    const handleNextStep = () => {
        const phone = form.data.phone_wa.trim();
        const phoneDigits = phone.replace(/\D/g, '');
        const name = form.data.full_name.trim();
        const birthYearTrimmed = form.data.birth_year.trim();

        if (phoneDigits.length < 7) {
            setStepOneError(
                'Nomor WhatsApp minimal 7 digit (nomor Indonesia 08.../628... atau nomor internasional dengan kode negara, misal +65..., +60..., +1...).',
            );
            return;
        }
        if (name === '') {
            setStepOneError('Nama lengkap wajib diisi.');
            return;
        }
        if (birthYearTrimmed !== '') {
            const yearNum = Number(birthYearTrimmed);
            if (
                !Number.isInteger(yearNum) ||
                birthYearTrimmed.length !== 4 ||
                yearNum < 1920 ||
                yearNum > currentYear
            ) {
                setStepOneError(
                    `Tahun lahir harus berupa 4 digit antara 1920 hingga ${currentYear}.`,
                );
                return;
            }
        }
        if (form.data.gender === '') {
            setStepOneError('Jenis kelamin wajib dipilih.');
            return;
        }
        if (form.data.education === '') {
            setStepOneError('Pendidikan terakhir wajib dipilih.');
            return;
        }
        if (form.data.occupation === '') {
            setStepOneError('Pekerjaan wajib dipilih.');
            return;
        }

        setStepOneError(null);
        setStep(2);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        form.transform((data) => ({
            ...data,
            birth_year: data.birth_year ? Number(data.birth_year) : null,
            gender: data.gender || null,
            education: data.education || null,
            occupation: data.occupation || null,
            address: data.address || null,
            photo: photoEnabled ? data.photo : null,
            male_count:
                data.visit_party_type === 'KELOMPOK'
                    ? Number(data.male_count || 0)
                    : 0,
            female_count:
                data.visit_party_type === 'KELOMPOK'
                    ? Number(data.female_count || 0)
                    : 0,
            service_type_id: data.service_type_id
                ? Number(data.service_type_id)
                : null,
            target_unit_id: data.target_unit_id
                ? Number(data.target_unit_id)
                : null,
            target_employee_id: data.target_employee_id
                ? Number(data.target_employee_id)
                : null,
        }));

        form.post(storeGuestbook.url(satker.slug), {
            forceFormData: true,
            preserveScroll: true,
            onError: (errors) => {
                const stepOneKeys = [
                    'phone_wa',
                    'full_name',
                    'birth_year',
                    'email',
                    'gender',
                    'education',
                    'occupation',
                    'institution_name',
                    'address',
                    'photo',
                ];
                if (stepOneKeys.some((key) => key in errors)) {
                    setStep(1);
                }
            },
        });
    };

    const copyQueueOrVisitCode = async (code: string) => {
        try {
            await navigator.clipboard.writeText(code);
            setCopiedCode(true);
            toast.success('Nomor antrian / kode kunjungan disalin.');
            window.setTimeout(() => setCopiedCode(false), 1800);
        } catch {
            toast.error('Gagal menyalin kode.');
        }
    };

    const resetForNewVisit = () => {
        setReceipt(null);
        setStep(1);
        setPhotoDeclined(false);
        setCopiedCode(false);
        resetLookup();
        form.reset();
        form.setData(
            'service_type_id',
            pstServices[0] ? String(pstServices[0].id) : '',
        );
    };

    return (
        <PublicSatkerLayout
            satker={satker}
            subtitle="Kiosk & Portal Buku Tamu Digital"
        >
            <Head title={`Buku Tamu — ${satker.name}`} />

            {receipt ? (
                <Card
                    className="mx-auto max-w-2xl overflow-hidden border-2 border-mayura-teal/40 shadow-md print:max-w-md print:border print:border-slate-400 print:shadow-none"
                    data-test="guestbook-receipt"
                >
                    <div className="h-2 w-full bg-mayura-teal print:hidden" />

                    {/* Header khusus cetak thermal (monochrome) */}
                    <div className="hidden border-b border-dashed border-slate-400 px-6 py-4 text-center print:block">
                        <div className="mb-2 flex justify-center">
                            <MayuraLogo
                                variant="monochrome"
                                size="sm"
                                layout="vertical"
                                alt="Logo MAYURA"
                            />
                        </div>
                        <div className="text-xs font-bold tracking-wider text-black uppercase">
                            Badan Pusat Statistik · {satker.name} ({satker.code}
                            )
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-700">
                            {satker.address}
                        </div>
                    </div>

                    <CardHeader className="pb-2 text-center">
                        <div className="mx-auto mb-3 flex size-16 items-center justify-center rounded-2xl bg-teal-100 text-mayura-teal dark:bg-teal-950 dark:text-teal-300 print:hidden">
                            <CheckCircle2 className="size-9" />
                        </div>
                        <CardTitle className="text-2xl font-bold text-mayura-navy dark:text-white print:text-lg">
                            Tiket Antrian &amp; Check-In Kunjungan
                        </CardTitle>
                        <CardDescription className="text-base print:text-xs">
                            Terima kasih. Silakan menunggu panggilan petugas di
                            area layanan {satker.name}.
                        </CardDescription>
                    </CardHeader>

                    <CardContent className="space-y-6 p-6 print:space-y-4 print:p-4">
                        <div
                            className={`rounded-2xl border-2 border-dashed p-6 text-center print:p-4 ${
                                receipt.visit_category === 'PST'
                                    ? 'border-mayura-teal/50 bg-teal-50/60 dark:bg-teal-950/25'
                                    : 'border-mayura-orange/50 bg-orange-50/60 dark:bg-orange-950/25'
                            }`}
                        >
                            <div className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                                Nomor Antrian Anda
                            </div>
                            <div
                                className="mt-2 font-mono text-5xl font-extrabold tracking-widest text-mayura-navy sm:text-6xl dark:text-white print:text-5xl print:text-black"
                                data-test="receipt-queue-number"
                            >
                                {receipt.queue_number ?? receipt.visit_code}
                            </div>
                            <div className="mt-2 font-mono text-xs text-muted-foreground">
                                Kode Kunjungan:{' '}
                                <span className="font-semibold text-foreground">
                                    {receipt.visit_code}
                                </span>
                            </div>

                            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 print:hidden">
                                <Badge
                                    className={`px-3 py-1 text-xs font-semibold text-white ${
                                        receipt.visit_category === 'PST'
                                            ? 'bg-mayura-teal'
                                            : 'bg-mayura-orange'
                                    }`}
                                >
                                    MENUNGGU LAYANAN
                                </Badge>
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="min-h-10"
                                    onClick={() =>
                                        void copyQueueOrVisitCode(
                                            receipt.queue_number ??
                                                receipt.visit_code,
                                        )
                                    }
                                >
                                    {copiedCode ? (
                                        <Check className="mr-1.5 size-4 text-emerald-600" />
                                    ) : (
                                        <Copy className="mr-1.5 size-4" />
                                    )}
                                    Salin Nomor
                                </Button>
                            </div>
                        </div>

                        <dl className="grid grid-cols-1 gap-4 rounded-xl border bg-muted/30 p-5 text-sm sm:grid-cols-2 print:bg-white print:p-3 print:text-xs">
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Nama Pengunjung
                                </dt>
                                <dd className="mt-0.5 font-semibold">
                                    {receipt.visitor_name ?? '-'}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Nomor WhatsApp
                                </dt>
                                <dd className="mt-0.5 font-mono font-medium">
                                    {receipt.phone_wa ?? '-'}
                                </dd>
                            </div>
                            {receipt.email && (
                                <div>
                                    <dt className="text-xs text-muted-foreground">
                                        Email
                                    </dt>
                                    <dd className="mt-0.5 font-medium break-all">
                                        {receipt.email}
                                    </dd>
                                </div>
                            )}
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Jalur Kunjungan
                                </dt>
                                <dd className="mt-0.5">
                                    <Badge
                                        variant="outline"
                                        className={
                                            receipt.visit_category === 'PST'
                                                ? 'border-mayura-teal text-mayura-teal'
                                                : 'border-mayura-orange text-mayura-orange'
                                        }
                                    >
                                        {receipt.visit_category}
                                    </Badge>
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Layanan Tujuan
                                </dt>
                                <dd className="mt-0.5 font-semibold">
                                    {receipt.service_type_name ?? '-'}
                                </dd>
                            </div>
                            {receipt.target_unit_name && (
                                <div>
                                    <dt className="text-xs text-muted-foreground">
                                        Unit Tujuan
                                    </dt>
                                    <dd className="mt-0.5 font-medium">
                                        {receipt.target_unit_name}
                                    </dd>
                                </div>
                            )}
                            {receipt.target_employee_name && (
                                <div>
                                    <dt className="text-xs text-muted-foreground">
                                        Pegawai Tujuan
                                    </dt>
                                    <dd className="mt-0.5 font-medium">
                                        {receipt.target_employee_name}
                                    </dd>
                                </div>
                            )}
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Jenis Kunjungan
                                </dt>
                                <dd className="mt-0.5 font-medium">
                                    {receipt.visit_party_type === 'KELOMPOK'
                                        ? `Kelompok (${receipt.male_count ?? 0} Laki-laki, ${receipt.female_count ?? 0} Perempuan · Total ${(receipt.male_count ?? 0) + (receipt.female_count ?? 0)} orang)`
                                        : 'Perorangan'}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Waktu Check-In
                                </dt>
                                <dd className="mt-0.5 font-mono text-xs">
                                    {new Date(
                                        receipt.checkin_at,
                                    ).toLocaleString('id-ID', {
                                        dateStyle: 'medium',
                                        timeStyle: 'short',
                                    })}
                                </dd>
                            </div>
                        </dl>

                        {receipt.photo_url && (
                            <div className="flex items-center gap-4 rounded-xl border bg-muted/20 p-4 print:hidden">
                                <img
                                    src={receipt.photo_url}
                                    alt="Foto Pengunjung"
                                    className="size-20 rounded-lg border object-cover"
                                />
                                <div className="text-xs text-muted-foreground">
                                    <div className="font-semibold text-foreground">
                                        Foto Pengunjung Tersimpan
                                    </div>
                                    <p className="mt-0.5">
                                        Foto Anda telah tercatat untuk keperluan
                                        layanan buku tamu.
                                    </p>
                                </div>
                            </div>
                        )}

                        {receipt.custom_answers &&
                            receipt.custom_answers.length > 0 && (
                                <div className="space-y-2 rounded-xl border p-4 text-xs">
                                    <div className="font-semibold text-muted-foreground uppercase">
                                        Detail Isian Layanan
                                    </div>
                                    <dl className="grid gap-2">
                                        {receipt.custom_answers.map((item) => (
                                            <div key={item.key}>
                                                <dt className="text-muted-foreground">
                                                    {item.label}
                                                </dt>
                                                <dd className="font-medium text-foreground">
                                                    {item.value}
                                                </dd>
                                            </div>
                                        ))}
                                    </dl>
                                </div>
                            )}

                        <Alert className="print:hidden">
                            <Mail className="size-4" />
                            <AlertTitle>
                                {receipt.email
                                    ? 'Notifikasi WhatsApp & Email'
                                    : 'Notifikasi WhatsApp'}
                            </AlertTitle>
                            <AlertDescription>
                                Bukti pendaftaran kunjungan dan nomor antrian
                                Anda telah dikirim ke WhatsApp{' '}
                                <strong>{receipt.phone_wa}</strong>
                                {receipt.email ? (
                                    <>
                                        {' '}
                                        dan email{' '}
                                        <strong>{receipt.email}</strong>
                                    </>
                                ) : null}
                                .
                            </AlertDescription>
                        </Alert>

                        <div className="flex flex-col gap-3 sm:flex-row print:hidden">
                            <Button
                                type="button"
                                variant="outline"
                                className="min-h-[52px] border-mayura-navy/30 px-5 text-base font-semibold text-mayura-navy dark:text-white"
                                onClick={() => window.print()}
                                data-test="print-receipt-btn"
                            >
                                <Printer className="mr-2 size-5" />
                                Cetak Struk
                            </Button>
                            <Button
                                type="button"
                                className="min-h-[52px] flex-1 bg-mayura-navy text-base font-semibold text-white hover:bg-mayura-navy/90"
                                onClick={resetForNewVisit}
                            >
                                <RotateCcw className="mr-2 size-5" />
                                Selesai / Tamu Berikutnya
                            </Button>
                            <Button
                                variant="outline"
                                className="min-h-[52px] text-base"
                                asChild
                            >
                                <Link href={publicTrackingIndex(satker.slug)}>
                                    <Search className="mr-2 size-4" />
                                    Lacak Layanan
                                </Link>
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            ) : officeStatus && !officeStatus.is_open ? (
                <Card
                    className="mx-auto max-w-2xl overflow-hidden border-amber-300/70 shadow-md dark:border-amber-800/70"
                    data-test="guestbook-office-closed"
                >
                    <div className="h-2 w-full bg-gradient-to-r from-amber-500 via-orange-500 to-mayura-navy" />
                    <CardHeader className="space-y-3 pt-8 text-center">
                        <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 shadow-xs dark:bg-amber-950/60 dark:text-amber-300">
                            <CalendarOff className="size-8" />
                        </div>
                        <div className="flex justify-center">
                            <Badge className="border-amber-300 bg-amber-100 text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
                                {officeStatus.is_outside_service_hours
                                    ? 'Di Luar Jam Layanan'
                                    : 'Kantor Tutup'}{' '}
                                · {officeStatus.today_label}
                            </Badge>
                        </div>
                        <CardTitle className="text-2xl text-mayura-navy dark:text-white">
                            Layanan Kunjungan Langsung Sedang Tutup
                        </CardTitle>
                        <CardDescription className="mx-auto max-w-lg text-sm leading-relaxed">
                            {officeStatus.message}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-5 pb-8">
                        <div className="grid gap-3 rounded-2xl border bg-muted/30 p-4 text-sm sm:grid-cols-2">
                            <div>
                                <div className="text-xs text-muted-foreground">
                                    Alasan Tutup
                                </div>
                                <div className="mt-0.5 font-semibold text-foreground">
                                    {officeStatus.reason ?? 'Hari Libur'}
                                </div>
                            </div>
                            <div>
                                <div className="text-xs text-muted-foreground">
                                    Kunjungan Langsung Buka Kembali
                                </div>
                                <div className="mt-0.5 font-semibold text-mayura-teal">
                                    {officeStatus.reopen_label ??
                                        officeStatus.next_working_day_label}
                                </div>
                            </div>
                        </div>

                        <Alert className="border-mayura-teal/30 bg-teal-50/60 dark:border-teal-800 dark:bg-teal-950/30">
                            <Ticket className="size-4 text-mayura-teal" />
                            <AlertTitle>
                                Butuh Layanan Data atau Konsultasi?
                            </AlertTitle>
                            <AlertDescription className="text-xs leading-relaxed">
                                Anda tetap dapat mengajukan{' '}
                                <strong>Permintaan Layanan Online</strong>{' '}
                                kapan saja.{' '}
                                {officeStatus.is_before_open
                                    ? `Pengajuan akan mulai diproses hari ini mulai pukul ${officeStatus.service_start_time ?? '08:00'} WITA`
                                    : 'Pengajuan akan mulai diproses pada hari kerja berikutnya'}{' '}
                                dengan perhitungan target SLA berdasarkan hari
                                kerja (di luar Sabtu, Minggu, dan hari besar).
                            </AlertDescription>
                        </Alert>

                        <div className="flex flex-col gap-3 sm:flex-row">
                            <Button
                                className="min-h-[48px] flex-1 bg-mayura-teal text-white hover:bg-teal-600"
                                asChild
                            >
                                <Link href={createPublicRequest(satker.slug)}>
                                    <Ticket className="mr-2 size-4" />
                                    Ajukan Permintaan Layanan Online
                                </Link>
                            </Button>
                            <Button
                                variant="outline"
                                className="min-h-[48px]"
                                asChild
                            >
                                <Link href={publicTrackingIndex(satker.slug)}>
                                    <Search className="mr-2 size-4" />
                                    Lacak Status Tiket
                                </Link>
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            ) : (
                <div className="space-y-6">
                    {/* Hero Banner — Cantik, Menarik & Informatif */}
                    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-mayura-navy via-[#12365f] to-teal-800 p-6 text-white shadow-md sm:p-8">
                        <div className="pointer-events-none absolute -top-20 -right-16 size-64 rounded-full bg-teal-400/20 blur-3xl" />
                        <div className="pointer-events-none absolute -bottom-24 left-12 size-56 rounded-full bg-amber-400/15 blur-3xl" />

                        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                            <div className="space-y-2.5">
                                <div className="flex flex-wrap items-center gap-2">
                                    <Badge className="border-teal-300/30 bg-teal-400/20 text-teal-100 hover:bg-teal-400/25">
                                        Portal Registrasi Lobi · BPS{' '}
                                        {satker.code}
                                    </Badge>
                                    <Badge className="border-amber-300/30 bg-amber-400/15 text-amber-100 hover:bg-amber-400/20">
                                        {pstServices.length} Layanan PST ·{' '}
                                        {officeServices.length} Urusan Kantor
                                    </Badge>
                                    <Badge className="border-emerald-300/30 bg-emerald-400/15 text-emerald-100 hover:bg-emerald-400/20">
                                        Hari Kerja (Senin–Jumat, di luar hari
                                        libur)
                                    </Badge>
                                </div>
                                <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                                    Selamat Datang di Buku Tamu Pengunjung
                                </h1>
                                <p className="max-w-2xl text-sm leading-relaxed text-slate-200">
                                    Lengkapi biodata dan pilih keperluan
                                    kunjungan Anda di{' '}
                                    <strong className="text-white">
                                        {satker.name}
                                    </strong>{' '}
                                    untuk mendapatkan nomor antrian lobi secara
                                    instan.
                                </p>
                            </div>

                            {/* Step Indicator */}
                            <div className="flex shrink-0 items-center gap-2 rounded-2xl border border-white/15 bg-white/10 p-2 backdrop-blur-xs">
                                <button
                                    type="button"
                                    onClick={() => setStep(1)}
                                    className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                                        step === 1
                                            ? 'bg-white text-mayura-navy shadow-xs'
                                            : 'text-teal-200 hover:bg-white/10'
                                    }`}
                                >
                                    <span className="flex size-6 items-center justify-center rounded-full bg-mayura-teal/20 font-mono text-xs font-bold text-mayura-teal">
                                        {step > 1 ? '✓' : '1'}
                                    </span>
                                    <span>Biodata</span>
                                </button>
                                <ArrowRight className="size-4 text-white/50" />
                                <div
                                    className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                                        step === 2
                                            ? 'bg-white text-mayura-navy shadow-xs'
                                            : 'text-white/70'
                                    }`}
                                >
                                    <span
                                        className={`flex size-6 items-center justify-center rounded-full font-mono text-xs font-bold ${
                                            step === 2
                                                ? 'bg-mayura-teal text-white'
                                                : 'bg-white/15 text-white/80'
                                        }`}
                                    >
                                        2
                                    </span>
                                    <span>Keperluan</span>
                                </div>
                            </div>
                        </div>

                        {/* Info Highlights Strip */}
                        <div className="relative mt-6 grid gap-3 border-t border-white/15 pt-5 sm:grid-cols-3">
                            <div className="flex items-start gap-3 rounded-xl bg-white/10 p-3 backdrop-blur-xs">
                                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-teal-400/20 text-teal-200">
                                    <Sparkles className="size-4" />
                                </div>
                                <div className="text-xs">
                                    <div className="font-semibold text-white">
                                        Isi Otomatis via WhatsApp
                                    </div>
                                    <p className="mt-0.5 text-slate-200/90">
                                        Tamu yang pernah berkunjung cukup
                                        masukkan nomor WA untuk auto-fill
                                        biodata.
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-start gap-3 rounded-xl bg-white/10 p-3 backdrop-blur-xs">
                                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-400/20 text-amber-200">
                                    <BellRing className="size-4" />
                                </div>
                                <div className="text-xs">
                                    <div className="font-semibold text-white">
                                        Antrian &amp; Notifikasi Instan
                                    </div>
                                    <p className="mt-0.5 text-slate-200/90">
                                        Nomor antrian otomatis dikirim ke
                                        WhatsApp serta Email (jika diisi).
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-start gap-3 rounded-xl bg-white/10 p-3 backdrop-blur-xs">
                                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-400/20 text-sky-200">
                                    <Clock3 className="size-4" />
                                </div>
                                <div className="text-xs">
                                    <div className="font-semibold text-white">
                                        Layanan PST &amp; Urusan Kantor
                                    </div>
                                    <p className="mt-0.5 text-slate-200/90">
                                        Mendukung kunjungan perorangan maupun
                                        rombongan/kelompok secara terdata.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {(form.errors as Record<string, string>).office_closed && (
                        <Alert variant="destructive">
                            <CalendarOff className="size-4" />
                            <AlertTitle>Kantor Sedang Tutup</AlertTitle>
                            <AlertDescription>
                                {
                                    (form.errors as Record<string, string>)
                                        .office_closed
                                }
                            </AlertDescription>
                        </Alert>
                    )}

                    <form onSubmit={handleSubmit}>
                        {step === 1 && (
                            <Card className="overflow-hidden border-mayura-navy/10 shadow-sm">
                                <CardHeader className="space-y-1 border-b bg-muted/20 p-5 sm:p-6">
                                    <CardTitle className="flex items-center gap-2.5 text-xl text-mayura-navy dark:text-white">
                                        <div className="flex size-10 items-center justify-center rounded-xl bg-mayura-teal/15 text-mayura-teal">
                                            <User className="size-5" />
                                        </div>
                                        <span>
                                            Langkah 1 — Biodata Pengunjung
                                        </span>
                                    </CardTitle>
                                    <CardDescription className="text-sm">
                                        Masukkan nomor WhatsApp aktif Anda. Jika
                                        pernah berkunjung atau mengajukan
                                        layanan sebelumnya, biodata akan terisi
                                        otomatis.
                                    </CardDescription>
                                </CardHeader>

                                <CardContent className="space-y-6 p-5 sm:p-6">
                                    {stepOneError && (
                                        <Alert variant="destructive">
                                            <AlertTitle>
                                                Periksa Isian Langkah 1
                                            </AlertTitle>
                                            <AlertDescription>
                                                {stepOneError}
                                            </AlertDescription>
                                        </Alert>
                                    )}

                                    <VisitorBiodataFields
                                        idPrefix="guest"
                                        values={{
                                            phone_wa: form.data.phone_wa,
                                            full_name: form.data.full_name,
                                            birth_year: form.data.birth_year,
                                            gender: form.data.gender,
                                            education: form.data.education,
                                            occupation: form.data.occupation,
                                            institution_name:
                                                form.data.institution_name,
                                            email: form.data.email,
                                            address: form.data.address,
                                        }}
                                        errors={form.errors}
                                        onChange={(field, value) =>
                                            form.setData((prev) => ({
                                                ...prev,
                                                [field]: value,
                                            }))
                                        }
                                        genders={genders}
                                        educations={educations}
                                        occupations={occupations}
                                        lookupStatus={lookupStatus}
                                        onLookupClick={() =>
                                            void triggerLookup(
                                                form.data.phone_wa,
                                                true,
                                            )
                                        }
                                        requireDemographics
                                        autoFocusPhone
                                        phoneTestId="guestbook-phone-input"
                                        emailHint="Jika diisi, bukti kunjungan langsung dan pengingat survei kepuasan juga akan dikirim ke email Anda."
                                    />

                                    {photoEnabled && (
                                        <GuestbookPhotoCapture
                                            value={form.data.photo}
                                            declined={photoDeclined}
                                            onChange={(file, declined) => {
                                                setPhotoDeclined(declined);
                                                form.setData('photo', file);
                                            }}
                                            error={form.errors.photo}
                                        />
                                    )}

                                    <div className="flex flex-col items-center justify-between gap-3 border-t pt-4 sm:flex-row">
                                        <p className="text-xs text-muted-foreground">
                                            Tanda{' '}
                                            <span className="font-semibold text-foreground">
                                                *
                                            </span>{' '}
                                            menandakan isian wajib dilengkapi.
                                        </p>
                                        <Button
                                            type="button"
                                            onClick={handleNextStep}
                                            className="min-h-[52px] w-full bg-mayura-navy px-8 text-base font-semibold text-white shadow-xs hover:bg-mayura-navy/90 sm:w-auto"
                                            data-test="guestbook-next-step"
                                        >
                                            Lanjut ke Keperluan
                                            <ArrowRight className="ml-2 size-5" />
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {step === 2 && (
                            <Card className="shadow-sm">
                                <CardHeader className="space-y-1 p-5 sm:p-6">
                                    <CardTitle className="flex items-center gap-2.5 text-xl">
                                        <div className="flex size-10 items-center justify-center rounded-xl bg-mayura-teal/15 text-mayura-teal">
                                            <Briefcase className="size-5" />
                                        </div>
                                        <span>
                                            Langkah 2 — Jalur &amp; Keperluan
                                            Kunjungan
                                        </span>
                                    </CardTitle>
                                    <CardDescription className="text-sm">
                                        Sentuh kartu kategori sesuai keperluan
                                        kunjungan Anda hari ini.
                                    </CardDescription>
                                </CardHeader>

                                <CardContent className="space-y-6 p-5 pt-0 sm:p-6 sm:pt-0">
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleCategoryChange('PST')
                                            }
                                            className={`flex min-h-[116px] items-start gap-4 rounded-2xl border-2 p-5 text-left transition ${
                                                form.data.visit_category ===
                                                'PST'
                                                    ? 'border-mayura-teal bg-teal-50/70 shadow-sm ring-4 ring-mayura-teal/15 dark:bg-teal-950/30'
                                                    : 'border-border bg-card hover:border-mayura-teal/50 hover:bg-muted/30'
                                            }`}
                                        >
                                            <div
                                                className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${
                                                    form.data.visit_category ===
                                                    'PST'
                                                        ? 'bg-mayura-teal text-white'
                                                        : 'bg-teal-100 text-mayura-teal dark:bg-teal-950'
                                                }`}
                                            >
                                                <BarChart3 className="size-6" />
                                            </div>
                                            <div>
                                                <div className="text-base font-bold text-mayura-navy dark:text-white">
                                                    Pelayanan Statistik Terpadu
                                                    (PST)
                                                </div>
                                                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                                    Perpustakaan, konsultasi
                                                    statistik, rekomendasi
                                                    statistik, dan layanan PST
                                                    lainnya.
                                                </p>
                                            </div>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleCategoryChange(
                                                    'URUSAN_KANTOR',
                                                )
                                            }
                                            className={`flex min-h-[116px] items-start gap-4 rounded-2xl border-2 p-5 text-left transition ${
                                                form.data.visit_category ===
                                                'URUSAN_KANTOR'
                                                    ? 'border-mayura-orange bg-orange-50/70 shadow-sm ring-4 ring-mayura-orange/15 dark:bg-orange-950/30'
                                                    : 'border-border bg-card hover:border-mayura-orange/50 hover:bg-muted/30'
                                            }`}
                                        >
                                            <div
                                                className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${
                                                    form.data.visit_category ===
                                                    'URUSAN_KANTOR'
                                                        ? 'bg-mayura-orange text-white'
                                                        : 'bg-orange-100 text-mayura-orange dark:bg-orange-950'
                                                }`}
                                            >
                                                <Briefcase className="size-6" />
                                            </div>
                                            <div>
                                                <div className="text-base font-bold text-mayura-navy dark:text-white">
                                                    Urusan Kantor / Tamu Umum
                                                </div>
                                                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                                    Koordinasi dinas,
                                                    pengantaran surat resmi,
                                                    atau menemui pegawai.
                                                </p>
                                            </div>
                                        </button>
                                    </div>
                                    <InputError
                                        message={form.errors.visit_category}
                                    />

                                    <div className="space-y-3">
                                        <Label className="text-sm font-medium">
                                            Jenis Kunjungan *
                                        </Label>
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    form.setData((prev) => ({
                                                        ...prev,
                                                        visit_party_type:
                                                            'PERORANGAN',
                                                        male_count: '0',
                                                        female_count: '0',
                                                    }))
                                                }
                                                className={`flex min-h-[72px] items-center gap-3 rounded-xl border-2 p-4 text-left transition ${
                                                    form.data
                                                        .visit_party_type ===
                                                    'PERORANGAN'
                                                        ? 'border-mayura-navy bg-slate-50 shadow-xs ring-2 ring-mayura-navy/15 dark:bg-slate-900/50'
                                                        : 'border-border bg-card hover:border-mayura-navy/40'
                                                }`}
                                                data-test="party-type-perorangan"
                                            >
                                                <div
                                                    className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${
                                                        form.data
                                                            .visit_party_type ===
                                                        'PERORANGAN'
                                                            ? 'bg-mayura-navy text-white'
                                                            : 'bg-muted text-muted-foreground'
                                                    }`}
                                                >
                                                    <User className="size-5" />
                                                </div>
                                                <div>
                                                    <div className="text-sm font-bold">
                                                        Perorangan
                                                    </div>
                                                    <div className="text-xs text-muted-foreground">
                                                        Datang sendiri (1 orang)
                                                    </div>
                                                </div>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    form.setData(
                                                        'visit_party_type',
                                                        'KELOMPOK',
                                                    )
                                                }
                                                className={`flex min-h-[72px] items-center gap-3 rounded-xl border-2 p-4 text-left transition ${
                                                    form.data
                                                        .visit_party_type ===
                                                    'KELOMPOK'
                                                        ? 'border-mayura-navy bg-slate-50 shadow-xs ring-2 ring-mayura-navy/15 dark:bg-slate-900/50'
                                                        : 'border-border bg-card hover:border-mayura-navy/40'
                                                }`}
                                                data-test="party-type-kelompok"
                                            >
                                                <div
                                                    className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${
                                                        form.data
                                                            .visit_party_type ===
                                                        'KELOMPOK'
                                                            ? 'bg-mayura-navy text-white'
                                                            : 'bg-muted text-muted-foreground'
                                                    }`}
                                                >
                                                    <Users className="size-5" />
                                                </div>
                                                <div>
                                                    <div className="text-sm font-bold">
                                                        Kelompok / Rombongan
                                                    </div>
                                                    <div className="text-xs text-muted-foreground">
                                                        Lebih dari 1 pengunjung
                                                    </div>
                                                </div>
                                            </button>
                                        </div>
                                        <InputError
                                            message={
                                                form.errors.visit_party_type
                                            }
                                        />

                                        {form.data.visit_party_type ===
                                            'KELOMPOK' && (
                                            <div className="grid gap-4 rounded-xl border bg-muted/30 p-4 sm:grid-cols-2">
                                                <div className="grid gap-2">
                                                    <Label
                                                        htmlFor="guest-male-count"
                                                        className="text-sm font-medium"
                                                    >
                                                        Jumlah Pengunjung
                                                        Laki-laki *
                                                    </Label>
                                                    <Input
                                                        id="guest-male-count"
                                                        type="number"
                                                        min={0}
                                                        max={500}
                                                        required
                                                        value={
                                                            form.data.male_count
                                                        }
                                                        onChange={(e) =>
                                                            form.setData(
                                                                'male_count',
                                                                e.target.value,
                                                            )
                                                        }
                                                        className="min-h-[48px] bg-card text-base"
                                                    />
                                                    <InputError
                                                        message={
                                                            form.errors
                                                                .male_count
                                                        }
                                                    />
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label
                                                        htmlFor="guest-female-count"
                                                        className="text-sm font-medium"
                                                    >
                                                        Jumlah Pengunjung
                                                        Perempuan *
                                                    </Label>
                                                    <Input
                                                        id="guest-female-count"
                                                        type="number"
                                                        min={0}
                                                        max={500}
                                                        required
                                                        value={
                                                            form.data
                                                                .female_count
                                                        }
                                                        onChange={(e) =>
                                                            form.setData(
                                                                'female_count',
                                                                e.target.value,
                                                            )
                                                        }
                                                        className="min-h-[48px] bg-card text-base"
                                                    />
                                                    <InputError
                                                        message={
                                                            form.errors
                                                                .female_count
                                                        }
                                                    />
                                                </div>

                                                <div className="text-xs text-muted-foreground sm:col-span-2">
                                                    Total pengunjung kelompok:{' '}
                                                    <span className="font-semibold text-foreground">
                                                        {Number(
                                                            form.data
                                                                .male_count ||
                                                                0,
                                                        ) +
                                                            Number(
                                                                form.data
                                                                    .female_count ||
                                                                    0,
                                                            )}{' '}
                                                        orang
                                                    </span>
                                                    {Number(
                                                        form.data.male_count ||
                                                            0,
                                                    ) +
                                                        Number(
                                                            form.data
                                                                .female_count ||
                                                                0,
                                                        ) <
                                                        1 && (
                                                        <span className="ml-2 text-destructive">
                                                            (Minimal 1 orang)
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {form.data.visit_category === 'PST' ? (
                                        <div className="space-y-3">
                                            <Label className="text-sm font-medium">
                                                Pilih Jenis Layanan PST *
                                            </Label>
                                            <div className="grid gap-3 sm:grid-cols-3">
                                                {pstServices.map(
                                                    (service, idx) => {
                                                        const isSelected =
                                                            form.data
                                                                .service_type_id ===
                                                            String(service.id);
                                                        const fieldCount =
                                                            service
                                                                .custom_fields
                                                                ?.length ?? 0;

                                                        return (
                                                            <button
                                                                key={service.id}
                                                                type="button"
                                                                onClick={() =>
                                                                    handleServiceChange(
                                                                        String(
                                                                            service.id,
                                                                        ),
                                                                    )
                                                                }
                                                                className={`flex min-h-[96px] flex-col justify-between rounded-xl border-2 p-4 text-left transition ${
                                                                    isSelected
                                                                        ? 'border-mayura-teal bg-teal-50/75 shadow-xs ring-2 ring-mayura-teal/20 dark:bg-teal-950/35'
                                                                        : 'border-border bg-card hover:border-mayura-teal/50 hover:bg-muted/25'
                                                                }`}
                                                                data-test={`pst-service-card-${service.id}`}
                                                            >
                                                                <div className="flex w-full items-start justify-between gap-2">
                                                                    <span className="font-mono text-xs font-bold text-mayura-teal">
                                                                        {String(
                                                                            idx +
                                                                                1,
                                                                        ).padStart(
                                                                            2,
                                                                            '0',
                                                                        )}
                                                                    </span>
                                                                    <Badge
                                                                        variant="outline"
                                                                        className="font-mono text-[10px]"
                                                                    >
                                                                        SLA{' '}
                                                                        {
                                                                            service.sla_days
                                                                        }{' '}
                                                                        HK
                                                                    </Badge>
                                                                </div>
                                                                <div className="mt-2 text-sm font-bold text-mayura-navy dark:text-white">
                                                                    {
                                                                        service.name
                                                                    }
                                                                </div>
                                                                {fieldCount >
                                                                    0 && (
                                                                    <div className="mt-1 text-[11px] text-muted-foreground">
                                                                        {
                                                                            fieldCount
                                                                        }{' '}
                                                                        isian
                                                                        khusus
                                                                    </div>
                                                                )}
                                                            </button>
                                                        );
                                                    },
                                                )}
                                            </div>
                                            <InputError
                                                message={
                                                    form.errors.service_type_id
                                                }
                                            />
                                        </div>
                                    ) : (
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="guest-service"
                                                className="text-sm font-medium"
                                            >
                                                Jenis Keperluan Urusan Kantor *
                                            </Label>
                                            <Select
                                                value={
                                                    form.data.service_type_id
                                                }
                                                onValueChange={
                                                    handleServiceChange
                                                }
                                            >
                                                <SelectTrigger
                                                    id="guest-service"
                                                    className="min-h-[52px] text-base"
                                                >
                                                    <SelectValue placeholder="Pilih jenis keperluan" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {officeServices.map(
                                                        (service) => (
                                                            <SelectItem
                                                                key={service.id}
                                                                value={String(
                                                                    service.id,
                                                                )}
                                                            >
                                                                {service.name}{' '}
                                                                (SLA{' '}
                                                                {
                                                                    service.sla_days
                                                                }{' '}
                                                                hari kerja)
                                                            </SelectItem>
                                                        ),
                                                    )}
                                                </SelectContent>
                                            </Select>
                                            <InputError
                                                message={
                                                    form.errors.service_type_id
                                                }
                                            />
                                        </div>
                                    )}

                                    {selectedService?.requires_document && (
                                        <p className="text-xs font-medium text-mayura-gold">
                                            Catatan: Layanan{' '}
                                            {selectedService.name} umumnya
                                            membutuhkan surat pengantar /
                                            dokumen pendukung.
                                        </p>
                                    )}

                                    {/* Dynamic Custom Fields for Selected Service */}
                                    <CustomFieldsRenderer
                                        serviceName={selectedService?.name}
                                        fields={selectedService?.custom_fields}
                                        values={form.data.custom_answers}
                                        onChange={handleCustomAnswerChange}
                                        errors={form.errors}
                                        idPrefix="guest-cf"
                                        kiosk
                                    />

                                    {form.data.visit_category ===
                                        'URUSAN_KANTOR' && (
                                        <div className="grid gap-5 rounded-xl border border-mayura-orange/30 bg-orange-50/40 p-4 sm:grid-cols-2 dark:bg-orange-950/15">
                                            <div className="grid gap-2">
                                                <Label htmlFor="guest-unit">
                                                    Unit Tujuan
                                                </Label>
                                                <Select
                                                    value={
                                                        form.data
                                                            .target_unit_id ||
                                                        'none'
                                                    }
                                                    onValueChange={(value) => {
                                                        form.setData(
                                                            (prev) => ({
                                                                ...prev,
                                                                target_unit_id:
                                                                    value ===
                                                                    'none'
                                                                        ? ''
                                                                        : value,
                                                                target_employee_id:
                                                                    '',
                                                            }),
                                                        );
                                                    }}
                                                >
                                                    <SelectTrigger
                                                        id="guest-unit"
                                                        className="min-h-[52px] bg-card text-base"
                                                    >
                                                        <SelectValue placeholder="Pilih unit kerja" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="none">
                                                            Pilih Unit Tujuan
                                                        </SelectItem>
                                                        {units.map((unit) => (
                                                            <SelectItem
                                                                key={unit.id}
                                                                value={String(
                                                                    unit.id,
                                                                )}
                                                            >
                                                                {unit.code} ·{' '}
                                                                {unit.name}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                                <InputError
                                                    message={
                                                        form.errors
                                                            .target_unit_id
                                                    }
                                                />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor="guest-emp">
                                                    Pegawai yang Ingin Ditemui
                                                </Label>
                                                <Select
                                                    value={
                                                        form.data
                                                            .target_employee_id ||
                                                        'none'
                                                    }
                                                    onValueChange={(value) =>
                                                        form.setData(
                                                            'target_employee_id',
                                                            value === 'none'
                                                                ? ''
                                                                : value,
                                                        )
                                                    }
                                                >
                                                    <SelectTrigger
                                                        id="guest-emp"
                                                        className="min-h-[52px] bg-card text-base"
                                                    >
                                                        <SelectValue placeholder="Opsional" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="none">
                                                            Siapa saja di unit
                                                            tujuan
                                                        </SelectItem>
                                                        {filteredEmployees.map(
                                                            (emp) => (
                                                                <SelectItem
                                                                    key={emp.id}
                                                                    value={String(
                                                                        emp.id,
                                                                    )}
                                                                >
                                                                    {
                                                                        emp.full_name
                                                                    }
                                                                </SelectItem>
                                                            ),
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                                <InputError
                                                    message={
                                                        form.errors
                                                            .target_employee_id
                                                    }
                                                />
                                            </div>
                                        </div>
                                    )}

                                    <div className="grid gap-2">
                                        <Label
                                            htmlFor="guest-purpose"
                                            className="text-sm font-medium"
                                        >
                                            Detail Kebutuhan / Keterangan *
                                        </Label>
                                        <textarea
                                            id="guest-purpose"
                                            value={form.data.purpose_detail}
                                            onChange={(e) =>
                                                form.setData(
                                                    'purpose_detail',
                                                    e.target.value,
                                                )
                                            }
                                            rows={3}
                                            required
                                            placeholder={
                                                form.data.visit_category ===
                                                'PST'
                                                    ? 'Jelaskan data, publikasi, atau konsultasi statistik yang dibutuhkan...'
                                                    : 'Jelaskan maksud pertemuan atau dokumen yang disampaikan...'
                                            }
                                            className="flex min-h-[96px] w-full rounded-xl border border-input bg-transparent px-4 py-3 text-base shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                                        />
                                        <InputError
                                            message={form.errors.purpose_detail}
                                        />
                                    </div>

                                    {form.data.visit_category === 'PST' && (
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="guest-attachment"
                                                className="flex items-center gap-1.5 text-sm font-medium"
                                            >
                                                <FileUp className="size-4 text-mayura-teal" />
                                                <span>
                                                    Unggah Surat Pengantar
                                                    (Opsional, PDF/JPG/PNG maks.
                                                    5MB)
                                                </span>
                                            </Label>
                                            <Input
                                                id="guest-attachment"
                                                type="file"
                                                accept=".pdf,.jpg,.jpeg,.png"
                                                className="min-h-[52px] pt-3 text-sm"
                                                onChange={(e) =>
                                                    form.setData(
                                                        'attachment',
                                                        e.target.files?.[0] ??
                                                            null,
                                                    )
                                                }
                                            />
                                            <InputError
                                                message={form.errors.attachment}
                                            />
                                        </div>
                                    )}

                                    <div className="flex flex-col-reverse justify-between gap-3 pt-2 sm:flex-row sm:items-center">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => setStep(1)}
                                            className="min-h-[52px] px-6 text-base"
                                        >
                                            <ArrowLeft className="mr-2 size-5" />
                                            Kembali
                                        </Button>

                                        <Button
                                            type="submit"
                                            disabled={form.processing}
                                            className="min-h-[52px] bg-mayura-teal px-8 text-base font-semibold text-white hover:bg-teal-600"
                                            data-test="guestbook-submit"
                                        >
                                            {form.processing
                                                ? 'Menyimpan...'
                                                : 'Catat Kunjungan Sekarang'}
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        )}
                    </form>
                </div>
            )}
        </PublicSatkerLayout>
    );
}
