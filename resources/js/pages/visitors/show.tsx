import { Head, Link, useForm, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    BookOpenCheck,
    Camera,
    Contact,
    FileText,
    Pencil,
    Ticket,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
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
import { show as showRequest } from '@/routes/requests';
import { index, show, update } from '@/routes/visitors';
import type {
    SatkerSummary,
    SelectOption,
    VisitorRequestHistoryItem,
    VisitorVisitHistoryItem,
} from '@/types';

type VisitorDetailData = {
    id: number;
    satker_id: number;
    full_name: string;
    phone_wa: string;
    email: string | null;
    gender: string | null;
    birth_year: number | null;
    institution_type: string;
    institution_name: string | null;
    occupation: string | null;
    education: string | null;
    address: string | null;
    created_at: string | null;
    updated_at: string | null;
    satker: Pick<SatkerSummary, 'id' | 'code' | 'name'> | null;
};

type Props = {
    visitor: VisitorDetailData;
    visits: VisitorVisitHistoryItem[];
    serviceRequests: VisitorRequestHistoryItem[];
    institutionTypes: SelectOption[];
    genders: SelectOption[];
    occupations?: SelectOption[];
    educations?: SelectOption[];
};

const formatDateTime = (iso: string | null) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
    });
};

export default function VisitorShow({
    visitor,
    visits,
    serviceRequests,
    institutionTypes,
    genders,
    occupations = [],
    educations = [],
}: Props) {
    const { auth, satkerContext } = usePage().props;
    const isMultiSatker = satkerContext?.multiSatker ?? false;
    const canUpdate = (auth.user?.permissions ?? []).includes(
        'visitors.update',
    );
    const [editOpen, setEditOpen] = useState(false);

    const currentYear = new Date().getFullYear();

    const form = useForm({
        full_name: visitor.full_name,
        phone_wa: visitor.phone_wa,
        email: visitor.email ?? '',
        gender: visitor.gender ?? '',
        birth_year:
            visitor.birth_year !== null ? String(visitor.birth_year) : '',
        institution_type: visitor.institution_type,
        institution_name: visitor.institution_name ?? '',
        occupation: visitor.occupation ?? '',
        education: visitor.education ?? '',
        address: visitor.address ?? '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        form.transform((data) => ({
            ...data,
            gender: data.gender || null,
            birth_year: data.birth_year ? Number(data.birth_year) : null,
            occupation: data.occupation || null,
            education: data.education || null,
            address: data.address || null,
        }));

        form.put(update.url(visitor.id), {
            preserveScroll: true,
            onSuccess: () => setEditOpen(false),
        });
    };

    return (
        <>
            <Head title={`Profil Pengunjung — ${visitor.full_name}`} />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <Button variant="ghost" size="sm" asChild>
                                <Link href={index()}>
                                    <ArrowLeft className="mr-1 size-4" />
                                    Kembali
                                </Link>
                            </Button>
                        </div>
                        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
                            <Contact className="size-6" />
                            <span>{visitor.full_name}</span>
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {isMultiSatker && visitor.satker
                                ? `${visitor.satker.code} · ${visitor.satker.name} · `
                                : ''}
                            Terdaftar sejak {formatDateTime(visitor.created_at)}
                        </p>
                    </div>

                    {canUpdate && (
                        <Button
                            variant="outline"
                            onClick={() => setEditOpen(true)}
                        >
                            <Pencil className="mr-1.5 size-4" />
                            Edit Profil
                        </Button>
                    )}
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">
                            Identitas Pengunjung
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <dl className="grid gap-4 text-sm sm:grid-cols-3">
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Nomor WhatsApp
                                </dt>
                                <dd className="font-mono font-medium">
                                    {visitor.phone_wa}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Email
                                </dt>
                                <dd>{visitor.email ?? '—'}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Jenis Kelamin &amp; Tahun Lahir
                                </dt>
                                <dd>
                                    {visitor.gender ?? '—'}
                                    {visitor.birth_year
                                        ? ` · Lahir ${visitor.birth_year}`
                                        : ''}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Kategori Instansi
                                </dt>
                                <dd>
                                    <Badge variant="outline">
                                        {visitor.institution_type}
                                    </Badge>
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Nama Instansi
                                </dt>
                                <dd>{visitor.institution_name ?? '—'}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Pekerjaan &amp; Pendidikan
                                </dt>
                                <dd>
                                    {visitor.occupation ?? '—'}
                                    {visitor.education
                                        ? ` · ${visitor.education}`
                                        : ''}
                                </dd>
                            </div>
                            <div className="sm:col-span-3">
                                <dt className="text-xs text-muted-foreground">
                                    Alamat
                                </dt>
                                <dd>{visitor.address ?? '—'}</dd>
                            </div>
                        </dl>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <BookOpenCheck className="size-4" />
                            <span>Riwayat Kunjungan ({visits.length})</span>
                        </CardTitle>
                        <CardDescription>
                            Seluruh catatan kehadiran di lobi / buku tamu.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-y bg-muted/50 text-xs text-muted-foreground uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Kode</th>
                                        <th className="px-4 py-3">Jalur</th>
                                        <th className="px-4 py-3">
                                            Layanan / Tujuan
                                        </th>
                                        <th className="px-4 py-3">Waktu</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">Tiket</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {visits.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={6}
                                                className="px-4 py-6 text-center text-muted-foreground"
                                            >
                                                Belum ada riwayat kunjungan.
                                            </td>
                                        </tr>
                                    ) : (
                                        visits.map((visit) => (
                                            <tr key={visit.id}>
                                                <td className="px-4 py-3 font-mono text-xs font-medium">
                                                    <div>
                                                        {visit.visit_code}
                                                    </div>
                                                    {visit.queue_number && (
                                                        <Badge
                                                            variant="outline"
                                                            className="mt-1 font-mono text-[10px]"
                                                        >
                                                            Antrian:{' '}
                                                            {visit.queue_number}
                                                        </Badge>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <Badge variant="outline">
                                                        {visit.visit_category}
                                                    </Badge>
                                                </td>
                                                <td className="px-4 py-3 text-xs">
                                                    <div className="flex flex-wrap items-center gap-1.5 font-medium">
                                                        <span>
                                                            {visit.service_type
                                                                ?.name ?? '—'}
                                                        </span>
                                                        {visit.visit_party_type ===
                                                            'KELOMPOK' && (
                                                            <Badge
                                                                variant="secondary"
                                                                className="text-[10px]"
                                                            >
                                                                <Users className="mr-1 size-3" />
                                                                Kelompok (
                                                                {visit.male_count ??
                                                                    0}
                                                                L /{' '}
                                                                {visit.female_count ??
                                                                    0}
                                                                P)
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <div className="text-muted-foreground">
                                                        {visit.target_unit
                                                            ? `${visit.target_unit.code} · ${visit.target_unit.name}`
                                                            : ''}
                                                        {visit.target_employee
                                                            ? ` (${visit.target_employee.full_name})`
                                                            : ''}
                                                    </div>
                                                    {visit.purpose_detail && (
                                                        <p className="mt-1 text-muted-foreground">
                                                            {
                                                                visit.purpose_detail
                                                            }
                                                        </p>
                                                    )}
                                                    {visit.follow_up_note && (
                                                        <p className="mt-1 text-muted-foreground">
                                                            <span className="font-semibold text-foreground">
                                                                Tindak lanjut:
                                                            </span>{' '}
                                                            {
                                                                visit.follow_up_note
                                                            }
                                                        </p>
                                                    )}
                                                    <div className="mt-1 flex flex-wrap items-center gap-3">
                                                        {visit.attachment_url && (
                                                            <a
                                                                href={
                                                                    visit.attachment_url
                                                                }
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="inline-flex items-center gap-1 text-primary underline"
                                                            >
                                                                <FileText className="size-3" />
                                                                Lampiran Surat
                                                            </a>
                                                        )}
                                                        {visit.photo_url && (
                                                            <a
                                                                href={
                                                                    visit.photo_url
                                                                }
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="inline-flex items-center gap-1 text-mayura-teal underline"
                                                            >
                                                                <Camera className="size-3" />
                                                                Foto Tamu
                                                            </a>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-xs text-muted-foreground">
                                                    <div>
                                                        Masuk:{' '}
                                                        {formatDateTime(
                                                            visit.checkin_at,
                                                        )}
                                                    </div>
                                                    {visit.checkout_at && (
                                                        <div>
                                                            Selesai:{' '}
                                                            {formatDateTime(
                                                                visit.checkout_at,
                                                            )}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <Badge variant="secondary">
                                                        {visit.status}
                                                    </Badge>
                                                    {visit.handler && (
                                                        <div className="mt-1 text-xs text-muted-foreground">
                                                            Operator:{' '}
                                                            {
                                                                visit.handler
                                                                    .full_name
                                                            }
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 font-mono text-xs">
                                                    {visit.linked_request
                                                        ?.ticket_number ?? '—'}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Ticket className="size-4" />
                            <span>
                                Riwayat Tiket Layanan ({serviceRequests.length})
                            </span>
                        </CardTitle>
                        <CardDescription>
                            Permohonan layanan lanjutan dari walk-in PST maupun
                            pengajuan online.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-y bg-muted/50 text-xs text-muted-foreground uppercase">
                                    <tr>
                                        <th className="px-4 py-3">
                                            Nomor Tiket
                                        </th>
                                        <th className="px-4 py-3">Kanal</th>
                                        <th className="px-4 py-3">
                                            Layanan &amp; Subjek
                                        </th>
                                        <th className="px-4 py-3">
                                            Target SLA
                                        </th>
                                        <th className="px-4 py-3">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {serviceRequests.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={5}
                                                className="px-4 py-6 text-center text-muted-foreground"
                                            >
                                                Belum ada tiket layanan untuk
                                                pengunjung ini.
                                            </td>
                                        </tr>
                                    ) : (
                                        serviceRequests.map((req) => (
                                            <tr key={req.id}>
                                                <td className="px-4 py-3 font-mono text-xs font-medium">
                                                    <Link
                                                        href={showRequest.url(
                                                            req.id,
                                                        )}
                                                        className="text-primary hover:underline"
                                                    >
                                                        {req.ticket_number}
                                                    </Link>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <Badge variant="outline">
                                                        {req.channel}
                                                    </Badge>
                                                </td>
                                                <td className="px-4 py-3 text-xs">
                                                    <div className="font-medium">
                                                        {req.subject}
                                                    </div>
                                                    <div className="text-muted-foreground">
                                                        {req.service_type
                                                            ?.name ?? '—'}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-xs text-muted-foreground">
                                                    {req.due_date ?? '—'}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <Badge>
                                                        {req.current_status}
                                                    </Badge>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {canUpdate && (
                <Dialog open={editOpen} onOpenChange={setEditOpen}>
                    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                        <DialogHeader>
                            <DialogTitle>Edit Profil Pengunjung</DialogTitle>
                            <DialogDescription>
                                Perbarui data identitas atau kontak WhatsApp
                                pengunjung.
                            </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="edit-v-name">
                                        Nama Lengkap
                                    </Label>
                                    <Input
                                        id="edit-v-name"
                                        value={form.data.full_name}
                                        onChange={(e) =>
                                            form.setData(
                                                'full_name',
                                                e.target.value,
                                            )
                                        }
                                        required
                                    />
                                    <InputError
                                        message={form.errors.full_name}
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="edit-v-wa">
                                        Nomor WhatsApp
                                    </Label>
                                    <Input
                                        id="edit-v-wa"
                                        value={form.data.phone_wa}
                                        onChange={(e) =>
                                            form.setData(
                                                'phone_wa',
                                                e.target.value,
                                            )
                                        }
                                        required
                                    />
                                    <InputError
                                        message={form.errors.phone_wa}
                                    />
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="edit-v-email">Email</Label>
                                    <Input
                                        id="edit-v-email"
                                        type="email"
                                        value={form.data.email}
                                        onChange={(e) =>
                                            form.setData(
                                                'email',
                                                e.target.value,
                                            )
                                        }
                                    />
                                    <InputError message={form.errors.email} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="edit-v-gender">
                                        Jenis Kelamin
                                    </Label>
                                    <Select
                                        value={form.data.gender || undefined}
                                        onValueChange={(value) =>
                                            form.setData('gender', value)
                                        }
                                    >
                                        <SelectTrigger id="edit-v-gender">
                                            <SelectValue placeholder="Pilih jenis kelamin" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {genders.map((g) => (
                                                <SelectItem
                                                    key={g.value}
                                                    value={g.value}
                                                >
                                                    {g.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={form.errors.gender} />
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="edit-v-inst-type">
                                        Kategori Instansi
                                    </Label>
                                    <Select
                                        value={form.data.institution_type}
                                        onValueChange={(value) =>
                                            form.setData(
                                                'institution_type',
                                                value,
                                            )
                                        }
                                    >
                                        <SelectTrigger id="edit-v-inst-type">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {institutionTypes.map((item) => (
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
                                        message={form.errors.institution_type}
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="edit-v-inst-name">
                                        Nama Instansi
                                    </Label>
                                    <Input
                                        id="edit-v-inst-name"
                                        value={form.data.institution_name}
                                        onChange={(e) =>
                                            form.setData(
                                                'institution_name',
                                                e.target.value,
                                            )
                                        }
                                    />
                                    <InputError
                                        message={form.errors.institution_name}
                                    />
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="edit-v-occ">
                                        Pekerjaan
                                    </Label>
                                    <Select
                                        value={
                                            form.data.occupation || undefined
                                        }
                                        onValueChange={(value) =>
                                            form.setData('occupation', value)
                                        }
                                    >
                                        <SelectTrigger id="edit-v-occ">
                                            <SelectValue placeholder="Pilih pekerjaan" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {occupations.map((occ) => (
                                                <SelectItem
                                                    key={occ.value}
                                                    value={occ.value}
                                                >
                                                    {occ.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError
                                        message={form.errors.occupation}
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="edit-v-edu">
                                        Pendidikan Terakhir
                                    </Label>
                                    <Select
                                        value={form.data.education || undefined}
                                        onValueChange={(value) =>
                                            form.setData('education', value)
                                        }
                                    >
                                        <SelectTrigger id="edit-v-edu">
                                            <SelectValue placeholder="Pilih pendidikan" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {educations.map((ed) => (
                                                <SelectItem
                                                    key={ed.value}
                                                    value={ed.value}
                                                >
                                                    {ed.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError
                                        message={form.errors.education}
                                    />
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="edit-v-birth-year">
                                        Tahun Lahir
                                    </Label>
                                    <Input
                                        id="edit-v-birth-year"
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
                                        placeholder="1995"
                                        className="font-mono"
                                    />
                                    <InputError
                                        message={form.errors.birth_year}
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="edit-v-address">
                                        Alamat
                                    </Label>
                                    <Input
                                        id="edit-v-address"
                                        value={form.data.address}
                                        onChange={(e) =>
                                            form.setData(
                                                'address',
                                                e.target.value,
                                            )
                                        }
                                    />
                                    <InputError message={form.errors.address} />
                                </div>
                            </div>

                            <DialogFooter>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setEditOpen(false)}
                                >
                                    Batal
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={form.processing}
                                >
                                    {form.processing
                                        ? 'Menyimpan...'
                                        : 'Simpan Perubahan'}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            )}
        </>
    );
}

VisitorShow.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Data Pengunjung', href: index() },
        { title: 'Histori', href: show(1) },
    ],
};
