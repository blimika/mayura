import { Head, Link, useForm } from '@inertiajs/react';
import {
    CalendarClock,
    Check,
    CheckCircle2,
    Copy,
    FileUp,
    Search,
    Send,
    Ticket,
    User,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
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
import { VisitorBiodataFields } from '@/components/VisitorBiodataFields';
import { useVisitorLookup } from '@/hooks/use-visitor-lookup';
import PublicSatkerLayout from '@/layouts/PublicSatkerLayout';
import { formatRequestDate } from '@/lib/service-request-badges';
import { store as storePublicRequest } from '@/routes/public/requests';
import { index as publicTrackingIndex } from '@/routes/public/tracking';
import { lookup as lookupVisitor } from '@/routes/public/visitors';
import type {
    OfficeStatus,
    PublicRequestReceipt,
    PublicSatkerInfo,
    PublicServiceOption,
    SelectOption,
    VisitorProfilePayload,
} from '@/types';

type Props = {
    satker: PublicSatkerInfo;
    pstServices: PublicServiceOption[];
    genders: SelectOption[];
    occupations?: SelectOption[];
    educations?: SelectOption[];
    officeStatus?: OfficeStatus;
    requestReceipt?: PublicRequestReceipt | null;
};

type RequestFormData = {
    phone_wa: string;
    full_name: string;
    email: string;
    gender: string;
    birth_year: string;
    institution_name: string;
    occupation: string;
    education: string;
    address: string;
    service_type_id: string;
    subject: string;
    description: string;
    attachment: File | null;
};

export default function PublicRequest({
    satker,
    pstServices,
    genders,
    occupations = [],
    educations = [],
    officeStatus,
    requestReceipt,
}: Props) {
    const [receipt, setReceipt] = useState<PublicRequestReceipt | null>(
        requestReceipt ?? null,
    );
    const [copiedField, setCopiedField] = useState<'ticket' | 'pin' | null>(
        null,
    );

    useEffect(() => {
        if (requestReceipt) {
            setReceipt(requestReceipt);
        }
    }, [requestReceipt]);

    const form = useForm<RequestFormData>({
        phone_wa: '',
        full_name: '',
        email: '',
        gender: '',
        birth_year: '',
        institution_name: '',
        occupation: '',
        education: '',
        address: '',
        service_type_id: pstServices[0] ? String(pstServices[0].id) : '',
        subject: '',
        description: '',
        attachment: null,
    });

    const handleVisitorFound = useCallback(
        (visitor: VisitorProfilePayload) => {
            form.setData((prev) => ({
                ...prev,
                phone_wa: visitor.phone_wa || prev.phone_wa,
                full_name: visitor.full_name || prev.full_name,
                email: visitor.email ?? '',
                gender: visitor.gender ?? '',
                birth_year:
                    visitor.birth_year !== null &&
                    visitor.birth_year !== undefined
                        ? String(visitor.birth_year)
                        : '',
                institution_name: visitor.institution_name ?? '',
                occupation: visitor.occupation ?? '',
                education: visitor.education ?? '',
                address: visitor.address ?? '',
            }));
        },
        [form],
    );

    const buildLookupUrl = useCallback(
        (phone: string) =>
            lookupVisitor.url(satker.slug, { query: { phone_wa: phone } }),
        [satker.slug],
    );

    const { lookupStatus, triggerLookup, scheduleLookup, resetLookup } =
        useVisitorLookup(buildLookupUrl, handleVisitorFound);

    useEffect(() => {
        return scheduleLookup(form.data.phone_wa);
    }, [form.data.phone_wa, scheduleLookup]);

    const selectedService = pstServices.find(
        (service) => String(service.id) === form.data.service_type_id,
    );

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        form.transform((data) => ({
            ...data,
            gender: data.gender || null,
            birth_year: data.birth_year ? Number(data.birth_year) : null,
            occupation: data.occupation || null,
            education: data.education || null,
            address: data.address || null,
            service_type_id: data.service_type_id
                ? Number(data.service_type_id)
                : null,
        }));

        form.post(storePublicRequest.url(satker.slug), {
            forceFormData: true,
            preserveScroll: true,
        });
    };

    const copyValue = async (value: string, field: 'ticket' | 'pin') => {
        try {
            await navigator.clipboard.writeText(value);
            setCopiedField(field);
            toast.success(
                field === 'ticket'
                    ? 'Nomor tiket disalin ke clipboard.'
                    : 'PIN lacak disalin ke clipboard.',
            );
            window.setTimeout(() => setCopiedField(null), 1800);
        } catch {
            toast.error('Gagal menyalin teks.');
        }
    };

    const startNewRequest = () => {
        setReceipt(null);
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
            subtitle="Portal Permintaan Layanan Online (PST)"
        >
            <Head title={`Permintaan Layanan — ${satker.name}`} />

            {receipt ? (
                <Card className="mx-auto max-w-xl" data-test="request-receipt">
                    <CardHeader className="text-center">
                        <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                            <CheckCircle2 className="size-7" />
                        </div>
                        <CardTitle className="text-xl">
                            Permintaan Layanan Berhasil Diajukan
                        </CardTitle>
                        <CardDescription>
                            Simpan Nomor Tiket dan PIN Lacak Anda untuk memantau
                            progres layanan secara berkala.
                        </CardDescription>
                    </CardHeader>

                    <CardContent className="space-y-5">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="rounded-lg border bg-muted/40 p-4 text-center">
                                <div className="text-xs text-muted-foreground uppercase">
                                    Nomor Tiket
                                </div>
                                <div
                                    className="mt-1 font-mono text-lg font-bold tracking-wide"
                                    data-test="receipt-ticket-number"
                                >
                                    {receipt.ticket_number}
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="mt-2.5"
                                    onClick={() =>
                                        copyValue(
                                            receipt.ticket_number,
                                            'ticket',
                                        )
                                    }
                                    data-test="copy-ticket-btn"
                                >
                                    {copiedField === 'ticket' ? (
                                        <Check className="mr-1.5 size-3.5 text-emerald-600" />
                                    ) : (
                                        <Copy className="mr-1.5 size-3.5" />
                                    )}
                                    Salin Nomor Tiket
                                </Button>
                            </div>

                            <div className="rounded-lg border bg-muted/40 p-4 text-center">
                                <div className="text-xs text-muted-foreground uppercase">
                                    PIN Lacak (4 Digit Akhir WA)
                                </div>
                                <div
                                    className="mt-1 font-mono text-2xl font-bold tracking-widest"
                                    data-test="receipt-tracking-pin"
                                >
                                    {receipt.tracking_pin}
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="mt-2.5"
                                    onClick={() =>
                                        copyValue(receipt.tracking_pin, 'pin')
                                    }
                                    data-test="copy-pin-btn"
                                >
                                    {copiedField === 'pin' ? (
                                        <Check className="mr-1.5 size-3.5 text-emerald-600" />
                                    ) : (
                                        <Copy className="mr-1.5 size-3.5" />
                                    )}
                                    Salin PIN Lacak
                                </Button>
                            </div>
                        </div>

                        <dl className="grid grid-cols-1 gap-2 rounded-lg border p-4 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Pemohon
                                </dt>
                                <dd className="font-medium">
                                    {receipt.visitor_name ?? '-'}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Jenis Layanan
                                </dt>
                                <dd className="font-medium">
                                    {receipt.service_type_name ?? '-'}
                                </dd>
                            </div>
                            <div className="sm:col-span-2">
                                <dt className="text-xs text-muted-foreground">
                                    Subjek Permintaan
                                </dt>
                                <dd className="font-medium">
                                    {receipt.subject}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Estimasi Selesai (SLA)
                                </dt>
                                <dd className="font-medium">
                                    {formatRequestDate(receipt.due_date)}
                                    {receipt.sla_days
                                        ? ` (${receipt.sla_days} hari kerja)`
                                        : ''}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Status Awal
                                </dt>
                                <dd>
                                    <Badge variant="outline">DIAJUKAN</Badge>
                                </dd>
                            </div>
                        </dl>

                        <Alert>
                            <Ticket className="size-4" />
                            <AlertTitle>
                                {receipt.email
                                    ? 'Notifikasi WhatsApp & Email'
                                    : 'Notifikasi WhatsApp'}
                            </AlertTitle>
                            <AlertDescription>
                                Informasi nomor tiket, PIN lacak, dan tautan
                                pelacakan juga telah dikirim ke WhatsApp{' '}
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

                        <div className="flex flex-col gap-2 sm:flex-row">
                            <Button className="flex-1" asChild>
                                <Link
                                    href={publicTrackingIndex.url(satker.slug, {
                                        query: {
                                            ticket_number:
                                                receipt.ticket_number,
                                        },
                                    })}
                                    data-test="go-to-tracking-btn"
                                >
                                    <Search className="mr-1.5 size-4" />
                                    Lacak Status Permintaan
                                </Link>
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={startNewRequest}
                            >
                                Ajukan Permintaan Lain
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            ) : (
                <div className="space-y-6">
                    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-mayura-navy via-[#12365f] to-teal-800 p-6 text-white shadow-md sm:p-8">
                        <div className="pointer-events-none absolute -top-20 -right-16 size-64 rounded-full bg-teal-400/20 blur-3xl" />
                        <div className="relative space-y-2">
                            <Badge className="border-teal-300/30 bg-teal-400/20 text-teal-100 hover:bg-teal-400/25">
                                Pelayanan Statistik Terpadu Online · BPS{' '}
                                {satker.code}
                            </Badge>
                            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                                Pengajuan Permintaan Layanan Online
                            </h1>
                            <p className="max-w-2xl text-sm leading-relaxed text-slate-200">
                                Ajukan permintaan data, publikasi, konsultasi,
                                atau rekomendasi statistik di{' '}
                                <strong className="text-white">
                                    {satker.name}
                                </strong>{' '}
                                tanpa harus datang ke kantor. Target
                                penyelesaian (SLA) dihitung berdasarkan hari
                                kerja (Senin–Jumat, di luar hari libur nasional
                                &amp; hari besar).
                            </p>
                        </div>
                    </div>

                    {officeStatus && !officeStatus.is_open && (
                        <Alert
                            className="border-amber-300 bg-amber-50/80 text-amber-950 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-100"
                            data-test="request-holiday-notice"
                        >
                            <CalendarClock className="size-4 text-amber-600 dark:text-amber-400" />
                            <AlertTitle>
                                Pengajuan Online Tetap Buka ({officeStatus.reason})
                            </AlertTitle>
                            <AlertDescription className="text-xs leading-relaxed">
                                {officeStatus.is_before_open
                                    ? `Saat ini (${officeStatus.today_label}) belum memasuki jam layanan (${officeStatus.service_hours_label ?? '08:00 – 16:00 WITA'}).`
                                    : `Hari ini (${officeStatus.today_label}) layanan tatap muka sedang tutup.`}{' '}
                                Permohonan online Anda tetap diterima sistem dan
                                akan mulai diproses pada{' '}
                                <strong>
                                    {officeStatus.reopen_label ??
                                        officeStatus.next_working_day_label}
                                </strong>{' '}
                                dengan perhitungan SLA hanya pada hari kerja.
                            </AlertDescription>
                        </Alert>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-6">
                        {/* Identitas Pemohon (identik dengan Buku Tamu, tanpa foto) */}
                        <Card className="overflow-hidden border-mayura-navy/10 shadow-sm">
                            <CardHeader className="space-y-1 border-b bg-muted/20 p-5 sm:p-6">
                                <CardTitle className="flex items-center gap-2.5 text-xl text-mayura-navy dark:text-white">
                                    <div className="flex size-10 items-center justify-center rounded-xl bg-mayura-teal/15 text-mayura-teal">
                                        <User className="size-5" />
                                    </div>
                                    <span>1. Biodata Pemohon</span>
                                </CardTitle>
                                <CardDescription className="text-sm">
                                    Masukkan Nomor WhatsApp aktif untuk
                                    auto-fill biodata dan pengiriman notifikasi
                                    tiket melalui WhatsApp maupun Email.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="p-5 sm:p-6">
                                <VisitorBiodataFields
                                    idPrefix="req"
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
                                    phoneTestId="req-phone-wa"
                                    nameTestId="req-full-name"
                                    emailHint="Jika diisi, nomor tiket, PIN lacak, dan setiap pembaruan status layanan juga akan dikirim ke email Anda."
                                />
                            </CardContent>
                        </Card>

                        {/* Detail Permintaan */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-lg">
                                    <Ticket className="size-5 text-primary" />
                                    <span>
                                        2. Detail Permintaan Layanan PST
                                    </span>
                                </CardTitle>
                                <CardDescription>
                                    Pilih jenis layanan PST dan jelaskan rincian
                                    kebutuhan data/konsultasi Anda.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid gap-2">
                                    <Label htmlFor="req-service-type">
                                        Jenis Layanan PST *
                                    </Label>
                                    <Select
                                        value={form.data.service_type_id}
                                        onValueChange={(value) =>
                                            form.setData(
                                                'service_type_id',
                                                value,
                                            )
                                        }
                                    >
                                        <SelectTrigger
                                            id="req-service-type"
                                            data-test="req-service-type"
                                        >
                                            <SelectValue placeholder="Pilih layanan PST" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {pstServices.map((srv) => (
                                                <SelectItem
                                                    key={srv.id}
                                                    value={String(srv.id)}
                                                >
                                                    {srv.name} (SLA{' '}
                                                    {srv.sla_days} hari kerja)
                                                    {srv.requires_document
                                                        ? ' · Wajib Dokumen'
                                                        : ''}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError
                                        message={form.errors.service_type_id}
                                    />
                                    {selectedService && (
                                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                            <Badge variant="outline">
                                                Estimasi SLA:{' '}
                                                {selectedService.sla_days} hari
                                                kerja
                                            </Badge>
                                            {selectedService.requires_document ? (
                                                <Badge
                                                    variant="outline"
                                                    className="border-amber-400 text-amber-800 dark:text-amber-300"
                                                >
                                                    Wajib unggah dokumen
                                                    pendukung / surat pengantar
                                                </Badge>
                                            ) : (
                                                <span>
                                                    Dokumen pendukung bersifat
                                                    opsional.
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="req-subject">
                                        Subjek / Judul Permintaan *
                                    </Label>
                                    <Input
                                        id="req-subject"
                                        value={form.data.subject}
                                        onChange={(e) =>
                                            form.setData(
                                                'subject',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Contoh: Permintaan Data Mikro Susenas 2025 Kota Mataram"
                                        required
                                        data-test="req-subject"
                                    />
                                    <InputError message={form.errors.subject} />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="req-description">
                                        Uraian Kebutuhan Data / Konsultasi *
                                    </Label>
                                    <textarea
                                        id="req-description"
                                        value={form.data.description}
                                        onChange={(e) =>
                                            form.setData(
                                                'description',
                                                e.target.value,
                                            )
                                        }
                                        rows={4}
                                        required
                                        placeholder="Sebutkan variabel, cakupan wilayah, periode tahun, serta tujuan penggunaan data..."
                                        className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                                        data-test="req-description"
                                    />
                                    <InputError
                                        message={form.errors.description}
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <Label
                                        htmlFor="req-attachment"
                                        className="flex items-center gap-1.5"
                                    >
                                        <FileUp className="size-4 text-muted-foreground" />
                                        <span>
                                            Unggah Dokumen Pendukung
                                            {selectedService?.requires_document
                                                ? ' * (Wajib — PDF/DOC/DOCX/JPG/PNG maks. 5MB)'
                                                : ' (Opsional — PDF/DOC/DOCX/JPG/PNG maks. 5MB)'}
                                        </span>
                                    </Label>
                                    <Input
                                        id="req-attachment"
                                        type="file"
                                        accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                                        required={Boolean(
                                            selectedService?.requires_document,
                                        )}
                                        onChange={(e) =>
                                            form.setData(
                                                'attachment',
                                                e.target.files?.[0] ?? null,
                                            )
                                        }
                                        data-test="req-attachment"
                                    />
                                    <InputError
                                        message={form.errors.attachment}
                                    />
                                </div>

                                <div className="flex justify-end pt-2">
                                    <Button
                                        type="submit"
                                        size="lg"
                                        disabled={form.processing}
                                        className="min-h-[52px] w-full bg-mayura-navy px-8 text-base font-semibold text-white hover:bg-mayura-navy/90 sm:w-auto"
                                        data-test="submit-request-btn"
                                    >
                                        <Send className="mr-2 size-4" />
                                        {form.processing
                                            ? 'Mengirim Permintaan...'
                                            : 'Ajukan Permintaan Layanan'}
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    </form>
                </div>
            )}
        </PublicSatkerLayout>
    );
}
