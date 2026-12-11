import { Head, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    Building2,
    CalendarDays,
    CheckCircle2,
    Clock,
    Download,
    Lock,
    Mail,
    MapPin,
    Phone,
    Unlock,
    UserCheck,
    Users,
} from 'lucide-react';
import { useState } from 'react';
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
import { store as confirmStore } from '@/routes/public/event-confirmation';

type QuotaOption = {
    id: number;
    institution_name: string;
    quota: number;
    used: number;
    remaining: number;
};

type ConfirmedTicket = {
    invite_code: string;
    invitee_name: string;
    invitee_gender: 'L' | 'P' | null;
    invitee_institution: string | null;
    invitee_position: string | null;
    invitee_phone_wa: string;
    invitee_email: string | null;
    qr_png_url: string;
    email_sent: boolean;
};

type Props = {
    satker: {
        id: number;
        code: string;
        slug: string;
        name: string;
        app_name: string;
        address: string;
        phone: string;
    };
    event: {
        id: number;
        event_code: string;
        title: string;
        description: string | null;
        event_date: string;
        event_date_label: string;
        start_time: string;
        end_time: string | null;
        location: string;
        unit_name: string | null;
        status: string;
        invitation_mode: 'DIRECT' | 'CONFIRMATION';
        lock_institutions: boolean;
        max_participants: number | null;
        total_confirmed: number;
        remaining_slots: number | null;
        is_quota_full: boolean;
        is_open: boolean;
        institution_quotas: QuotaOption[];
    };
    confirmedTicket?: ConfirmedTicket | null;
};

export default function PublicEventConfirmation({
    satker,
    event,
    confirmedTicket,
}: Props) {
    const [useCustomInstitution, setUseCustomInstitution] = useState(
        !event.lock_institutions && event.institution_quotas.length === 0,
    );

    const form = useForm({
        invitee_name: '',
        invitee_gender: '' as '' | 'L' | 'P',
        event_institution_quota_id: '',
        invitee_institution: '',
        invitee_position: '',
        invitee_phone_wa: '',
        invitee_email: '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        form.transform((data) => ({
            ...data,
            event_institution_quota_id:
                !useCustomInstitution && data.event_institution_quota_id
                    ? Number(data.event_institution_quota_id)
                    : null,
            invitee_institution: useCustomInstitution
                ? data.invitee_institution.trim()
                : '',
        }));

        form.post(confirmStore.url(event.event_code), {
            preserveScroll: true,
        });
    };

    const allQuotaFull =
        event.lock_institutions &&
        event.institution_quotas.length > 0 &&
        event.institution_quotas.every((q) => q.remaining <= 0);

    return (
        <div className="min-h-screen bg-slate-50 py-8 px-4 dark:bg-slate-950">
            <Head title={`Konfirmasi Kehadiran — ${event.title}`} />

            <div className="mx-auto max-w-2xl space-y-6">
                {/* Header Branding */}
                <div className="overflow-hidden rounded-2xl border bg-card shadow-xs">
                    <div className="h-2 w-full bg-gradient-to-r from-mayura-navy via-mayura-teal to-mayura-gold" />
                    <div className="p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <Badge variant="outline" className="font-mono text-xs">
                                {satker.app_name} · {satker.name} ({satker.code})
                            </Badge>
                            <Badge variant="secondary" className="font-mono text-xs">
                                {event.event_code}
                            </Badge>
                        </div>

                        <h1 className="mt-3 text-2xl font-bold tracking-tight text-mayura-navy dark:text-white">
                            {event.title}
                        </h1>
                        {event.description && (
                            <p className="mt-1.5 text-sm text-muted-foreground">
                                {event.description}
                            </p>
                        )}

                        <div className="mt-4 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
                            <div className="flex items-center gap-2">
                                <CalendarDays className="size-4 text-mayura-teal" />
                                <span>{event.event_date_label}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <Clock className="size-4 text-mayura-teal" />
                                <span>
                                    {event.start_time}
                                    {event.end_time ? ` – ${event.end_time}` : ''}{' '}
                                    WITA
                                </span>
                            </div>
                            <div className="flex items-center gap-2 sm:col-span-2">
                                <MapPin className="size-4 text-mayura-teal" />
                                <span>{event.location}</span>
                            </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4">
                            {event.max_participants !== null && (
                                <Badge variant="outline" className="font-mono text-xs">
                                    <Users className="mr-1.5 size-3.5 text-mayura-teal" />
                                    Terkonfirmasi: {event.total_confirmed} /{' '}
                                    {event.max_participants} peserta
                                </Badge>
                            )}
                            <Badge variant="outline" className="text-xs">
                                {event.lock_institutions ? (
                                    <>
                                        <Lock className="mr-1 size-3 text-amber-600" />
                                        Instansi Terbatas (Sesuai Undangan)
                                    </>
                                ) : (
                                    <>
                                        <Unlock className="mr-1 size-3 text-emerald-600" />
                                        Instansi Terbuka
                                    </>
                                )}
                            </Badge>
                        </div>
                    </div>
                </div>

                {/* Tiket QR Setelah Konfirmasi Berhasil */}
                {confirmedTicket && (
                    <Card
                        className="border-emerald-400/70 bg-emerald-50/40 dark:bg-emerald-950/20"
                        data-test="confirmed-ticket-card"
                    >
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
                                <CheckCircle2 className="size-5" />
                                <span>Konfirmasi Kehadiran Berhasil!</span>
                            </CardTitle>
                            <CardDescription>
                                Simpan QR Code berikut atau cek WhatsApp
                                {confirmedTicket.email_sent ? ' & Email' : ''}{' '}
                                Anda. Tunjukkan saat check-in di lokasi kegiatan.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                            <div className="shrink-0 rounded-xl border bg-white p-3 shadow-xs">
                                <img
                                    src={confirmedTicket.qr_png_url}
                                    alt={`QR ${confirmedTicket.invite_code}`}
                                    className="size-44"
                                />
                            </div>
                            <div className="flex-1 space-y-2 text-sm">
                                <div>
                                    <span className="text-xs text-muted-foreground">
                                        Kode Undangan
                                    </span>
                                    <div className="font-mono text-xl font-bold text-mayura-teal">
                                        {confirmedTicket.invite_code}
                                    </div>
                                </div>
                                <div>
                                    <strong>{confirmedTicket.invitee_name}</strong>{' '}
                                    ({confirmedTicket.invitee_gender === 'P' ? 'Perempuan' : 'Laki-laki'})
                                </div>
                                {(confirmedTicket.invitee_position ||
                                    confirmedTicket.invitee_institution) && (
                                    <div className="text-xs text-muted-foreground">
                                        {[
                                            confirmedTicket.invitee_position,
                                            confirmedTicket.invitee_institution,
                                        ]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </div>
                                )}
                                <div className="pt-2">
                                    <Button size="sm" variant="outline" asChild>
                                        <a
                                            href={confirmedTicket.qr_png_url}
                                            download={`qr-${confirmedTicket.invite_code}.png`}
                                        >
                                            <Download className="mr-1.5 size-4" />
                                            Unduh QR Code (PNG)
                                        </a>
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                )}

                {/* Form Konfirmasi Kehadiran */}
                {!event.is_open || allQuotaFull ? (
                    <Alert variant="destructive">
                        <AlertTriangle className="size-4" />
                        <AlertTitle>Konfirmasi Kehadiran Ditutup</AlertTitle>
                        <AlertDescription className="text-xs">
                            {event.invitation_mode !== 'CONFIRMATION'
                                ? 'Kegiatan ini menggunakan undangan langsung tanpa form konfirmasi publik.'
                                : event.status !== 'ACTIVE'
                                  ? `Kegiatan berstatus ${event.status} sehingga tidak lagi menerima konfirmasi.`
                                  : 'Kuota peserta undangan untuk kegiatan ini sudah terpenuhi.'}
                        </AlertDescription>
                    </Alert>
                ) : (
                    <Card data-test="public-confirmation-form-card">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <UserCheck className="size-5 text-mayura-teal" />
                                <span>Formulir Konfirmasi Kehadiran</span>
                            </CardTitle>
                            <CardDescription>
                                Lengkapi data peserta yang akan hadir. QR Code
                                check-in akan langsung ditampilkan dan dikirim ke
                                WhatsApp (serta email bila diisi).
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                {/* Pilihan Instansi */}
                                <div className="grid gap-2">
                                    <Label className="flex items-center gap-1.5">
                                        <Building2 className="size-3.5 text-muted-foreground" />
                                        <span>Instansi Asal *</span>
                                    </Label>

                                    {!event.lock_institutions &&
                                        event.institution_quotas.length > 0 && (
                                            <div className="flex gap-2">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant={
                                                        !useCustomInstitution
                                                            ? 'default'
                                                            : 'outline'
                                                    }
                                                    className="h-7 text-xs"
                                                    onClick={() =>
                                                        setUseCustomInstitution(
                                                            false,
                                                        )
                                                    }
                                                >
                                                    Pilih dari Daftar Instansi
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant={
                                                        useCustomInstitution
                                                            ? 'default'
                                                            : 'outline'
                                                    }
                                                    className="h-7 text-xs"
                                                    onClick={() =>
                                                        setUseCustomInstitution(
                                                            true,
                                                        )
                                                    }
                                                >
                                                    Instansi Lainnya
                                                </Button>
                                            </div>
                                        )}

                                    {!useCustomInstitution &&
                                    event.institution_quotas.length > 0 ? (
                                        <>
                                            <Select
                                                value={
                                                    form.data
                                                        .event_institution_quota_id ||
                                                    undefined
                                                }
                                                onValueChange={(value) =>
                                                    form.setData(
                                                        'event_institution_quota_id',
                                                        value,
                                                    )
                                                }
                                            >
                                                <SelectTrigger data-test="confirm-institution-select">
                                                    <SelectValue placeholder="Pilih instansi sesuai undangan" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {event.institution_quotas.map(
                                                        (q) => (
                                                            <SelectItem
                                                                key={q.id}
                                                                value={String(
                                                                    q.id,
                                                                )}
                                                                disabled={
                                                                    q.remaining <=
                                                                    0
                                                                }
                                                            >
                                                                {
                                                                    q.institution_name
                                                                }{' '}
                                                                (Sisa kuota:{' '}
                                                                {q.remaining}/
                                                                {q.quota})
                                                            </SelectItem>
                                                        ),
                                                    )}
                                                </SelectContent>
                                            </Select>
                                            <InputError
                                                message={
                                                    form.errors
                                                        .event_institution_quota_id
                                                }
                                            />
                                        </>
                                    ) : (
                                        <>
                                            <Input
                                                value={
                                                    form.data
                                                        .invitee_institution
                                                }
                                                onChange={(e) =>
                                                    form.setData(
                                                        'invitee_institution',
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="Nama instansi / OPD / lembaga"
                                                required
                                                data-test="confirm-institution-input"
                                            />
                                            <InputError
                                                message={
                                                    form.errors
                                                        .invitee_institution
                                                }
                                            />
                                        </>
                                    )}
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-2">
                                        <Label htmlFor="conf-name">
                                            Nama Lengkap *
                                        </Label>
                                        <Input
                                            id="conf-name"
                                            value={form.data.invitee_name}
                                            onChange={(e) =>
                                                form.setData(
                                                    'invitee_name',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Nama lengkap peserta"
                                            required
                                            data-test="confirm-name-input"
                                        />
                                        <InputError
                                            message={form.errors.invitee_name}
                                        />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="conf-gender">
                                            Jenis Kelamin *
                                        </Label>
                                        <Select
                                            value={
                                                form.data.invitee_gender ||
                                                undefined
                                            }
                                            onValueChange={(val) =>
                                                form.setData(
                                                    'invitee_gender',
                                                    val as 'L' | 'P',
                                                )
                                            }
                                        >
                                            <SelectTrigger
                                                id="conf-gender"
                                                data-test="confirm-gender-select"
                                            >
                                                <SelectValue placeholder="Pilih jenis kelamin" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="L">
                                                    Laki-laki
                                                </SelectItem>
                                                <SelectItem value="P">
                                                    Perempuan
                                                </SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <InputError
                                            message={form.errors.invitee_gender}
                                        />
                                    </div>
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="conf-position">
                                        Jabatan (Opsional)
                                    </Label>
                                    <Input
                                        id="conf-position"
                                        value={form.data.invitee_position}
                                        onChange={(e) =>
                                            form.setData(
                                                'invitee_position',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Contoh: Kepala Bidang / Statistisi Ahli Muda"
                                    />
                                    <InputError
                                        message={form.errors.invitee_position}
                                    />
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-2">
                                        <Label
                                            htmlFor="conf-wa"
                                            className="flex items-center gap-1.5"
                                        >
                                            <Phone className="size-3.5 text-muted-foreground" />
                                            <span>Nomor WhatsApp *</span>
                                        </Label>
                                        <Input
                                            id="conf-wa"
                                            value={form.data.invitee_phone_wa}
                                            onChange={(e) =>
                                                form.setData(
                                                    'invitee_phone_wa',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="081234567890 atau +6591234567"
                                            required
                                            data-test="confirm-wa-input"
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            Untuk nomor luar Indonesia, awali
                                            dengan kode negara (contoh: +60,
                                            +65, +81, +1).
                                        </p>
                                        <InputError
                                            message={
                                                form.errors.invitee_phone_wa
                                            }
                                        />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label
                                            htmlFor="conf-email"
                                            className="flex items-center gap-1.5"
                                        >
                                            <Mail className="size-3.5 text-muted-foreground" />
                                            <span>Email (Opsional)</span>
                                        </Label>
                                        <Input
                                            id="conf-email"
                                            type="email"
                                            value={form.data.invitee_email}
                                            onChange={(e) =>
                                                form.setData(
                                                    'invitee_email',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="nama@instansi.go.id"
                                        />
                                        <p className="text-[11px] text-muted-foreground">
                                            Jika diisi, QR undangan juga dikirim
                                            ke email ini.
                                        </p>
                                        <InputError
                                            message={form.errors.invitee_email}
                                        />
                                    </div>
                                </div>

                                <Button
                                    type="submit"
                                    disabled={form.processing}
                                    className="w-full bg-mayura-navy text-white hover:bg-mayura-navy/90 dark:bg-mayura-teal dark:hover:bg-teal-600"
                                    data-test="submit-confirmation-btn"
                                >
                                    <CheckCircle2 className="mr-1.5 size-4" />
                                    {form.processing
                                        ? 'Memproses Konfirmasi...'
                                        : 'Konfirmasi Kehadiran & Dapatkan QR Code'}
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                )}
            </div>
        </div>
    );
}
