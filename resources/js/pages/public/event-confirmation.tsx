import { Head, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    Building2,
    CalendarDays,
    CheckCircle2,
    Clock,
    Download,
    Info,
    Lock,
    Mail,
    MapPin,
    Phone,
    Plus,
    Trash2,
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

type ParticipantDraft = {
    invitee_name: string;
    invitee_gender: '' | 'L' | 'P';
    invitee_position: string;
    invitee_phone_wa: string;
    invitee_email: string;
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
    confirmedTickets?: ConfirmedTicket[];
};

export default function PublicEventConfirmation({
    satker,
    event,
    confirmedTicket,
    confirmedTickets = [],
}: Props) {
    const [useCustomInstitution, setUseCustomInstitution] = useState(
        !event.lock_institutions && event.institution_quotas.length === 0,
    );

    const form = useForm<{
        event_institution_quota_id: string;
        invitee_institution: string;
        invitee_phone_wa: string;
        invitee_email: string;
        participants: ParticipantDraft[];
    }>({
        event_institution_quota_id: '',
        invitee_institution: '',
        invitee_phone_wa: '',
        invitee_email: '',
        participants: [
            {
                invitee_name: '',
                invitee_gender: '',
                invitee_position: '',
                invitee_phone_wa: '',
                invitee_email: '',
            },
        ],
    });

    const displayTickets: ConfirmedTicket[] =
        confirmedTickets.length > 0
            ? confirmedTickets
            : confirmedTicket
              ? [confirmedTicket]
              : [];

    const selectedQuota =
        !useCustomInstitution && form.data.event_institution_quota_id
            ? event.institution_quotas.find(
                  (q) =>
                      String(q.id) === form.data.event_institution_quota_id,
              ) ?? null
            : null;

    const maxAllowedInBatch = (() => {
        const limits: number[] = [];
        if (selectedQuota) {
            limits.push(Math.max(1, selectedQuota.remaining));
        }
        if (event.remaining_slots !== null) {
            limits.push(Math.max(1, event.remaining_slots));
        }
        return limits.length > 0 ? Math.min(...limits) : 10;
    })();

    const handleSelectInstitution = (value: string) => {
        const nextQuota =
            event.institution_quotas.find((q) => String(q.id) === value) ??
            null;
        const nextMax = nextQuota
            ? event.remaining_slots !== null
                ? Math.max(1, Math.min(nextQuota.remaining, event.remaining_slots))
                : Math.max(1, nextQuota.remaining)
            : maxAllowedInBatch;

        form.setData((prev) => ({
            ...prev,
            event_institution_quota_id: value,
            participants: prev.participants.slice(0, nextMax),
        }));
    };

    const addParticipantRow = () => {
        if (form.data.participants.length >= maxAllowedInBatch) return;
        form.setData('participants', [
            ...form.data.participants,
            {
                invitee_name: '',
                invitee_gender: '',
                invitee_position: '',
                invitee_phone_wa: '',
                invitee_email: '',
            },
        ]);
    };

    const removeParticipantRow = (index: number) => {
        if (form.data.participants.length <= 1) return;
        form.setData(
            'participants',
            form.data.participants.filter((_, i) => i !== index),
        );
    };

    const updateParticipantField = (
        index: number,
        field: keyof ParticipantDraft,
        value: string,
    ) => {
        form.setData(
            'participants',
            form.data.participants.map((item, i) =>
                i === index ? { ...item, [field]: value } : item,
            ),
        );
    };

    const fieldError = (key: string): string | undefined =>
        (form.errors as Record<string, string | undefined>)[key];

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        form.transform((data) => ({
            event_institution_quota_id:
                !useCustomInstitution && data.event_institution_quota_id
                    ? Number(data.event_institution_quota_id)
                    : null,
            invitee_institution: useCustomInstitution
                ? data.invitee_institution.trim()
                : '',
            invitee_phone_wa: data.invitee_phone_wa.trim(),
            invitee_email: data.invitee_email.trim(),
            participants: data.participants.map((p) => ({
                invitee_name: p.invitee_name.trim(),
                invitee_gender: p.invitee_gender,
                invitee_position: p.invitee_position.trim(),
                invitee_phone_wa: p.invitee_phone_wa.trim(),
                invitee_email: p.invitee_email.trim(),
            })),
        }));

        form.post(confirmStore.url(event.event_code), {
            preserveScroll: true,
            onSuccess: () => {
                form.setData('participants', [
                    {
                        invitee_name: '',
                        invitee_gender: '',
                        invitee_position: '',
                        invitee_phone_wa: '',
                        invitee_email: '',
                    },
                ]);
            },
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

                {/* Tiket QR Setelah Konfirmasi Berhasil (1 atau beberapa peserta) */}
                {displayTickets.length > 0 && (
                    <Card
                        className="border-emerald-400/70 bg-emerald-50/40 dark:bg-emerald-950/20"
                        data-test="confirmed-ticket-card"
                    >
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
                                <CheckCircle2 className="size-5" />
                                <span>
                                    Konfirmasi Kehadiran{' '}
                                    {displayTickets.length > 1
                                        ? `(${displayTickets.length} Peserta) `
                                        : ''}
                                    Berhasil!
                                </span>
                            </CardTitle>
                            <CardDescription>
                                Simpan QR Code masing-masing peserta berikut
                                atau cek WhatsApp
                                {displayTickets.some((t) => t.email_sent)
                                    ? ' & Email'
                                    : ''}{' '}
                                Anda. Tunjukkan QR Code masing-masing saat
                                check-in di lokasi kegiatan.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {displayTickets.map((ticket, idx) => (
                                <div
                                    key={ticket.invite_code}
                                    className="flex flex-col items-center gap-4 rounded-xl border bg-background/80 p-4 sm:flex-row sm:items-start"
                                    data-test={`confirmed-ticket-item-${idx}`}
                                >
                                    <div className="shrink-0 rounded-xl border bg-white p-3 shadow-xs">
                                        <img
                                            src={ticket.qr_png_url}
                                            alt={`QR ${ticket.invite_code}`}
                                            className="size-40"
                                        />
                                    </div>
                                    <div className="flex-1 space-y-2 text-sm">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <span className="text-xs text-muted-foreground">
                                                    Kode Undangan{' '}
                                                    {displayTickets.length > 1
                                                        ? `Peserta #${idx + 1}`
                                                        : ''}
                                                </span>
                                                <div className="font-mono text-xl font-bold text-mayura-teal">
                                                    {ticket.invite_code}
                                                </div>
                                            </div>
                                        </div>
                                        <div>
                                            <strong>
                                                {ticket.invitee_name}
                                            </strong>{' '}
                                            (
                                            {ticket.invitee_gender === 'P'
                                                ? 'Perempuan'
                                                : 'Laki-laki'}
                                            )
                                        </div>
                                        {(ticket.invitee_position ||
                                            ticket.invitee_institution) && (
                                            <div className="text-xs text-muted-foreground">
                                                {[
                                                    ticket.invitee_position,
                                                    ticket.invitee_institution,
                                                ]
                                                    .filter(Boolean)
                                                    .join(' · ')}
                                            </div>
                                        )}
                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                            <span className="inline-flex items-center gap-1 font-mono">
                                                <Phone className="size-3 text-mayura-teal" />
                                                {ticket.invitee_phone_wa}
                                            </span>
                                            {ticket.invitee_email && (
                                                <span className="inline-flex items-center gap-1">
                                                    <Mail className="size-3 text-mayura-teal" />
                                                    {ticket.invitee_email}
                                                </span>
                                            )}
                                        </div>
                                        <div className="pt-2">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                asChild
                                            >
                                                <a
                                                    href={ticket.qr_png_url}
                                                    download={`qr-${ticket.invite_code}.png`}
                                                >
                                                    <Download className="mr-1.5 size-4" />
                                                    Unduh QR Code (PNG)
                                                </a>
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            ))}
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
                                                onValueChange={
                                                    handleSelectInstitution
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

                                <Alert className="border-mayura-teal/30 bg-teal-50/60 dark:border-teal-800 dark:bg-teal-950/30">
                                    <Info className="size-4 text-mayura-teal" />
                                    <AlertTitle className="text-xs font-semibold">
                                        Ketentuan Kontak &amp; Kuota Instansi
                                    </AlertTitle>
                                    <AlertDescription className="text-xs leading-relaxed">
                                        <strong>
                                            Nomor WhatsApp &amp; Email PIC
                                        </strong>{' '}
                                        berlaku sebagai kontak default untuk
                                        seluruh kuota instansi ini. Jika peserta
                                        ingin memakai nomor WhatsApp atau email
                                        sendiri yang berbeda, cukup isi pada
                                        kolom masing-masing peserta (1 nomor
                                        WhatsApp tetap dibatasi untuk 1
                                        instansi). Setiap peserta tetap menerima{' '}
                                        <strong>
                                            Kode &amp; QR Code undangan
                                            masing-masing
                                        </strong>
                                        .
                                    </AlertDescription>
                                </Alert>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-2">
                                        <Label
                                            htmlFor="conf-wa"
                                            className="flex items-center gap-1.5"
                                        >
                                            <Phone className="size-3.5 text-muted-foreground" />
                                            <span>
                                                Nomor WhatsApp Instansi / PIC *
                                            </span>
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
                                            Bisa dipakai untuk seluruh kuota
                                            instansi ini (maksimal 1 instansi).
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
                                            <span>
                                                Email Instansi / PIC (Opsional)
                                            </span>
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
                                            Jika diisi, QR Code tiap peserta
                                            juga dikirim ke email ini.
                                        </p>
                                        <InputError
                                            message={form.errors.invitee_email}
                                        />
                                    </div>
                                </div>

                                {/* Daftar Peserta Sesuai Kuota */}
                                <div className="space-y-3 border-t pt-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <h3 className="text-sm font-semibold text-foreground">
                                                Daftar Peserta ({form.data.participants.length}
                                                {selectedQuota
                                                    ? ` / Sisa Kuota ${selectedQuota.remaining}`
                                                    : ''}
                                                )
                                            </h3>
                                            <p className="text-xs text-muted-foreground">
                                                Masukkan nama peserta yang akan
                                                hadir. Anda dapat mengisi lebih
                                                dari 1 peserta sekaligus sesuai
                                                sisa kuota instansi.
                                            </p>
                                        </div>

                                        {maxAllowedInBatch > 1 && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={addParticipantRow}
                                                disabled={
                                                    form.data.participants
                                                        .length >=
                                                    maxAllowedInBatch
                                                }
                                                data-test="add-participant-row-btn"
                                            >
                                                <Plus className="mr-1 size-3.5" />
                                                Tambah Peserta
                                            </Button>
                                        )}
                                    </div>

                                    <InputError
                                        message={fieldError('participants')}
                                    />

                                    <div className="space-y-3">
                                        {form.data.participants.map(
                                            (participant, idx) => (
                                                <div
                                                    key={idx}
                                                    className="space-y-3 rounded-xl border bg-muted/20 p-4"
                                                    data-test={`participant-row-${idx}`}
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <Badge
                                                            variant="secondary"
                                                            className="text-xs"
                                                        >
                                                            Peserta #{idx + 1}
                                                        </Badge>
                                                        {form.data.participants
                                                            .length > 1 && (
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="sm"
                                                                className="h-7 px-2 text-xs text-rose-600 hover:text-rose-700"
                                                                onClick={() =>
                                                                    removeParticipantRow(
                                                                        idx,
                                                                    )
                                                                }
                                                            >
                                                                <Trash2 className="mr-1 size-3.5" />
                                                                Hapus
                                                            </Button>
                                                        )}
                                                    </div>

                                                    <div className="grid gap-4 sm:grid-cols-2">
                                                        <div className="grid gap-2">
                                                            <Label
                                                                htmlFor={`conf-name-${idx}`}
                                                            >
                                                                Nama Lengkap *
                                                            </Label>
                                                            <Input
                                                                id={`conf-name-${idx}`}
                                                                value={
                                                                    participant.invitee_name
                                                                }
                                                                onChange={(e) =>
                                                                    updateParticipantField(
                                                                        idx,
                                                                        'invitee_name',
                                                                        e.target
                                                                            .value,
                                                                    )
                                                                }
                                                                placeholder="Nama lengkap peserta"
                                                                required
                                                                data-test={
                                                                    idx === 0
                                                                        ? 'confirm-name-input'
                                                                        : `confirm-name-input-${idx}`
                                                                }
                                                            />
                                                            <InputError
                                                                message={fieldError(
                                                                    `participants.${idx}.invitee_name`,
                                                                )}
                                                            />
                                                        </div>

                                                        <div className="grid gap-2">
                                                            <Label
                                                                htmlFor={`conf-gender-${idx}`}
                                                            >
                                                                Jenis Kelamin *
                                                            </Label>
                                                            <Select
                                                                value={
                                                                    participant.invitee_gender ||
                                                                    undefined
                                                                }
                                                                onValueChange={(
                                                                    val,
                                                                ) =>
                                                                    updateParticipantField(
                                                                        idx,
                                                                        'invitee_gender',
                                                                        val,
                                                                    )
                                                                }
                                                            >
                                                                <SelectTrigger
                                                                    id={`conf-gender-${idx}`}
                                                                    data-test={
                                                                        idx ===
                                                                        0
                                                                            ? 'confirm-gender-select'
                                                                            : `confirm-gender-select-${idx}`
                                                                    }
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
                                                                message={fieldError(
                                                                    `participants.${idx}.invitee_gender`,
                                                                )}
                                                            />
                                                        </div>
                                                    </div>

                                                    <div className="grid gap-2">
                                                        <Label
                                                            htmlFor={`conf-position-${idx}`}
                                                        >
                                                            Jabatan (Opsional)
                                                        </Label>
                                                        <Input
                                                            id={`conf-position-${idx}`}
                                                            value={
                                                                participant.invitee_position
                                                            }
                                                            onChange={(e) =>
                                                                updateParticipantField(
                                                                    idx,
                                                                    'invitee_position',
                                                                    e.target
                                                                        .value,
                                                                )
                                                            }
                                                            placeholder="Contoh: Kepala Bidang / Statistisi Ahli Muda"
                                                        />
                                                        <InputError
                                                            message={fieldError(
                                                                `participants.${idx}.invitee_position`,
                                                            )}
                                                        />
                                                    </div>

                                                    <div className="grid gap-4 sm:grid-cols-2">
                                                        <div className="grid gap-2">
                                                            <Label
                                                                htmlFor={`conf-wa-${idx}`}
                                                                className="flex items-center gap-1.5 text-xs"
                                                            >
                                                                <Phone className="size-3 text-muted-foreground" />
                                                                <span>
                                                                    WhatsApp
                                                                    Peserta
                                                                    (Opsional)
                                                                </span>
                                                            </Label>
                                                            <Input
                                                                id={`conf-wa-${idx}`}
                                                                value={
                                                                    participant.invitee_phone_wa
                                                                }
                                                                onChange={(e) =>
                                                                    updateParticipantField(
                                                                        idx,
                                                                        'invitee_phone_wa',
                                                                        e.target
                                                                            .value,
                                                                    )
                                                                }
                                                                placeholder="Kosongkan untuk pakai WA PIC"
                                                                data-test={`confirm-participant-wa-${idx}`}
                                                            />
                                                            <InputError
                                                                message={fieldError(
                                                                    `participants.${idx}.invitee_phone_wa`,
                                                                )}
                                                            />
                                                        </div>

                                                        <div className="grid gap-2">
                                                            <Label
                                                                htmlFor={`conf-email-${idx}`}
                                                                className="flex items-center gap-1.5 text-xs"
                                                            >
                                                                <Mail className="size-3 text-muted-foreground" />
                                                                <span>
                                                                    Email
                                                                    Peserta
                                                                    (Opsional)
                                                                </span>
                                                            </Label>
                                                            <Input
                                                                id={`conf-email-${idx}`}
                                                                type="email"
                                                                value={
                                                                    participant.invitee_email
                                                                }
                                                                onChange={(e) =>
                                                                    updateParticipantField(
                                                                        idx,
                                                                        'invitee_email',
                                                                        e.target
                                                                            .value,
                                                                    )
                                                                }
                                                                placeholder="Kosongkan untuk pakai Email PIC"
                                                                data-test={`confirm-participant-email-${idx}`}
                                                            />
                                                            <InputError
                                                                message={fieldError(
                                                                    `participants.${idx}.invitee_email`,
                                                                )}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            ),
                                        )}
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
                                        : form.data.participants.length > 1
                                          ? `Konfirmasi ${form.data.participants.length} Peserta & Dapatkan ${form.data.participants.length} QR Code`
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
