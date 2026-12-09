import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    BarChart3,
    Briefcase,
    Check,
    CheckCircle2,
    Copy,
    FileUp,
    Loader2,
    Phone,
    Printer,
    RotateCcw,
    Search,
    Sparkles,
    User,
    UserCheck,
    Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CustomFieldsRenderer } from '@/components/CustomFieldsRenderer';
import { GuestbookPhotoCapture } from '@/components/GuestbookPhotoCapture';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useVisitorLookup } from '@/hooks/use-visitor-lookup';
import PublicSatkerLayout from '@/layouts/PublicSatkerLayout';
import { store as storeGuestbook } from '@/routes/public/guestbook';
import { index as publicTrackingIndex } from '@/routes/public/tracking';
import { lookup as lookupVisitor } from '@/routes/public/visitors';
import type {
    GuestbookReceipt,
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
        const name = form.data.full_name.trim();
        const birthYearTrimmed = form.data.birth_year.trim();

        if (phone.length < 8) {
            setStepOneError('Nomor WhatsApp minimal 8 karakter.');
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

                    {/* Header khusus cetak */}
                    <div className="hidden border-b border-dashed border-slate-300 px-6 py-4 text-center print:block">
                        <div className="text-xs font-bold tracking-wider uppercase">
                            Badan Pusat Statistik · {satker.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-600">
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
            ) : (
                <div className="space-y-6">
                    <div className="flex flex-col justify-between gap-4 rounded-2xl border bg-card p-5 shadow-xs sm:flex-row sm:items-center sm:p-6">
                        <div className="space-y-1">
                            <Badge className="bg-mayura-teal/15 text-mayura-teal hover:bg-mayura-teal/20">
                                Portal Registrasi Lobi · {satker.code}
                            </Badge>
                            <h1 className="text-2xl font-bold tracking-tight text-mayura-navy sm:text-3xl dark:text-white">
                                Buku Tamu Pengunjung
                            </h1>
                            <p className="text-sm text-muted-foreground">
                                Silakan lengkapi identitas dan keperluan
                                kunjungan Anda di {satker.name}.
                            </p>
                        </div>

                        <div className="flex items-center gap-2 text-sm font-medium">
                            <div
                                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 ${
                                    step === 1
                                        ? 'border-mayura-navy bg-mayura-navy text-white'
                                        : 'border-mayura-teal/40 bg-teal-50 text-mayura-teal dark:bg-teal-950/30'
                                }`}
                            >
                                <span className="font-mono text-xs font-bold">
                                    01
                                </span>
                                <span>Identitas</span>
                            </div>
                            <span className="text-muted-foreground">→</span>
                            <div
                                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 ${
                                    step === 2
                                        ? 'border-mayura-navy bg-mayura-navy text-white'
                                        : 'bg-muted/40 text-muted-foreground'
                                }`}
                            >
                                <span className="font-mono text-xs font-bold">
                                    02
                                </span>
                                <span>Keperluan</span>
                            </div>
                        </div>
                    </div>

                    <form onSubmit={handleSubmit}>
                        {step === 1 && (
                            <Card className="shadow-sm">
                                <CardHeader className="space-y-1 p-5 sm:p-6">
                                    <CardTitle className="flex items-center gap-2.5 text-xl">
                                        <div className="flex size-10 items-center justify-center rounded-xl bg-mayura-navy/10 text-mayura-navy dark:bg-mayura-teal/20 dark:text-teal-300">
                                            <Phone className="size-5" />
                                        </div>
                                        <span>Langkah 1 — Data Pengunjung</span>
                                    </CardTitle>
                                    <CardDescription className="text-sm">
                                        Masukkan nomor WhatsApp aktif Anda. Jika
                                        pernah berkunjung sebelumnya, profil
                                        akan terisi otomatis.
                                    </CardDescription>
                                </CardHeader>

                                <CardContent className="space-y-6 p-5 pt-0 sm:p-6 sm:pt-0">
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

                                    <div className="space-y-3 rounded-xl border bg-muted/25 p-4 sm:p-5">
                                        <Label
                                            htmlFor="guest-wa"
                                            className="text-sm font-semibold"
                                        >
                                            Nomor WhatsApp *
                                        </Label>
                                        <div className="flex flex-col gap-3 sm:flex-row">
                                            <Input
                                                id="guest-wa"
                                                value={form.data.phone_wa}
                                                onChange={(e) =>
                                                    form.setData(
                                                        'phone_wa',
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="081234567890"
                                                autoFocus
                                                required
                                                className="min-h-[52px] flex-1 bg-card font-mono text-lg tracking-wide"
                                                data-test="guestbook-phone-input"
                                            />
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() =>
                                                    void triggerLookup(
                                                        form.data.phone_wa,
                                                        true,
                                                    )
                                                }
                                                disabled={
                                                    lookupStatus === 'loading'
                                                }
                                                className="min-h-[52px] bg-card px-5 text-sm font-semibold"
                                            >
                                                {lookupStatus === 'loading' ? (
                                                    <Loader2 className="size-5 animate-spin text-mayura-teal" />
                                                ) : (
                                                    <Search className="size-5 text-mayura-navy dark:text-teal-300" />
                                                )}
                                                <span className="ml-2">
                                                    Cek Nomor WA
                                                </span>
                                            </Button>
                                        </div>
                                        <InputError
                                            message={form.errors.phone_wa}
                                        />

                                        {lookupStatus === 'found' && (
                                            <div className="flex items-start gap-2.5 rounded-xl border border-mayura-teal/40 bg-teal-50 p-3.5 text-sm font-medium text-teal-900 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-100">
                                                <Sparkles className="mt-0.5 size-5 shrink-0 text-mayura-teal" />
                                                <span>
                                                    Data pengunjung ditemukan
                                                    dan diisi otomatis! Silakan
                                                    periksa kembali sebelum
                                                    melanjutkan.
                                                </span>
                                            </div>
                                        )}
                                        {lookupStatus === 'not_found' && (
                                            <div className="flex items-start gap-2.5 rounded-xl border bg-card p-3.5 text-sm text-muted-foreground">
                                                <UserCheck className="mt-0.5 size-5 shrink-0 text-mayura-navy dark:text-teal-300" />
                                                <span>
                                                    Nomor belum terdaftar —
                                                    silakan lengkapi profil
                                                    pengunjung baru di bawah.
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="grid gap-5 sm:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="guest-name"
                                                className="text-sm font-medium"
                                            >
                                                Nama Lengkap *
                                            </Label>
                                            <Input
                                                id="guest-name"
                                                value={form.data.full_name}
                                                onChange={(e) =>
                                                    form.setData(
                                                        'full_name',
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="Nama lengkap sesuai identitas"
                                                className="min-h-[52px] text-base"
                                                required
                                            />
                                            <InputError
                                                message={form.errors.full_name}
                                            />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="guest-birth-year"
                                                className="text-sm font-medium"
                                            >
                                                Tahun Lahir
                                            </Label>
                                            <Input
                                                id="guest-birth-year"
                                                type="number"
                                                min={1920}
                                                max={currentYear}
                                                value={form.data.birth_year}
                                                onChange={(e) =>
                                                    form.setData(
                                                        'birth_year',
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="Contoh: 1995"
                                                className="min-h-[52px] font-mono text-base"
                                            />
                                            <InputError
                                                message={form.errors.birth_year}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid gap-5 sm:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="guest-gender"
                                                className="text-sm font-medium"
                                            >
                                                Jenis Kelamin *
                                            </Label>
                                            <Select
                                                value={
                                                    form.data.gender ||
                                                    undefined
                                                }
                                                onValueChange={(value) =>
                                                    form.setData(
                                                        'gender',
                                                        value,
                                                    )
                                                }
                                            >
                                                <SelectTrigger
                                                    id="guest-gender"
                                                    className="min-h-[52px] text-base"
                                                >
                                                    <SelectValue placeholder="Pilih jenis kelamin" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {genders.map((item) => (
                                                        <SelectItem
                                                            key={item.value}
                                                            value={item.value}
                                                        >
                                                            {item.label}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <InputError
                                                message={form.errors.gender}
                                            />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="guest-education"
                                                className="text-sm font-medium"
                                            >
                                                Pendidikan Terakhir *
                                            </Label>
                                            <Select
                                                value={
                                                    form.data.education ||
                                                    undefined
                                                }
                                                onValueChange={(value) =>
                                                    form.setData(
                                                        'education',
                                                        value,
                                                    )
                                                }
                                            >
                                                <SelectTrigger
                                                    id="guest-education"
                                                    className="min-h-[52px] text-base"
                                                >
                                                    <SelectValue placeholder="Pilih pendidikan terakhir" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {educations.map((item) => (
                                                        <SelectItem
                                                            key={item.value}
                                                            value={item.value}
                                                        >
                                                            {item.label}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <InputError
                                                message={form.errors.education}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid gap-5 sm:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="guest-occupation"
                                                className="text-sm font-medium"
                                            >
                                                Pekerjaan *
                                            </Label>
                                            <Select
                                                value={
                                                    form.data.occupation ||
                                                    undefined
                                                }
                                                onValueChange={(value) =>
                                                    form.setData(
                                                        'occupation',
                                                        value,
                                                    )
                                                }
                                            >
                                                <SelectTrigger
                                                    id="guest-occupation"
                                                    className="min-h-[52px] text-base"
                                                >
                                                    <SelectValue placeholder="Pilih pekerjaan" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {occupations.map((item) => (
                                                        <SelectItem
                                                            key={item.value}
                                                            value={item.value}
                                                        >
                                                            {item.label}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <InputError
                                                message={form.errors.occupation}
                                            />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="guest-inst-name"
                                                className="text-sm font-medium"
                                            >
                                                Nama Instansi / Kampus /
                                                Organisasi
                                            </Label>
                                            <Input
                                                id="guest-inst-name"
                                                value={
                                                    form.data.institution_name
                                                }
                                                onChange={(e) =>
                                                    form.setData(
                                                        'institution_name',
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="Contoh: Bappeda Kota Mataram"
                                                className="min-h-[52px] text-base"
                                            />
                                            <InputError
                                                message={
                                                    form.errors.institution_name
                                                }
                                            />
                                        </div>
                                    </div>

                                    <div className="grid gap-2">
                                        <Label
                                            htmlFor="guest-email"
                                            className="text-sm font-medium"
                                        >
                                            Email (Opsional)
                                        </Label>
                                        <Input
                                            id="guest-email"
                                            type="email"
                                            value={form.data.email}
                                            onChange={(e) =>
                                                form.setData(
                                                    'email',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="nama@instansi.go.id"
                                            className="min-h-[52px] text-base"
                                        />
                                        <InputError
                                            message={form.errors.email}
                                        />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label
                                            htmlFor="guest-address"
                                            className="text-sm font-medium"
                                        >
                                            Alamat Lengkap (Opsional)
                                        </Label>
                                        <textarea
                                            id="guest-address"
                                            rows={2}
                                            value={form.data.address}
                                            onChange={(e) =>
                                                form.setData(
                                                    'address',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Contoh: Jl. Pejanggik No. 12, Kec. Mataram, Kota Mataram"
                                            className="flex min-h-[76px] w-full rounded-xl border border-input bg-transparent px-4 py-3 text-base shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                                        />
                                        <InputError
                                            message={form.errors.address}
                                        />
                                    </div>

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

                                    <div className="flex justify-end pt-2">
                                        <Button
                                            type="button"
                                            onClick={handleNextStep}
                                            className="min-h-[52px] w-full bg-mayura-navy px-8 text-base font-semibold text-white hover:bg-mayura-navy/90 sm:w-auto"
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
                                                                        }
                                                                        h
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
                                                                hari)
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
