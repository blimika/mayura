import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    BookOpenCheck,
    Briefcase,
    Building2,
    Contact,
    Eye,
    GraduationCap,
    Mail,
    Pencil,
    Phone,
    Search,
    SlidersHorizontal,
    Ticket,
    Trash2,
    UserPlus,
    Users,
    X,
} from 'lucide-react';
import { useState } from 'react';
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import { EditVisitorDialog } from '@/components/edit-visitor-dialog';
import { PaginationBar } from '@/components/pagination-bar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { dashboard } from '@/routes';
import { destroy as destroyVisitor, index, show } from '@/routes/visitors';
import type { PaginatedData, SelectOption, VisitorItem } from '@/types';

type VisitorStats = {
    total: number;
    withVisits: number;
    withRequests: number;
    newThisMonth: number;
};

type SatkerProfileOptionSet = {
    occupations: SelectOption[];
    educations: SelectOption[];
};

type Props = {
    visitors: PaginatedData<VisitorItem>;
    stats?: VisitorStats;
    filters: {
        search: string;
        occupation?: string;
        education?: string;
    };
    genders?: SelectOption[];
    occupations?: SelectOption[];
    educations?: SelectOption[];
    satkerProfileOptions?: Record<string, SatkerProfileOptionSet>;
};

const formatGenderLabel = (gender: 'L' | 'P' | null): string | null => {
    if (gender === 'L') return 'Laki-laki';
    if (gender === 'P') return 'Perempuan';
    return null;
};

const getInitials = (name: string): string => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const getAvatarGradient = (gender: 'L' | 'P' | null): string => {
    if (gender === 'P') {
        return 'from-rose-500/90 to-amber-500/85 text-white';
    }
    if (gender === 'L') {
        return 'from-mayura-navy to-mayura-teal text-white';
    }
    return 'from-slate-600 to-teal-600 text-white';
};

export default function VisitorsIndex({
    visitors,
    stats,
    filters,
    genders = [],
    occupations = [],
    educations = [],
    satkerProfileOptions = {},
}: Props) {
    const { auth, satkerContext } = usePage().props;
    const roles = auth.user?.roles ?? [];
    const permissions = auth.user?.permissions ?? [];
    const canUpdate = permissions.includes('visitors.update');
    const canDelete = roles.includes('super_admin') || roles.includes('admin');
    const showSatkerColumn =
        (satkerContext?.multiSatker ?? false) &&
        (satkerContext?.isSuperAdmin ?? false);

    const [search, setSearch] = useState(filters.search ?? '');
    const [occupationFilter, setOccupationFilter] = useState(
        filters.occupation || 'all',
    );
    const [educationFilter, setEducationFilter] = useState(
        filters.education || 'all',
    );
    const [editingVisitor, setEditingVisitor] = useState<VisitorItem | null>(
        null,
    );
    const [deletingVisitor, setDeletingVisitor] = useState<VisitorItem | null>(
        null,
    );

    const hasActiveFilters =
        search.trim() !== '' ||
        (filters.search ?? '') !== '' ||
        occupationFilter !== 'all' ||
        educationFilter !== 'all';

    const applyFilters = (
        nextSearch = search,
        nextOccupation = occupationFilter,
        nextEducation = educationFilter,
    ) => {
        router.get(
            index.url({
                query: {
                    search: nextSearch.trim() || undefined,
                    occupation:
                        nextOccupation !== 'all' ? nextOccupation : undefined,
                    education:
                        nextEducation !== 'all' ? nextEducation : undefined,
                },
            }),
            {},
            { preserveState: true, replace: true },
        );
    };

    const handleReset = () => {
        setSearch('');
        setOccupationFilter('all');
        setEducationFilter('all');
        applyFilters('', 'all', 'all');
    };

    const editingOptions = editingVisitor
        ? satkerProfileOptions[String(editingVisitor.satker_id)]
        : undefined;

    const summaryStats: VisitorStats = stats ?? {
        total: visitors.total,
        withVisits: 0,
        withRequests: 0,
        newThisMonth: 0,
    };

    return (
        <>
            <Head title="Data Pengunjung" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                {/* Hero Header Card */}
                <Card className="overflow-hidden border-mayura-navy/15 shadow-xs">
                    <div className="h-1.5 w-full bg-gradient-to-r from-mayura-navy via-mayura-teal to-mayura-gold" />
                    <CardContent className="relative flex flex-col justify-between gap-4 bg-gradient-to-br from-slate-50/80 via-white to-teal-50/40 p-5 sm:flex-row sm:items-center md:p-6 dark:from-slate-900/70 dark:via-card dark:to-teal-950/20">
                        <div className="flex items-start gap-4">
                            <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-mayura-navy to-mayura-teal text-white shadow-sm ring-4 ring-mayura-teal/15">
                                <Contact className="size-6" />
                            </div>
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <h1 className="text-2xl font-bold tracking-tight text-mayura-navy dark:text-white">
                                        Data Pengunjung
                                    </h1>
                                    <Badge
                                        variant="outline"
                                        className="border-mayura-teal/40 bg-teal-50/80 px-2.5 py-0.5 text-xs font-semibold text-mayura-teal dark:bg-teal-950/40 dark:text-teal-300"
                                    >
                                        {visitors.total.toLocaleString('id-ID')}{' '}
                                        Terdaftar
                                    </Badge>
                                </div>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    Direktori tamu &amp; pemohon layanan (unik
                                    per nomor WhatsApp) lengkap dengan profil,
                                    riwayat kunjungan, dan tiket layanan.
                                </p>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* KPI Summary Cards */}
                <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                    <Card className="group border-mayura-navy/10 transition-all hover:border-mayura-teal/40 hover:shadow-sm">
                        <CardContent className="flex items-center justify-between gap-3 p-4">
                            <div className="min-w-0">
                                <p className="text-xs font-medium text-muted-foreground">
                                    Total Pengunjung
                                </p>
                                <p className="mt-1 text-2xl font-bold tracking-tight text-mayura-navy dark:text-white">
                                    {summaryStats.total.toLocaleString('id-ID')}
                                </p>
                                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                    Profil unik terdaftar
                                </p>
                            </div>
                            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-mayura-teal transition-transform group-hover:scale-105 dark:bg-teal-950/50 dark:text-teal-300">
                                <Users className="size-5" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="group border-mayura-navy/10 transition-all hover:border-sky-400/50 hover:shadow-sm">
                        <CardContent className="flex items-center justify-between gap-3 p-4">
                            <div className="min-w-0">
                                <p className="text-xs font-medium text-muted-foreground">
                                    Pernah Berkunjung
                                </p>
                                <p className="mt-1 text-2xl font-bold tracking-tight text-mayura-navy dark:text-white">
                                    {summaryStats.withVisits.toLocaleString(
                                        'id-ID',
                                    )}
                                </p>
                                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                    Tercatat di buku tamu
                                </p>
                            </div>
                            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 transition-transform group-hover:scale-105 dark:bg-sky-950/50 dark:text-sky-300">
                                <BookOpenCheck className="size-5" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="group border-mayura-navy/10 transition-all hover:border-amber-400/50 hover:shadow-sm">
                        <CardContent className="flex items-center justify-between gap-3 p-4">
                            <div className="min-w-0">
                                <p className="text-xs font-medium text-muted-foreground">
                                    Pemohon Layanan
                                </p>
                                <p className="mt-1 text-2xl font-bold tracking-tight text-mayura-navy dark:text-white">
                                    {summaryStats.withRequests.toLocaleString(
                                        'id-ID',
                                    )}
                                </p>
                                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                    Memiliki tiket layanan
                                </p>
                            </div>
                            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 transition-transform group-hover:scale-105 dark:bg-amber-950/50 dark:text-amber-300">
                                <Ticket className="size-5" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="group border-mayura-navy/10 transition-all hover:border-emerald-400/50 hover:shadow-sm">
                        <CardContent className="flex items-center justify-between gap-3 p-4">
                            <div className="min-w-0">
                                <p className="text-xs font-medium text-muted-foreground">
                                    Baru Bulan Ini
                                </p>
                                <p className="mt-1 text-2xl font-bold tracking-tight text-mayura-navy dark:text-white">
                                    {summaryStats.newThisMonth.toLocaleString(
                                        'id-ID',
                                    )}
                                </p>
                                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                    Pengunjung baru tercatat
                                </p>
                            </div>
                            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 transition-transform group-hover:scale-105 dark:bg-emerald-950/50 dark:text-emerald-300">
                                <UserPlus className="size-5" />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Search & Filter Card */}
                <Card className="border-mayura-navy/10 shadow-xs">
                    <CardContent className="p-4">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilters();
                            }}
                            className="flex flex-col gap-3 lg:flex-row lg:items-center"
                        >
                            <div className="relative flex-1">
                                <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari nama pengunjung, nomor WA, email, atau nama instansi..."
                                    className="pl-9"
                                />
                            </div>

                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                {occupations.length > 0 && (
                                    <Select
                                        value={occupationFilter}
                                        onValueChange={(value) => {
                                            setOccupationFilter(value);
                                            applyFilters(
                                                search,
                                                value,
                                                educationFilter,
                                            );
                                        }}
                                    >
                                        <SelectTrigger className="w-full sm:w-[190px]">
                                            <Briefcase className="mr-1.5 size-3.5 shrink-0 text-muted-foreground" />
                                            <SelectValue placeholder="Semua Pekerjaan" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                Semua Pekerjaan
                                            </SelectItem>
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
                                )}

                                {educations.length > 0 && (
                                    <Select
                                        value={educationFilter}
                                        onValueChange={(value) => {
                                            setEducationFilter(value);
                                            applyFilters(
                                                search,
                                                occupationFilter,
                                                value,
                                            );
                                        }}
                                    >
                                        <SelectTrigger className="w-full sm:w-[185px]">
                                            <GraduationCap className="mr-1.5 size-3.5 shrink-0 text-muted-foreground" />
                                            <SelectValue placeholder="Semua Pendidikan" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                Semua Pendidikan
                                            </SelectItem>
                                            {educations.map((edu) => (
                                                <SelectItem
                                                    key={edu.value}
                                                    value={edu.value}
                                                >
                                                    {edu.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                )}

                                <div className="flex items-center gap-2">
                                    <Button
                                        type="submit"
                                        className="bg-mayura-teal text-white hover:bg-mayura-teal/90"
                                    >
                                        <Search className="mr-1.5 size-3.5" />
                                        Cari
                                    </Button>
                                    {hasActiveFilters && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={handleReset}
                                        >
                                            <X className="mr-1 size-4" />
                                            Reset
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </form>
                    </CardContent>
                </Card>

                {/* Visitor Directory Table */}
                <Card className="overflow-hidden border-mayura-navy/15 shadow-xs">
                    <div className="flex items-center justify-between border-b bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
                        <div className="flex items-center gap-2 font-medium text-foreground">
                            <SlidersHorizontal className="size-3.5 text-mayura-teal" />
                            <span>Daftar Pengunjung</span>
                        </div>
                        <span>
                            Menampilkan{' '}
                            <strong className="text-foreground">
                                {visitors.from ?? 0}–{visitors.to ?? 0}
                            </strong>{' '}
                            dari{' '}
                            <strong className="text-foreground">
                                {visitors.total.toLocaleString('id-ID')}
                            </strong>{' '}
                            pengunjung
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b bg-muted/50 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                <tr>
                                    <th className="px-4 py-3">Pengunjung</th>
                                    <th className="px-4 py-3">Kontak</th>
                                    <th className="px-4 py-3">
                                        Instansi &amp; Profil
                                    </th>
                                    {showSatkerColumn && (
                                        <th className="px-4 py-3">Satker</th>
                                    )}
                                    <th className="px-4 py-3 text-center">
                                        Aktivitas
                                    </th>
                                    <th className="px-4 py-3 text-right">
                                        Aksi
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {visitors.data.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={showSatkerColumn ? 6 : 5}
                                            className="px-4 py-14 text-center"
                                        >
                                            <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
                                                <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                                                    <Users className="size-6" />
                                                </div>
                                                <p className="text-sm font-semibold text-foreground">
                                                    {hasActiveFilters
                                                        ? 'Tidak ada pengunjung yang cocok'
                                                        : 'Belum ada data pengunjung'}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {hasActiveFilters
                                                        ? 'Coba ubah kata kunci pencarian atau reset filter yang aktif.'
                                                        : 'Data pengunjung akan otomatis tercatat saat tamu mengisi buku tamu atau mengajukan layanan.'}
                                                </p>
                                                {hasActiveFilters && (
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={handleReset}
                                                        className="mt-2"
                                                    >
                                                        <X className="mr-1.5 size-3.5" />
                                                        Reset Filter
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    visitors.data.map((item) => {
                                        const genderLabel = formatGenderLabel(
                                            item.gender,
                                        );

                                        return (
                                            <tr
                                                key={item.id}
                                                className="group align-middle transition-colors hover:bg-teal-50/35 dark:hover:bg-teal-950/15"
                                            >
                                                <td className="px-4 py-3.5">
                                                    <div className="flex items-center gap-3">
                                                        {item.latest_photo_url ? (
                                                            <Link
                                                                href={show(
                                                                    item.id,
                                                                )}
                                                                className="relative size-10 shrink-0 overflow-hidden rounded-full ring-2 ring-mayura-teal/25 transition-transform group-hover:scale-105"
                                                            >
                                                                <img
                                                                    src={
                                                                        item.latest_photo_url
                                                                    }
                                                                    alt={
                                                                        item.full_name
                                                                    }
                                                                    loading="lazy"
                                                                    className="h-full w-full object-cover"
                                                                />
                                                            </Link>
                                                        ) : (
                                                            <Link
                                                                href={show(
                                                                    item.id,
                                                                )}
                                                                className={`flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-xs font-bold tracking-wide shadow-xs transition-transform group-hover:scale-105 ${getAvatarGradient(item.gender)}`}
                                                            >
                                                                {getInitials(
                                                                    item.full_name,
                                                                )}
                                                            </Link>
                                                        )}

                                                        <div className="min-w-0">
                                                            <Link
                                                                href={show(
                                                                    item.id,
                                                                )}
                                                                className="block truncate font-semibold text-foreground transition-colors hover:text-mayura-teal hover:underline"
                                                            >
                                                                {item.full_name}
                                                            </Link>
                                                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                                                                {genderLabel && (
                                                                    <span
                                                                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                                                            item.gender ===
                                                                            'P'
                                                                                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                                                                                : 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300'
                                                                        }`}
                                                                    >
                                                                        {
                                                                            genderLabel
                                                                        }
                                                                    </span>
                                                                )}
                                                                {item.birth_year && (
                                                                    <span>
                                                                        Lahir{' '}
                                                                        {
                                                                            item.birth_year
                                                                        }
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="px-4 py-3.5 text-xs">
                                                    <div className="inline-flex items-center gap-1.5 rounded-md bg-muted/60 px-2 py-1 font-mono text-[11px] font-medium text-foreground">
                                                        <Phone className="size-3 shrink-0 text-mayura-teal" />
                                                        <span>
                                                            {item.phone_wa}
                                                        </span>
                                                    </div>
                                                    {item.email && (
                                                        <div className="mt-1.5 flex items-center gap-1.5 text-muted-foreground">
                                                            <Mail className="size-3 shrink-0" />
                                                            <span className="max-w-[200px] truncate">
                                                                {item.email}
                                                            </span>
                                                        </div>
                                                    )}
                                                </td>

                                                <td className="px-4 py-3.5 text-xs">
                                                    <div className="flex items-center gap-1.5 font-medium text-foreground">
                                                        <Building2 className="size-3.5 shrink-0 text-mayura-teal" />
                                                        <span className="max-w-[220px] truncate">
                                                            {item.institution_name ||
                                                                '—'}
                                                        </span>
                                                    </div>
                                                    {(item.occupation ||
                                                        item.education) && (
                                                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                                            {item.occupation && (
                                                                <Badge
                                                                    variant="secondary"
                                                                    className="gap-1 bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                                                >
                                                                    <Briefcase className="size-2.5 text-mayura-teal" />
                                                                    <span>
                                                                        {
                                                                            item.occupation
                                                                        }
                                                                    </span>
                                                                </Badge>
                                                            )}
                                                            {item.education && (
                                                                <Badge
                                                                    variant="outline"
                                                                    className="gap-1 border-mayura-gold/40 bg-amber-50/60 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-300"
                                                                >
                                                                    <GraduationCap className="size-2.5" />
                                                                    <span>
                                                                        {
                                                                            item.education
                                                                        }
                                                                    </span>
                                                                </Badge>
                                                            )}
                                                        </div>
                                                    )}
                                                </td>

                                                {showSatkerColumn && (
                                                    <td className="px-4 py-3.5 text-xs text-muted-foreground">
                                                        {item.satker
                                                            ? `${item.satker.code} · ${item.satker.name}`
                                                            : '—'}
                                                    </td>
                                                )}

                                                <td className="px-4 py-3.5">
                                                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                                                        <Badge
                                                            variant="outline"
                                                            className="gap-1 border-teal-200 bg-teal-50/70 font-mono text-[11px] font-semibold text-mayura-teal dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-300"
                                                        >
                                                            <BookOpenCheck className="size-3" />
                                                            <span>
                                                                {
                                                                    item.visits_count
                                                                }{' '}
                                                                kunjungan
                                                            </span>
                                                        </Badge>
                                                        <Badge
                                                            variant="outline"
                                                            className="gap-1 border-amber-200 bg-amber-50/70 font-mono text-[11px] font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                                                        >
                                                            <Ticket className="size-3" />
                                                            <span>
                                                                {
                                                                    item.service_requests_count
                                                                }{' '}
                                                                tiket
                                                            </span>
                                                        </Badge>
                                                    </div>
                                                </td>

                                                <td className="px-4 py-3.5 text-right">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        {canUpdate && (
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="sm"
                                                                onClick={() =>
                                                                    setEditingVisitor(
                                                                        item,
                                                                    )
                                                                }
                                                                className="border-mayura-teal/30 text-mayura-teal hover:bg-teal-50 hover:text-mayura-teal dark:border-teal-800 dark:text-teal-300 dark:hover:bg-teal-950/40"
                                                                data-test={`edit-visitor-${item.id}`}
                                                            >
                                                                <Pencil className="mr-1.5 size-3.5" />
                                                                Edit
                                                            </Button>
                                                        )}
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            asChild
                                                        >
                                                            <Link
                                                                href={show(
                                                                    item.id,
                                                                )}
                                                            >
                                                                <Eye className="mr-1.5 size-3.5" />
                                                                Histori
                                                            </Link>
                                                        </Button>
                                                        {canDelete && (
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="icon"
                                                                disabled={
                                                                    item.service_requests_count >
                                                                    0
                                                                }
                                                                onClick={() =>
                                                                    setDeletingVisitor(
                                                                        item,
                                                                    )
                                                                }
                                                                title={
                                                                    item.service_requests_count >
                                                                    0
                                                                        ? 'Pengunjung yang memiliki tiket layanan tidak dapat dihapus'
                                                                        : 'Hapus Data Pengunjung'
                                                                }
                                                                data-test={`delete-visitor-${item.id}`}
                                                            >
                                                                <Trash2 className="size-4 text-destructive" />
                                                            </Button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                    <PaginationBar data={visitors} />
                </Card>
            </div>

            {canUpdate && (
                <EditVisitorDialog
                    visitor={editingVisitor}
                    open={editingVisitor !== null}
                    onOpenChange={(open) => {
                        if (!open) setEditingVisitor(null);
                    }}
                    genders={genders}
                    occupations={editingOptions?.occupations ?? occupations}
                    educations={editingOptions?.educations ?? educations}
                />
            )}

            <ConfirmDeleteDialog
                open={deletingVisitor !== null}
                onOpenChange={(open) => {
                    if (!open) setDeletingVisitor(null);
                }}
                title="Hapus Data Pengunjung"
                description={
                    deletingVisitor && deletingVisitor.visits_count > 0
                        ? `Yakin ingin menghapus data pengunjung ${deletingVisitor.full_name} (${deletingVisitor.phone_wa})? Seluruh ${deletingVisitor.visits_count} riwayat kunjungan pengunjung ini juga akan dihapus.`
                        : `Yakin ingin menghapus data pengunjung ${deletingVisitor?.full_name ?? ''} (${deletingVisitor?.phone_wa ?? ''})?`
                }
                deleteUrl={
                    deletingVisitor
                        ? destroyVisitor.url(deletingVisitor.id)
                        : null
                }
            />
        </>
    );
}

VisitorsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Data Pengunjung', href: index() },
    ],
};
