import { Head, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    Building2,
    CheckCircle2,
    ClipboardList,
    Clock,
    FileText,
    Globe,
    KeyRound,
    Link2,
    Mail,
    MapPin,
    MessageSquareText,
    Paperclip,
    Phone,
    Save,
    Send,
    Settings,
    Upload,
} from 'lucide-react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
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
import { dashboard } from '@/routes';
import { edit, testWa, update } from '@/routes/master-settings';

type MasterSettingsData = {
    satker_id: number;
    code: string;
    slug: string;
    app_name: string;
    name: string;
    address: string;
    email: string;
    phone: string;
    wa_gateway_url: string;
    wa_gateway_api_key: string;
    skd_survey_url: string;
    bps_website_url: string;
    service_start_time: string;
    service_end_time: string;
};

type GatewayStatus = {
    driver: string;
    configured: boolean;
    usingSatkerUrl: boolean;
};

type WaTestMessageType = 'text' | 'file';

type WaTestResult = {
    success: boolean;
    http_status: number | null;
    message: string;
    phone: string;
    type?: WaTestMessageType;
    tested_at: string;
};

type Props = {
    settings: MasterSettingsData;
    gatewayStatus: GatewayStatus;
    defaultTestPhone: string;
    waTestResult?: WaTestResult | null;
};

export default function MasterSettingsIndex({
    settings,
    gatewayStatus,
    defaultTestPhone,
    waTestResult,
}: Props) {
    const form = useForm({
        app_name: settings.app_name,
        name: settings.name,
        address: settings.address,
        email: settings.email,
        phone: settings.phone,
        wa_gateway_url: settings.wa_gateway_url,
        wa_gateway_api_key: settings.wa_gateway_api_key,
        skd_survey_url: settings.skd_survey_url,
        bps_website_url: settings.bps_website_url,
        service_start_time: settings.service_start_time || '08:00',
        service_end_time: settings.service_end_time || '16:00',
    });

    const testForm = useForm<{
        test_phone: string;
        test_type: WaTestMessageType;
        test_file: File | null;
        test_file_url: string;
        test_message: string;
        wa_gateway_url: string;
        wa_gateway_api_key: string;
    }>({
        test_phone: defaultTestPhone,
        test_type: 'text',
        test_file: null,
        test_file_url: '',
        test_message: '',
        wa_gateway_url: '',
        wa_gateway_api_key: '',
    });

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        form.patch(update.url(), {
            preserveScroll: true,
        });
    };

    const handleTestWa = (e: React.FormEvent) => {
        e.preventDefault();

        testForm.transform((data) => ({
            ...data,
            test_file: data.test_type === 'file' ? data.test_file : null,
            test_file_url:
                data.test_type === 'file'
                    ? data.test_file_url.trim() || null
                    : null,
            wa_gateway_url: form.data.wa_gateway_url.trim() || null,
            wa_gateway_api_key: form.data.wa_gateway_api_key.trim() || null,
        }));

        testForm.post(testWa.url(), {
            preserveScroll: true,
            forceFormData:
                testForm.data.test_type === 'file' &&
                testForm.data.test_file !== null,
        });
    };

    return (
        <>
            <Head title="Master Data — Settings" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-mayura-navy dark:text-white">
                            <Settings className="size-6 text-mayura-teal" />
                            <span>Pengaturan Aplikasi &amp; Satker</span>
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Kelola identitas aplikasi, informasi resmi satker (
                            <span className="font-mono">{settings.code}</span>
                            ), serta integrasi WhatsApp Gateway.
                        </p>
                    </div>
                    <Badge
                        variant="outline"
                        className={
                            gatewayStatus.configured
                                ? 'border-emerald-400/70 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300'
                                : 'border-amber-400/70 bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300'
                        }
                        data-test="wa-gateway-status-badge"
                    >
                        {gatewayStatus.configured
                            ? 'WA Gateway Aktif (Webhook)'
                            : 'WA Gateway: Mode Log (Belum Diisi)'}
                    </Badge>
                </div>

                <form
                    onSubmit={handleSave}
                    className="grid gap-6 lg:grid-cols-12"
                    data-test="master-settings-form"
                >
                    {/* Card 1: Identitas Aplikasi & Satker */}
                    <Card className="lg:col-span-7">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-base">
                                <Building2 className="size-5 text-mayura-teal" />
                                <span>Identitas Aplikasi &amp; Satker</span>
                            </CardTitle>
                            <CardDescription>
                                Perubahan nama aplikasi, nama satker, alamat,
                                dan email akan tampil pada portal publik maupun
                                dashboard internal.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="ms-app-name">
                                        Nama Aplikasi *
                                    </Label>
                                    <Input
                                        id="ms-app-name"
                                        value={form.data.app_name}
                                        onChange={(e) =>
                                            form.setData(
                                                'app_name',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="MAYURA"
                                        required
                                        data-test="input-app-name"
                                    />
                                    <InputError
                                        message={form.errors.app_name}
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="ms-satker-name">
                                        Nama Satker *
                                    </Label>
                                    <Input
                                        id="ms-satker-name"
                                        value={form.data.name}
                                        onChange={(e) =>
                                            form.setData('name', e.target.value)
                                        }
                                        placeholder="BPS Kota Mataram"
                                        required
                                        data-test="input-satker-name"
                                    />
                                    <InputError message={form.errors.name} />
                                </div>
                            </div>

                            <div className="grid gap-2">
                                <Label
                                    htmlFor="ms-satker-address"
                                    className="flex items-center gap-1.5"
                                >
                                    <MapPin className="size-3.5 text-muted-foreground" />
                                    <span>Alamat Satker *</span>
                                </Label>
                                <textarea
                                    id="ms-satker-address"
                                    rows={3}
                                    value={form.data.address}
                                    onChange={(e) =>
                                        form.setData('address', e.target.value)
                                    }
                                    placeholder="Jl. ... Kota Mataram"
                                    required
                                    className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                                    data-test="input-satker-address"
                                />
                                <InputError message={form.errors.address} />
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label
                                        htmlFor="ms-satker-email"
                                        className="flex items-center gap-1.5"
                                    >
                                        <Mail className="size-3.5 text-muted-foreground" />
                                        <span>Email Satker</span>
                                    </Label>
                                    <Input
                                        id="ms-satker-email"
                                        type="email"
                                        value={form.data.email}
                                        onChange={(e) =>
                                            form.setData(
                                                'email',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="bps5271@bps.go.id"
                                        data-test="input-satker-email"
                                    />
                                    <InputError message={form.errors.email} />
                                </div>

                                <div className="grid gap-2">
                                    <Label
                                        htmlFor="ms-satker-phone"
                                        className="flex items-center gap-1.5"
                                    >
                                        <Phone className="size-3.5 text-muted-foreground" />
                                        <span>Telepon / Kontak Satker</span>
                                    </Label>
                                    <Input
                                        id="ms-satker-phone"
                                        value={form.data.phone}
                                        onChange={(e) =>
                                            form.setData(
                                                'phone',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="(0370) 621234"
                                        data-test="input-satker-phone"
                                    />
                                    <InputError message={form.errors.phone} />
                                </div>
                            </div>

                            <div className="space-y-4 border-t pt-4">
                                <div>
                                    <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                                        <ClipboardList className="size-4 text-mayura-teal" />
                                        <span>
                                            Tautan SKD &amp; Website Resmi BPS
                                        </span>
                                    </h3>
                                    <p className="text-xs text-muted-foreground">
                                        Link Survei Kebutuhan Data (SKD) akan
                                        dikirim melalui WhatsApp dan Email ke
                                        responden terpilih, sedangkan URL
                                        website BPS disertakan pada pesan serta
                                        informasi portal.
                                    </p>
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-2">
                                        <Label
                                            htmlFor="ms-skd-survey-url"
                                            className="flex items-center gap-1.5"
                                        >
                                            <Link2 className="size-3.5 text-muted-foreground" />
                                            <span>Link Survei SKD</span>
                                        </Label>
                                        <Input
                                            id="ms-skd-survey-url"
                                            type="url"
                                            value={form.data.skd_survey_url}
                                            onChange={(e) =>
                                                form.setData(
                                                    'skd_survey_url',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="https://skd.bps.go.id/SKD2026/web/..."
                                            className="font-mono text-sm"
                                            data-test="input-skd-survey-url"
                                        />
                                        <InputError
                                            message={form.errors.skd_survey_url}
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            Tautan kuesioner SKD BPS untuk
                                            dikirim ke pengunjung/pemohon yang
                                            layanannya sudah selesai.
                                        </p>
                                    </div>

                                    <div className="grid gap-2">
                                        <Label
                                            htmlFor="ms-bps-website-url"
                                            className="flex items-center gap-1.5"
                                        >
                                            <Globe className="size-3.5 text-muted-foreground" />
                                            <span>Link Website Resmi BPS</span>
                                        </Label>
                                        <Input
                                            id="ms-bps-website-url"
                                            type="url"
                                            value={form.data.bps_website_url}
                                            onChange={(e) =>
                                                form.setData(
                                                    'bps_website_url',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="https://mataramkota.bps.go.id"
                                            className="font-mono text-sm"
                                            data-test="input-bps-website-url"
                                        />
                                        <InputError
                                            message={
                                                form.errors.bps_website_url
                                            }
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            Alamat website resmi satuan kerja
                                            BPS (ditampilkan di portal publik
                                            &amp; pesan SKD).
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-4 border-t pt-4">
                                <div>
                                    <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                                        <Clock className="size-4 text-mayura-teal" />
                                        <span>
                                            Jam Layanan Kunjungan Langsung
                                            (Senin–Jumat)
                                        </span>
                                    </h3>
                                    <p className="text-xs text-muted-foreground">
                                        Atur jam buka dan jam tutup layanan
                                        kunjungan langsung pada hari kerja
                                        (Senin–Jumat, di luar hari libur).
                                        Notifikasi otomatis layanan kunjungan,
                                        SKM, dan permintaan layanan online masuk
                                        hanya dikirim pada hari kerja dan jam
                                        layanan ini.
                                    </p>
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-2">
                                        <Label htmlFor="ms-service-start-time">
                                            Jam Buka Layanan (WITA) *
                                        </Label>
                                        <Input
                                            id="ms-service-start-time"
                                            type="time"
                                            value={form.data.service_start_time}
                                            onChange={(e) =>
                                                form.setData(
                                                    'service_start_time',
                                                    e.target.value,
                                                )
                                            }
                                            required
                                            data-test="input-service-start-time"
                                        />
                                        <InputError
                                            message={
                                                form.errors.service_start_time
                                            }
                                        />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="ms-service-end-time">
                                            Jam Tutup Layanan (WITA) *
                                        </Label>
                                        <Input
                                            id="ms-service-end-time"
                                            type="time"
                                            value={form.data.service_end_time}
                                            onChange={(e) =>
                                                form.setData(
                                                    'service_end_time',
                                                    e.target.value,
                                                )
                                            }
                                            required
                                            data-test="input-service-end-time"
                                        />
                                        <InputError
                                            message={
                                                form.errors.service_end_time
                                            }
                                        />
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Card 2: WhatsApp Gateway */}
                    <Card className="lg:col-span-5">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-base">
                                <MessageSquareText className="size-5 text-mayura-teal" />
                                <span>Konfigurasi WhatsApp Gateway</span>
                            </CardTitle>
                            <CardDescription>
                                Isi URL endpoint dan API Key WA Gateway agar
                                notifikasi otomatis (undangan, tiket, pengingat
                                SKM) dikirim langsung ke WhatsApp.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid gap-2">
                                <Label
                                    htmlFor="ms-wa-url"
                                    className="flex items-center gap-1.5"
                                >
                                    <Link2 className="size-3.5 text-muted-foreground" />
                                    <span>URL WA Gateway</span>
                                </Label>
                                <Input
                                    id="ms-wa-url"
                                    type="url"
                                    value={form.data.wa_gateway_url}
                                    onChange={(e) =>
                                        form.setData(
                                            'wa_gateway_url',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="https://simawa.statsntb.id/api/send"
                                    className="font-mono text-sm"
                                    data-test="input-wa-gateway-url"
                                />
                                <InputError
                                    message={form.errors.wa_gateway_url}
                                />
                                <p className="text-xs text-muted-foreground">
                                    Kosongkan jika ingin kembali ke mode log
                                    bawaan sistem.
                                </p>
                            </div>

                            <div className="grid gap-2">
                                <Label
                                    htmlFor="ms-wa-api-key"
                                    className="flex items-center gap-1.5"
                                >
                                    <KeyRound className="size-3.5 text-muted-foreground" />
                                    <span>API Key</span>
                                </Label>
                                <PasswordInput
                                    id="ms-wa-api-key"
                                    value={form.data.wa_gateway_api_key}
                                    onChange={(e) =>
                                        form.setData(
                                            'wa_gateway_api_key',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Masukkan API Key WA Gateway"
                                    autoComplete="off"
                                    data-test="input-wa-gateway-api-key"
                                />
                                <InputError
                                    message={form.errors.wa_gateway_api_key}
                                />
                                <p className="text-xs text-muted-foreground">
                                    Disimpan terenkripsi di database dan dikirim
                                    melalui header <code>X-API-KEY</code> dengan
                                    payload JSON (<code>number</code>,{' '}
                                    <code>type</code>, <code>message</code>, dan{' '}
                                    <code>url</code> untuk berkas).
                                </p>
                            </div>

                            <div className="flex items-center gap-3 pt-2">
                                <Button
                                    type="submit"
                                    disabled={form.processing}
                                    className="bg-mayura-navy text-white hover:bg-mayura-navy/90 dark:bg-mayura-teal dark:hover:bg-teal-600"
                                    data-test="save-master-settings-btn"
                                >
                                    <Save className="mr-1.5 size-4" />
                                    {form.processing
                                        ? 'Menyimpan...'
                                        : 'Simpan Pengaturan'}
                                </Button>
                                {form.recentlySuccessful && (
                                    <span className="text-xs font-medium text-emerald-600">
                                        Tersimpan.
                                    </span>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </form>

                {/* Card 3: Test Pengiriman WhatsApp Gateway */}
                <Card data-test="wa-gateway-test-card">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Send className="size-5 text-mayura-teal" />
                            <span>Uji Coba WhatsApp Gateway (Test WA)</span>
                        </CardTitle>
                        <CardDescription>
                            Kirim pesan percobaan (teks maupun berkas)
                            menggunakan URL WA Gateway dan API Key yang sedang
                            terisi di atas untuk memastikan koneksi berhasil
                            sebelum digunakan operasional.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {waTestResult && (
                            <Alert
                                variant={
                                    waTestResult.success
                                        ? 'default'
                                        : 'destructive'
                                }
                                className={
                                    waTestResult.success
                                        ? 'border-emerald-500/60 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-100'
                                        : undefined
                                }
                                data-test="wa-test-result"
                            >
                                {waTestResult.success ? (
                                    <CheckCircle2 className="size-4 text-emerald-600" />
                                ) : (
                                    <AlertTriangle className="size-4" />
                                )}
                                <AlertTitle>
                                    {waTestResult.success
                                        ? 'Koneksi WA Gateway Berhasil'
                                        : 'Uji Coba WA Gateway Gagal'}
                                </AlertTitle>
                                <AlertDescription className="text-xs">
                                    {waTestResult.message}
                                </AlertDescription>
                            </Alert>
                        )}

                        {(testForm.errors.wa_gateway_url ||
                            testForm.errors.wa_gateway_api_key) && (
                            <Alert variant="destructive">
                                <AlertTriangle className="size-4" />
                                <AlertTitle>
                                    Konfigurasi WA Gateway Belum Valid
                                </AlertTitle>
                                <AlertDescription className="text-xs">
                                    {testForm.errors.wa_gateway_url ||
                                        testForm.errors.wa_gateway_api_key}
                                </AlertDescription>
                            </Alert>
                        )}

                        <form onSubmit={handleTestWa} className="space-y-4">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-medium text-foreground">
                                    Tipe Pesan:
                                </span>
                                <div
                                    className="inline-flex rounded-md border border-input bg-muted/40 p-0.5"
                                    role="group"
                                    aria-label="Tipe pesan uji coba"
                                >
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={
                                            testForm.data.test_type === 'text'
                                                ? 'default'
                                                : 'ghost'
                                        }
                                        className={
                                            testForm.data.test_type === 'text'
                                                ? 'bg-mayura-navy text-white hover:bg-mayura-navy/90 dark:bg-mayura-teal dark:hover:bg-teal-600'
                                                : 'text-muted-foreground'
                                        }
                                        onClick={() =>
                                            testForm.setData(
                                                'test_type',
                                                'text',
                                            )
                                        }
                                        data-test="test-wa-type-text"
                                    >
                                        <FileText className="mr-1.5 size-3.5" />
                                        Pesan Teks
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={
                                            testForm.data.test_type === 'file'
                                                ? 'default'
                                                : 'ghost'
                                        }
                                        className={
                                            testForm.data.test_type === 'file'
                                                ? 'bg-mayura-navy text-white hover:bg-mayura-navy/90 dark:bg-mayura-teal dark:hover:bg-teal-600'
                                                : 'text-muted-foreground'
                                        }
                                        onClick={() =>
                                            testForm.setData(
                                                'test_type',
                                                'file',
                                            )
                                        }
                                        data-test="test-wa-type-file"
                                    >
                                        <Paperclip className="mr-1.5 size-3.5" />
                                        Pesan + Berkas
                                    </Button>
                                </div>
                                <InputError
                                    message={testForm.errors.test_type}
                                />
                            </div>

                            <div className="grid gap-4 md:grid-cols-12 md:items-start">
                                <div className="grid gap-2 md:col-span-4">
                                    <Label htmlFor="ms-test-phone">
                                        Nomor WhatsApp Tujuan *
                                    </Label>
                                    <Input
                                        id="ms-test-phone"
                                        value={testForm.data.test_phone}
                                        onChange={(e) =>
                                            testForm.setData(
                                                'test_phone',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="081234567890 atau +6591234567"
                                        className="font-mono"
                                        required
                                        data-test="input-test-wa-phone"
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        Mendukung nomor Indonesia (
                                        <code>08...</code> / <code>+62...</code>
                                        ) maupun internasional dengan kode
                                        negara (contoh: <code>+60...</code>,{' '}
                                        <code>+65...</code>, <code>+81...</code>
                                        ).
                                    </p>
                                    <InputError
                                        message={testForm.errors.test_phone}
                                    />
                                </div>

                                <div className="grid gap-2 md:col-span-6">
                                    <Label htmlFor="ms-test-message">
                                        {testForm.data.test_type === 'file'
                                            ? 'Keterangan / Caption Berkas (Opsional)'
                                            : 'Pesan Uji Coba (Opsional)'}
                                    </Label>
                                    <Input
                                        id="ms-test-message"
                                        value={testForm.data.test_message}
                                        onChange={(e) =>
                                            testForm.setData(
                                                'test_message',
                                                e.target.value,
                                            )
                                        }
                                        placeholder={
                                            testForm.data.test_type === 'file'
                                                ? 'Silakan unduh dokumen terlampir.'
                                                : `[${form.data.app_name || 'MAYURA'}] Pesan uji coba koneksi WhatsApp Gateway.`
                                        }
                                        data-test="input-test-wa-message"
                                    />
                                    <InputError
                                        message={testForm.errors.test_message}
                                    />
                                </div>

                                <div className="md:col-span-2 md:pt-6">
                                    <Button
                                        type="submit"
                                        variant="outline"
                                        disabled={testForm.processing}
                                        className="w-full border-mayura-teal text-mayura-teal hover:bg-teal-50 dark:hover:bg-teal-950/40"
                                        data-test="test-wa-btn"
                                    >
                                        <Send className="mr-1.5 size-4" />
                                        {testForm.processing
                                            ? 'Mengirim...'
                                            : 'Test WA'}
                                    </Button>
                                </div>
                            </div>

                            {testForm.data.test_type === 'file' && (
                                <div className="grid gap-4 md:grid-cols-2">
                                    <div className="grid gap-2">
                                        <Label
                                            htmlFor="ms-test-file"
                                            className="flex items-center gap-1.5"
                                        >
                                            <Upload className="size-3.5 text-muted-foreground" />
                                            <span>
                                                Unggah File Fisik (Multipart,
                                                Maks. 50 MB)
                                            </span>
                                        </Label>
                                        <Input
                                            id="ms-test-file"
                                            type="file"
                                            accept=".png,.jpg,.jpeg,.webp,.pdf,.docx,.xlsx,.zip"
                                            onChange={(e) =>
                                                testForm.setData(
                                                    'test_file',
                                                    e.target.files?.[0] ?? null,
                                                )
                                            }
                                            data-test="input-test-wa-file"
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            Dikirim langsung sebagai binary{' '}
                                            <code>file</code> via{' '}
                                            <code>multipart/form-data</code>{' '}
                                            (berjalan juga di localhost).
                                        </p>
                                        <InputError
                                            message={testForm.errors.test_file}
                                        />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label
                                            htmlFor="ms-test-file-url"
                                            className="flex items-center gap-1.5"
                                        >
                                            <Paperclip className="size-3.5 text-muted-foreground" />
                                            <span>
                                                Atau URL Berkas Publik
                                                (HTTP/HTTPS)
                                            </span>
                                        </Label>
                                        <Input
                                            id="ms-test-file-url"
                                            type="url"
                                            value={testForm.data.test_file_url}
                                            onChange={(e) =>
                                                testForm.setData(
                                                    'test_file_url',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="https://example.com/invoice-2026.pdf"
                                            className="font-mono text-sm"
                                            data-test="input-test-wa-file-url"
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            Dipakai jika tidak mengunggah file
                                            fisik di sebelah kiri (
                                            <code>type: &quot;file&quot;</code>{' '}
                                            + <code>url</code>).
                                        </p>
                                        <InputError
                                            message={
                                                testForm.errors.test_file_url
                                            }
                                        />
                                    </div>
                                </div>
                            )}
                        </form>
                    </CardContent>
                </Card>
            </div>
        </>
    );
}

MasterSettingsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Master Data', href: edit() },
        { title: 'Settings', href: edit() },
    ],
};
