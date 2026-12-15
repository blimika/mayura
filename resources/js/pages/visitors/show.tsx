import { Head, Link, useForm, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    BookOpenCheck,
    Briefcase,
    Building2,
    CalendarClock,
    Camera,
    ChevronLeft,
    ChevronRight,
    Contact,
    Download,
    ExternalLink,
    FileText,
    Image as ImageIcon,
    Mail,
    MapPin,
    Pencil,
    Phone,
    Ticket,
    Trash2,
    UserCheck,
    Users,
    ZoomIn,
} from 'lucide-react';
import { useState } from 'react';
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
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
import {
    destroy as destroyVisitor,
    index,
    show,
    update,
} from '@/routes/visitors';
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
    genders: SelectOption[];
    occupations?: SelectOption[];
    educations?: SelectOption[];
};

const formatGenderLabel = (gender: string | null): string => {
    if (gender === 'L') return 'Laki-laki';
    if (gender === 'P') return 'Perempuan';
    return '—';
};

const formatDateTime = (iso: string | null) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
    });
};

const getInitials = (name: string): string => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const formatVisitCategoryLabel = (category: string): string => {
    if (category === 'PST') return 'Layanan PST';
    if (category === 'URUSAN_KANTOR') return 'Urusan Kantor';
    if (category === 'UNDANGAN') return 'Undangan';
    return category;
};

const visitStatusBadgeClass = (status: string): string => {
    if (status === 'SELESAI') {
        return 'border-emerald-300/70 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300';
    }
    if (status === 'DILAYANI') {
        return 'border-sky-300/70 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300';
    }
    if (status === 'BATAL') {
        return 'border-rose-300/70 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300';
    }
    return 'border-amber-300/70 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300';
};

export default function VisitorShow({
    visitor,
    visits,
    serviceRequests,
    genders,
    occupations = [],
    educations = [],
}: Props) {
    const { auth, satkerContext } = usePage().props;
    const isMultiSatker = satkerContext?.multiSatker ?? false;
    const roles = auth.user?.roles ?? [];
    const canUpdate = (auth.user?.permissions ?? []).includes(
        'visitors.update',
    );
    const canDelete = roles.includes('super_admin') || roles.includes('admin');
    const [editOpen, setEditOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

    const photoVisits = visits.filter(
        (v): v is VisitorVisitHistoryItem & { photo_url: string } =>
            typeof v.photo_url === 'string' && v.photo_url.trim() !== '',
    );
    const latestPhotoVisit = photoVisits[0] ?? null;
    const activeLightboxVisit =
        lightboxIndex !== null ? (photoVisits[lightboxIndex] ?? null) : null;

    const openPhotoByVisitId = (visitId: number) => {
        const idx = photoVisits.findIndex((item) => item.id === visitId);
        if (idx !== -1) {
            setLightboxIndex(idx);
        }
    };

    const showPrevPhoto = () => {
        if (lightboxIndex === null || photoVisits.length <= 1) return;
        setLightboxIndex(
            (lightboxIndex - 1 + photoVisits.length) % photoVisits.length,
        );
    };

    const showNextPhoto = () => {
        if (lightboxIndex === null || photoVisits.length <= 1) return;
        setLightboxIndex((lightboxIndex + 1) % photoVisits.length);
    };

    const currentYear = new Date().getFullYear();

    const form = useForm({
        full_name: visitor.full_name,
        phone_wa: visitor.phone_wa,
        email: visitor.email ?? '',
        gender: visitor.gender ?? '',
        birth_year:
            visitor.birth_year !== null ? String(visitor.birth_year) : '',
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

                    {(canUpdate || canDelete) && (
                        <div className="flex flex-wrap items-center gap-2">
                            {canUpdate && (
                                <Button
                                    variant="outline"
                                    onClick={() => setEditOpen(true)}
                                >
                                    <Pencil className="mr-1.5 size-4" />
                                    Edit Profil
                                </Button>
                            )}
                            {canDelete && (
                                <Button
                                    type="button"
                                    variant="destructive"
                                    disabled={serviceRequests.length > 0}
                                    onClick={() => setDeleteOpen(true)}
                                    title={
                                        serviceRequests.length > 0
                                            ? 'Pengunjung yang memiliki tiket layanan tidak dapat dihapus'
                                            : 'Hapus Data Pengunjung'
                                    }
                                    data-test="delete-visitor-btn"
                                >
                                    <Trash2 className="mr-1.5 size-4" />
                                    Hapus Pengunjung
                                </Button>
                            )}
                        </div>
                    )}
                </div>

                <Card className="overflow-hidden border-mayura-navy/15 shadow-xs">
                    <div className="h-1.5 w-full bg-gradient-to-r from-mayura-navy via-mayura-teal to-mayura-gold" />
                    <CardContent className="p-5 md:p-6">
                        <div className="grid gap-6 lg:grid-cols-12">
                            {/* Featured Portrait Photo */}
                            <div className="lg:col-span-4 xl:col-span-3">
                                {latestPhotoVisit ? (
                                    <div className="group relative overflow-hidden rounded-2xl border border-mayura-navy/15 bg-muted/30 shadow-sm">
                                        <button
                                            type="button"
                                            onClick={() => setLightboxIndex(0)}
                                            className="relative block aspect-[4/3] w-full overflow-hidden focus-visible:ring-2 focus-visible:ring-mayura-teal focus-visible:outline-none lg:aspect-square"
                                            data-test="visitor-featured-photo-btn"
                                        >
                                            <img
                                                src={latestPhotoVisit.photo_url}
                                                alt={`Foto terbaru ${visitor.full_name}`}
                                                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                            />
                                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-mayura-navy/80 via-mayura-navy/10 to-transparent opacity-85 transition-opacity group-hover:opacity-95" />
                                            <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                                                <Badge className="border-0 bg-mayura-teal/95 text-[11px] font-semibold text-white shadow-xs">
                                                    <Camera className="mr-1 size-3" />
                                                    Foto Terbaru
                                                </Badge>
                                                {photoVisits.length > 1 && (
                                                    <Badge className="border-0 bg-black/65 text-[11px] text-white backdrop-blur-xs">
                                                        <ImageIcon className="mr-1 size-3" />
                                                        {photoVisits.length}{' '}
                                                        Foto
                                                    </Badge>
                                                )}
                                            </div>
                                            <div className="absolute top-3 right-3 flex size-8 items-center justify-center rounded-full bg-black/50 text-white opacity-0 backdrop-blur-xs transition-opacity group-hover:opacity-100">
                                                <ZoomIn className="size-4" />
                                            </div>
                                            <div className="absolute right-3 bottom-3 left-3 text-left text-white">
                                                <div className="truncate text-xs font-semibold">
                                                    {latestPhotoVisit
                                                        .service_type?.name ??
                                                        formatVisitCategoryLabel(
                                                            latestPhotoVisit.visit_category,
                                                        )}
                                                </div>
                                                <div className="mt-0.5 flex items-center gap-1 text-[11px] text-white/85">
                                                    <CalendarClock className="size-3 shrink-0" />
                                                    <span className="truncate">
                                                        {formatDateTime(
                                                            latestPhotoVisit.checkin_at,
                                                        )}
                                                    </span>
                                                </div>
                                            </div>
                                        </button>
                                    </div>
                                ) : (
                                    <div className="flex aspect-[4/3] w-full flex-col items-center justify-center rounded-2xl border border-dashed border-mayura-navy/20 bg-gradient-to-br from-slate-50 via-teal-50/40 to-amber-50/40 p-6 text-center lg:aspect-square dark:from-slate-900/60 dark:via-teal-950/30 dark:to-amber-950/20">
                                        <div className="flex size-20 items-center justify-center rounded-full bg-mayura-navy text-2xl font-bold tracking-wide text-white shadow-sm ring-4 ring-mayura-teal/20">
                                            {getInitials(visitor.full_name)}
                                        </div>
                                        <p className="mt-3 text-xs font-medium text-foreground">
                                            Belum Ada Foto Kunjungan
                                        </p>
                                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                                            Foto otomatis tampil saat pengunjung
                                            berfoto di buku tamu.
                                        </p>
                                    </div>
                                )}
                            </div>

                            {/* Visitor Identity & Quick Stats */}
                            <div className="flex flex-col justify-between gap-5 lg:col-span-8 xl:col-span-9">
                                <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                                    <div>
                                        <h2 className="text-base font-semibold text-mayura-navy dark:text-white">
                                            Identitas Pengunjung
                                        </h2>
                                        <p className="text-xs text-muted-foreground">
                                            Ringkasan data profil dan kontak
                                            pengunjung terdaftar.
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Badge
                                            variant="secondary"
                                            className="gap-1.5 px-2.5 py-1 text-xs"
                                        >
                                            <BookOpenCheck className="size-3.5 text-mayura-teal" />
                                            <span>
                                                {visits.length} Kunjungan
                                            </span>
                                        </Badge>
                                        <Badge
                                            variant="secondary"
                                            className="gap-1.5 px-2.5 py-1 text-xs"
                                        >
                                            <Ticket className="size-3.5 text-mayura-gold" />
                                            <span>
                                                {serviceRequests.length} Tiket
                                            </span>
                                        </Badge>
                                        <Badge
                                            variant="secondary"
                                            className="gap-1.5 px-2.5 py-1 text-xs"
                                        >
                                            <Camera className="size-3.5 text-mayura-navy dark:text-sky-300" />
                                            <span>
                                                {photoVisits.length} Foto
                                            </span>
                                        </Badge>
                                    </div>
                                </div>

                                <dl className="grid gap-4 text-sm sm:grid-cols-2 xl:grid-cols-3">
                                    <div className="rounded-xl border bg-muted/20 p-3">
                                        <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                            <Phone className="size-3.5 text-mayura-teal" />
                                            <span>Nomor WhatsApp</span>
                                        </dt>
                                        <dd className="mt-1 font-mono font-semibold text-foreground">
                                            {visitor.phone_wa}
                                        </dd>
                                    </div>
                                    <div className="rounded-xl border bg-muted/20 p-3">
                                        <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                            <Mail className="size-3.5 text-mayura-teal" />
                                            <span>Email</span>
                                        </dt>
                                        <dd className="mt-1 font-medium break-all text-foreground">
                                            {visitor.email ?? '—'}
                                        </dd>
                                    </div>
                                    <div className="rounded-xl border bg-muted/20 p-3">
                                        <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                            <Contact className="size-3.5 text-mayura-teal" />
                                            <span>
                                                Jenis Kelamin &amp; Tahun Lahir
                                            </span>
                                        </dt>
                                        <dd className="mt-1 font-medium text-foreground">
                                            {formatGenderLabel(visitor.gender)}
                                            {visitor.birth_year
                                                ? ` · Lahir ${visitor.birth_year}`
                                                : ''}
                                        </dd>
                                    </div>
                                    <div className="rounded-xl border bg-muted/20 p-3">
                                        <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                            <Building2 className="size-3.5 text-mayura-teal" />
                                            <span>
                                                Nama Instansi / Universitas
                                            </span>
                                        </dt>
                                        <dd className="mt-1 font-medium text-foreground">
                                            {visitor.institution_name ?? '—'}
                                        </dd>
                                    </div>
                                    <div className="rounded-xl border bg-muted/20 p-3">
                                        <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                            <Briefcase className="size-3.5 text-mayura-teal" />
                                            <span>
                                                Pekerjaan &amp; Pendidikan
                                            </span>
                                        </dt>
                                        <dd className="mt-1 font-medium text-foreground">
                                            {visitor.occupation ?? '—'}
                                            {visitor.education
                                                ? ` · ${visitor.education}`
                                                : ''}
                                        </dd>
                                    </div>
                                    <div className="rounded-xl border bg-muted/20 p-3">
                                        <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                            <MapPin className="size-3.5 text-mayura-teal" />
                                            <span>Alamat</span>
                                        </dt>
                                        <dd className="mt-1 font-medium text-foreground">
                                            {visitor.address ?? '—'}
                                        </dd>
                                    </div>
                                </dl>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Galeri Foto Kunjungan */}
                {photoVisits.length > 0 && (
                    <Card data-test="visitor-photo-gallery">
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-base">
                                <Camera className="size-4 text-mayura-teal" />
                                <span>
                                    Galeri Foto Kunjungan ({photoVisits.length})
                                </span>
                            </CardTitle>
                            <CardDescription>
                                Dokumentasi foto kamera buku tamu beserta detail
                                waktu, layanan, dan petugas. Klik foto untuk
                                memperbesar.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                                {photoVisits.map((pv, idx) => (
                                    <button
                                        key={pv.id}
                                        type="button"
                                        onClick={() => setLightboxIndex(idx)}
                                        className="group flex flex-col overflow-hidden rounded-2xl border bg-card text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-mayura-teal/50 hover:shadow-md focus-visible:ring-2 focus-visible:ring-mayura-teal focus-visible:outline-none"
                                        data-test={`visitor-gallery-photo-${pv.id}`}
                                    >
                                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
                                            <img
                                                src={pv.photo_url}
                                                alt={`Foto kunjungan ${pv.visit_code}`}
                                                loading="lazy"
                                                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                            />
                                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-70 transition-opacity group-hover:opacity-90" />
                                            <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                                                <Badge className="border-0 bg-mayura-navy/85 text-[10px] font-medium text-white backdrop-blur-xs">
                                                    {formatVisitCategoryLabel(
                                                        pv.visit_category,
                                                    )}
                                                </Badge>
                                                {pv.queue_number && (
                                                    <Badge className="border-0 bg-mayura-gold/95 font-mono text-[10px] font-semibold text-white">
                                                        {pv.queue_number}
                                                    </Badge>
                                                )}
                                            </div>
                                            <div className="absolute top-2.5 right-2.5 flex size-7 items-center justify-center rounded-full bg-black/55 text-white opacity-0 backdrop-blur-xs transition-opacity group-hover:opacity-100">
                                                <ZoomIn className="size-3.5" />
                                            </div>
                                            <div className="absolute right-2.5 bottom-2 left-2.5 flex items-center justify-between gap-2 text-[11px] font-medium text-white">
                                                <span className="truncate font-mono">
                                                    {pv.visit_code}
                                                </span>
                                                {idx === 0 && (
                                                    <span className="shrink-0 rounded-full bg-mayura-teal/90 px-2 py-0.5 text-[10px]">
                                                        Terbaru
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                                            <div>
                                                <div className="flex items-start justify-between gap-2">
                                                    <p className="line-clamp-1 text-xs font-semibold text-foreground">
                                                        {pv.service_type
                                                            ?.name ??
                                                            formatVisitCategoryLabel(
                                                                pv.visit_category,
                                                            )}
                                                    </p>
                                                    <Badge
                                                        variant="outline"
                                                        className={`shrink-0 text-[10px] ${visitStatusBadgeClass(pv.status)}`}
                                                    >
                                                        {pv.status}
                                                    </Badge>
                                                </div>
                                                {pv.purpose_detail && (
                                                    <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                                                        {pv.purpose_detail}
                                                    </p>
                                                )}
                                            </div>

                                            <div className="space-y-1 border-t pt-2 text-[11px] text-muted-foreground">
                                                <div className="flex items-center gap-1.5">
                                                    <CalendarClock className="size-3 shrink-0 text-mayura-teal" />
                                                    <span className="truncate">
                                                        {formatDateTime(
                                                            pv.checkin_at,
                                                        )}
                                                    </span>
                                                </div>
                                                {pv.handler && (
                                                    <div className="flex items-center gap-1.5">
                                                        <UserCheck className="size-3 shrink-0 text-mayura-gold" />
                                                        <span className="truncate">
                                                            Petugas:{' '}
                                                            {
                                                                pv.handler
                                                                    .full_name
                                                            }
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                )}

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
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    openPhotoByVisitId(
                                                                        visit.id,
                                                                    )
                                                                }
                                                                className="group inline-flex items-center gap-1.5 rounded-lg border border-mayura-teal/30 bg-teal-50/60 px-2 py-1 text-xs font-medium text-mayura-teal transition-colors hover:bg-teal-100/80 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-300"
                                                            >
                                                                <img
                                                                    src={
                                                                        visit.photo_url
                                                                    }
                                                                    alt={`Thumbnail ${visit.visit_code}`}
                                                                    className="size-5 rounded object-cover"
                                                                />
                                                                <span>
                                                                    Lihat Foto
                                                                </span>
                                                            </button>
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
                                        placeholder="081234567890 atau +6591234567"
                                        required
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        Mendukung nomor Indonesia (08...) atau
                                        internasional (+kode negara).
                                    </p>
                                    <InputError
                                        message={form.errors.phone_wa}
                                    />
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid min-w-0 gap-2">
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
                                <div className="grid min-w-0 gap-2">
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
                                <div className="grid min-w-0 gap-2">
                                    <Label htmlFor="edit-v-inst-name">
                                        Nama Instansi / Universitas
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
                                        placeholder="Contoh: Bappeda / Universitas Mataram"
                                    />
                                    <InputError
                                        message={form.errors.institution_name}
                                    />
                                </div>
                                <div className="grid min-w-0 gap-2">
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
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid min-w-0 gap-2">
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

                                <div className="grid min-w-0 gap-2">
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

                            <div className="grid min-w-0 gap-2">
                                <Label htmlFor="edit-v-address">Alamat</Label>
                                <Input
                                    id="edit-v-address"
                                    value={form.data.address}
                                    onChange={(e) =>
                                        form.setData('address', e.target.value)
                                    }
                                    placeholder="Alamat lengkap pengunjung"
                                />
                                <InputError message={form.errors.address} />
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

            {/* Lightbox Preview Foto Kunjungan */}
            <Dialog
                open={activeLightboxVisit !== null}
                onOpenChange={(open) => {
                    if (!open) setLightboxIndex(null);
                }}
            >
                <DialogContent
                    className="max-h-[92vh] overflow-y-auto p-0 sm:max-w-3xl"
                    data-test="visitor-photo-lightbox"
                >
                    {activeLightboxVisit && (
                        <>
                            <div className="relative bg-slate-950">
                                <img
                                    src={activeLightboxVisit.photo_url}
                                    alt={`Foto ${visitor.full_name} — ${activeLightboxVisit.visit_code}`}
                                    className="mx-auto max-h-[55vh] w-full object-contain"
                                />

                                {photoVisits.length > 1 && (
                                    <>
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="secondary"
                                            onClick={showPrevPhoto}
                                            className="absolute top-1/2 left-3 size-9 -translate-y-1/2 rounded-full bg-black/60 text-white hover:bg-black/80"
                                            aria-label="Foto sebelumnya"
                                        >
                                            <ChevronLeft className="size-5" />
                                        </Button>
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="secondary"
                                            onClick={showNextPhoto}
                                            className="absolute top-1/2 right-3 size-9 -translate-y-1/2 rounded-full bg-black/60 text-white hover:bg-black/80"
                                            aria-label="Foto berikutnya"
                                        >
                                            <ChevronRight className="size-5" />
                                        </Button>
                                        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/70 px-3 py-1 text-xs font-medium text-white backdrop-blur-xs">
                                            Foto {(lightboxIndex ?? 0) + 1} dari{' '}
                                            {photoVisits.length}
                                        </div>
                                    </>
                                )}
                            </div>

                            <div className="space-y-4 p-5">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-mono text-sm font-bold text-mayura-navy dark:text-white">
                                                {activeLightboxVisit.visit_code}
                                            </span>
                                            {activeLightboxVisit.queue_number && (
                                                <Badge
                                                    variant="outline"
                                                    className="font-mono text-xs"
                                                >
                                                    Antrian:{' '}
                                                    {
                                                        activeLightboxVisit.queue_number
                                                    }
                                                </Badge>
                                            )}
                                            <Badge
                                                variant="outline"
                                                className={visitStatusBadgeClass(
                                                    activeLightboxVisit.status,
                                                )}
                                            >
                                                {activeLightboxVisit.status}
                                            </Badge>
                                        </div>
                                        <p className="mt-1 text-sm font-medium text-foreground">
                                            {visitor.full_name}
                                            {visitor.institution_name
                                                ? ` · ${visitor.institution_name}`
                                                : ''}
                                        </p>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            asChild
                                        >
                                            <a
                                                href={
                                                    activeLightboxVisit.photo_url
                                                }
                                                target="_blank"
                                                rel="noopener noreferrer"
                                            >
                                                <ExternalLink className="mr-1.5 size-3.5" />
                                                Ukuran Penuh
                                            </a>
                                        </Button>
                                        <Button
                                            variant="secondary"
                                            size="sm"
                                            asChild
                                        >
                                            <a
                                                href={
                                                    activeLightboxVisit.photo_url
                                                }
                                                download={`foto-${activeLightboxVisit.visit_code}.jpg`}
                                            >
                                                <Download className="mr-1.5 size-3.5" />
                                                Unduh
                                            </a>
                                        </Button>
                                    </div>
                                </div>

                                <dl className="grid gap-3 rounded-xl border bg-muted/25 p-3.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
                                    <div>
                                        <dt className="text-muted-foreground">
                                            Kategori &amp; Layanan
                                        </dt>
                                        <dd className="mt-0.5 font-semibold text-foreground">
                                            {formatVisitCategoryLabel(
                                                activeLightboxVisit.visit_category,
                                            )}
                                            {activeLightboxVisit.service_type
                                                ? ` · ${activeLightboxVisit.service_type.name}`
                                                : ''}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-muted-foreground">
                                            Waktu Check-in
                                        </dt>
                                        <dd className="mt-0.5 font-semibold text-foreground">
                                            {formatDateTime(
                                                activeLightboxVisit.checkin_at,
                                            )}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-muted-foreground">
                                            Petugas / Operator
                                        </dt>
                                        <dd className="mt-0.5 font-semibold text-foreground">
                                            {activeLightboxVisit.handler
                                                ?.full_name ?? '—'}
                                        </dd>
                                    </div>
                                    {activeLightboxVisit.purpose_detail && (
                                        <div className="sm:col-span-2 lg:col-span-3">
                                            <dt className="text-muted-foreground">
                                                Keperluan
                                            </dt>
                                            <dd className="mt-0.5 text-foreground">
                                                {
                                                    activeLightboxVisit.purpose_detail
                                                }
                                            </dd>
                                        </div>
                                    )}
                                    {activeLightboxVisit.follow_up_note && (
                                        <div className="sm:col-span-2 lg:col-span-3">
                                            <dt className="text-muted-foreground">
                                                Catatan Tindak Lanjut
                                            </dt>
                                            <dd className="mt-0.5 text-foreground">
                                                {
                                                    activeLightboxVisit.follow_up_note
                                                }
                                            </dd>
                                        </div>
                                    )}
                                </dl>
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>

            <ConfirmDeleteDialog
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
                title="Hapus Data Pengunjung"
                description={
                    visits.length > 0
                        ? `Yakin ingin menghapus data pengunjung ${visitor.full_name} (${visitor.phone_wa})? Seluruh ${visits.length} riwayat kunjungan pengunjung ini juga akan dihapus.`
                        : `Yakin ingin menghapus data pengunjung ${visitor.full_name} (${visitor.phone_wa})?`
                }
                deleteUrl={destroyVisitor.url(visitor.id)}
            />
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
