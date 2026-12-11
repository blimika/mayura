import { Head, Link, usePage } from '@inertiajs/react';
import {
    BarChart3,
    BookOpenCheck,
    Check,
    CheckCircle2,
    Copy,
    DoorOpen,
    History,
    Landmark,
    Palette,
    ShieldCheck,
    Sparkles,
    Ticket,
    Type,
    Waves,
    XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { MayuraLogo } from '@/components/MayuraLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { PublicSatkerLayout } from '@/layouts/PublicSatkerLayout';
import { create as createGuestbook } from '@/routes/public/guestbook';
import { create as createPublicRequest } from '@/routes/public/requests';
import type { PublicSatkerInfo } from '@/types';

type Props = {
    satker: PublicSatkerInfo;
};

const ELEMENT_ICONS: Record<string, typeof Landmark> = {
    roof: Landmark,
    portal: DoorOpen,
    pillars: BarChart3,
    wave: Waves,
    typography: Type,
};

export default function TentangMayura({ satker }: Props) {
    const { mayura } = usePage().props;
    const [copiedHex, setCopiedHex] = useState<string | null>(null);

    const appName = mayura?.name || 'MAYURA';
    const appAcronym =
        mayura?.acronym ||
        'Manajemen Akses Yang Unggul, Ramah, dan Akuntabel';
    const appSlogan =
        mayura?.slogan || 'Satu Pintu untuk Semua Layanan dan Kunjungan';
    const brandColors = mayura?.brand_colors ?? [];
    const philosophy = mayura?.philosophy;
    const elements = philosophy?.elements ?? [];
    const dos = philosophy?.guidelines?.dos ?? [];
    const donts = philosophy?.guidelines?.donts ?? [];

    const handleCopyHex = async (hex: string, colorName: string) => {
        try {
            await navigator.clipboard.writeText(hex);
            setCopiedHex(hex);
            toast.success(`Kode warna ${colorName} (${hex}) disalin.`);
            window.setTimeout(() => setCopiedHex(null), 2000);
        } catch {
            toast.error('Gagal menyalin kode warna.');
        }
    };

    return (
        <PublicSatkerLayout
            satker={satker}
            subtitle="Tentang & Filosofi Identitas Resmi"
        >
            <Head title={`Tentang & Filosofi Logo ${appName} — ${satker.name}`} />

            <div className="space-y-8">
                {/* 1. Hero Identitas Resmi */}
                <section
                    className="overflow-hidden rounded-2xl border border-[#0F294A]/15 bg-card shadow-sm"
                    data-test="about-mayura-hero"
                >
                    <div className="h-2 w-full bg-gradient-to-r from-[#0F294A] via-[#0F294A] to-[#D97706]" />
                    <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
                        {/* Logo Stage */}
                        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white p-8 shadow-xs lg:col-span-5">
                            <MayuraLogo
                                variant="full"
                                size="xl"
                                alt={`Logo Resmi ${appName}`}
                            />
                            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                                <Badge
                                    variant="outline"
                                    className="border-[#0F294A]/30 bg-slate-50 font-mono text-[11px] text-[#0F294A]"
                                >
                                    2 Warna Utama
                                </Badge>
                                <Badge
                                    variant="outline"
                                    className="border-[#D97706]/40 bg-amber-50 font-mono text-[11px] text-[#B45309]"
                                >
                                    Netral Multi-Satker
                                </Badge>
                            </div>
                        </div>

                        {/* Identity Narrative */}
                        <div className="space-y-4 lg:col-span-7">
                            <Badge className="bg-[#0F294A] text-amber-200 hover:bg-[#0F294A]/90">
                                <Sparkles className="mr-1.5 size-3.5 text-[#F59E0B]" />
                                Identitas Resmi &amp; Filosofi Logo
                            </Badge>

                            <div className="space-y-1.5">
                                <h1 className="font-sans text-3xl font-extrabold tracking-tight text-[#0F294A] sm:text-4xl dark:text-white">
                                    {appName}
                                </h1>
                                <p className="font-sans text-base font-semibold text-foreground sm:text-lg">
                                    {appAcronym}
                                </p>
                                <p className="font-sans text-sm font-bold text-[#D97706] italic sm:text-base dark:text-amber-400">
                                    &ldquo;{appSlogan}&rdquo;
                                </p>
                            </div>

                            {philosophy && (
                                <div className="rounded-xl border border-[#0F294A]/15 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/50">
                                    <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#0F294A] uppercase dark:text-amber-300">
                                        <History className="size-4 text-[#D97706]" />
                                        <span>{philosophy.history_title}</span>
                                    </div>
                                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                                        {philosophy.history_summary}
                                    </p>
                                </div>
                            )}

                            <div className="flex flex-wrap gap-2.5 pt-1">
                                <Button
                                    size="sm"
                                    className="bg-[#0F294A] text-white hover:bg-[#0F294A]/90 dark:bg-mayura-teal"
                                    asChild
                                >
                                    <Link href={createGuestbook(satker.slug)}>
                                        <BookOpenCheck className="mr-1.5 size-4" />
                                        Isi Buku Tamu Digital
                                    </Link>
                                </Button>
                                <Button size="sm" variant="outline" asChild>
                                    <Link
                                        href={createPublicRequest(satker.slug)}
                                    >
                                        <Ticket className="mr-1.5 size-4 text-[#D97706]" />
                                        Ajukan Layanan Online
                                    </Link>
                                </Button>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 2. Grid 5 Makna Elemen Visual Logo */}
                <section className="space-y-4" data-test="about-mayura-elements">
                    <div>
                        <h2 className="font-sans text-xl font-bold tracking-tight text-[#0F294A] sm:text-2xl dark:text-white">
                            5 Makna Elemen Visual Logo
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            Setiap garis dan bentuk pada emblem {appName}{' '}
                            memiliki makna filosofis yang menyatukan kearifan
                            lokal dengan akuntabilitas statistik modern.
                        </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {elements.map((el, index) => {
                            const Icon = ELEMENT_ICONS[el.key] ?? Sparkles;
                            const isGoldAccent = index % 2 === 1;

                            return (
                                <Card
                                    key={el.key}
                                    className="group overflow-hidden border-border/80 transition hover:-translate-y-0.5 hover:shadow-md"
                                    data-test={`logo-element-${el.key}`}
                                >
                                    <div
                                        className={`h-1.5 w-full ${
                                            isGoldAccent
                                                ? 'bg-[#D97706]'
                                                : 'bg-[#0F294A]'
                                        }`}
                                    />
                                    <CardHeader className="pb-2">
                                        <div className="mb-2 flex items-center justify-between">
                                            <span
                                                className={`flex size-10 items-center justify-center rounded-xl ${
                                                    isGoldAccent
                                                        ? 'bg-amber-50 text-[#D97706] ring-1 ring-amber-300/60 dark:bg-amber-950/50 dark:text-amber-300'
                                                        : 'bg-slate-100 text-[#0F294A] ring-1 ring-slate-300/70 dark:bg-slate-800 dark:text-slate-100'
                                                }`}
                                            >
                                                <Icon className="size-5" />
                                            </span>
                                            <span className="font-mono text-xs font-bold text-muted-foreground">
                                                0{index + 1}
                                            </span>
                                        </div>
                                        <CardTitle className="font-sans text-base font-bold text-[#0F294A] dark:text-white">
                                            {el.title}
                                        </CardTitle>
                                        <CardDescription className="text-xs font-semibold text-[#D97706] dark:text-amber-400">
                                            {el.subtitle}
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent>
                                        <p className="text-sm leading-relaxed text-muted-foreground">
                                            {el.description}
                                        </p>
                                    </CardContent>
                                </Card>
                            );
                        })}
                    </div>
                </section>

                {/* 3. Filosofi 2 Warna Utama */}
                <section className="space-y-4" data-test="about-mayura-colors">
                    <div className="flex items-center gap-2">
                        <Palette className="size-5 text-[#D97706]" />
                        <div>
                            <h2 className="font-sans text-xl font-bold tracking-tight text-[#0F294A] sm:text-2xl dark:text-white">
                                Filosofi Sistem 2 Warna Utama
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                Komposisi minimalis dua warna menjaga konsistensi
                                visual di layar digital, TV ruang tunggu, hingga
                                dokumen cetak resmi.
                            </p>
                        </div>
                    </div>

                    <div className="grid gap-5 md:grid-cols-2">
                        {brandColors.map((color) => {
                            const isCopied = copiedHex === color.hex;
                            return (
                                <Card
                                    key={color.key}
                                    className="overflow-hidden border-border/80 shadow-xs"
                                    data-test={`brand-color-${color.key}`}
                                >
                                    <div
                                        className="flex h-28 items-end justify-between p-5 text-white"
                                        style={{ backgroundColor: color.hex }}
                                    >
                                        <div>
                                            <Badge className="mb-1.5 border-white/25 bg-white/15 font-mono text-xs text-white hover:bg-white/20">
                                                Proporsi {color.ratio}
                                            </Badge>
                                            <h3 className="font-sans text-xl font-extrabold tracking-tight">
                                                {color.name}
                                            </h3>
                                        </div>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="secondary"
                                            className="bg-white/95 font-mono text-xs font-bold text-slate-900 hover:bg-white"
                                            onClick={() =>
                                                void handleCopyHex(
                                                    color.hex,
                                                    color.name,
                                                )
                                            }
                                            data-test={`copy-hex-${color.key}`}
                                        >
                                            {isCopied ? (
                                                <Check className="mr-1.5 size-3.5 text-emerald-600" />
                                            ) : (
                                                <Copy className="mr-1.5 size-3.5" />
                                            )}
                                            {isCopied ? 'Tersalin' : color.hex}
                                        </Button>
                                    </div>
                                    <CardContent className="space-y-1.5 pt-4">
                                        <div className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                            {color.role} ·{' '}
                                            <span className="font-mono text-foreground">
                                                {color.hex}
                                            </span>
                                        </div>
                                        <p className="text-sm leading-relaxed text-muted-foreground">
                                            {color.meaning}
                                        </p>
                                    </CardContent>
                                </Card>
                            );
                        })}
                    </div>
                </section>

                {/* 4. Varian Resmi Logo */}
                <section className="space-y-4">
                    <div>
                        <h2 className="font-sans text-xl font-bold tracking-tight text-[#0F294A] dark:text-white">
                            Varian Penggunaan Resmi
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            Keempat varian komponen logo yang diterapkan secara
                            adaptif pada seluruh media aplikasi {appName}.
                        </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="flex flex-col items-center justify-between gap-3 rounded-xl border bg-white p-5 text-center">
                            <MayuraLogo variant="full" size="md" />
                            <div className="text-xs">
                                <div className="font-bold text-[#0F294A]">
                                    Full Logo
                                </div>
                                <div className="text-muted-foreground">
                                    Portal Publik, Login, PDF
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col items-center justify-between gap-3 rounded-xl border bg-white p-5 text-center">
                            <div className="flex h-16 items-center justify-center">
                                <MayuraLogo variant="mark" size="md" />
                            </div>
                            <div className="text-xs">
                                <div className="font-bold text-[#0F294A]">
                                    Emblem Mark
                                </div>
                                <div className="text-muted-foreground">
                                    Favicon, Ikon Kecil, Footer
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-[#0F294A] bg-[#0F294A] p-5 text-center text-white">
                            <div className="flex h-16 items-center justify-center">
                                <MayuraLogo variant="inverted" size="sm" />
                            </div>
                            <div className="text-xs">
                                <div className="font-bold text-white">
                                    Inverted (Latar Gelap)
                                </div>
                                <div className="text-slate-300">
                                    Sidebar Navy &amp; Header TV
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-dashed border-slate-400 bg-slate-50 p-5 text-center">
                            <div className="flex h-16 items-center justify-center">
                                <MayuraLogo variant="monochrome" size="sm" />
                            </div>
                            <div className="text-xs">
                                <div className="font-bold text-slate-900">
                                    Monochrome (1 Warna)
                                </div>
                                <div className="text-muted-foreground">
                                    Struk Thermal 58mm / 80mm
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 5. Panduan Singkat Penggunaan Logo (Do's & Don'ts) */}
                <section
                    className="space-y-4"
                    data-test="about-mayura-guidelines"
                >
                    <div className="flex items-center gap-2">
                        <ShieldCheck className="size-5 text-[#0F294A] dark:text-teal-300" />
                        <div>
                            <h2 className="font-sans text-xl font-bold tracking-tight text-[#0F294A] sm:text-2xl dark:text-white">
                                Panduan Penggunaan Logo (Do&apos;s &amp;
                                Don&apos;ts)
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                Menjaga kemurnian visual logo dan sifat netral
                                multi-satker pada seluruh satuan kerja BPS.
                            </p>
                        </div>
                    </div>

                    <div className="grid gap-5 md:grid-cols-2">
                        <Card className="border-emerald-300/70 bg-emerald-50/35 dark:border-emerald-900 dark:bg-emerald-950/20">
                            <CardHeader className="pb-2">
                                <CardTitle className="flex items-center gap-2 text-base text-emerald-800 dark:text-emerald-300">
                                    <CheckCircle2 className="size-5 text-emerald-600" />
                                    <span>Yang Dianjurkan (Do&apos;s)</span>
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <ul className="space-y-2.5 text-sm text-foreground">
                                    {dos.map((rule, idx) => (
                                        <li
                                            key={idx}
                                            className="flex items-start gap-2.5"
                                        >
                                            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                                            <span>{rule}</span>
                                        </li>
                                    ))}
                                </ul>
                            </CardContent>
                        </Card>

                        <Card className="border-rose-300/70 bg-rose-50/35 dark:border-rose-900 dark:bg-rose-950/20">
                            <CardHeader className="pb-2">
                                <CardTitle className="flex items-center gap-2 text-base text-rose-800 dark:text-rose-300">
                                    <XCircle className="size-5 text-rose-600" />
                                    <span>Yang Dilarang (Don&apos;ts)</span>
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <ul className="space-y-2.5 text-sm text-foreground">
                                    {donts.map((rule, idx) => (
                                        <li
                                            key={idx}
                                            className="flex items-start gap-2.5"
                                        >
                                            <XCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                                            <span>{rule}</span>
                                        </li>
                                    ))}
                                </ul>
                            </CardContent>
                        </Card>
                    </div>
                </section>
            </div>
        </PublicSatkerLayout>
    );
}
