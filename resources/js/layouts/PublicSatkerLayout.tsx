import { Link, usePage } from '@inertiajs/react';
import {
    BookOpenCheck,
    Info,
    Mail,
    MapPin,
    MessageSquareHeart,
    Phone,
    Search,
    Ticket,
} from 'lucide-react';
import { MayuraLogo } from '@/components/MayuraLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { home, login } from '@/routes';
import { show as publicAboutShow } from '@/routes/public/about';
import { create as createPublicFeedback } from '@/routes/public/feedback';
import { create as createGuestbook } from '@/routes/public/guestbook';
import { create as createPublicRequest } from '@/routes/public/requests';
import { index as publicTrackingIndex } from '@/routes/public/tracking';
import type { PublicSatkerInfo } from '@/types';

type PublicSatkerLayoutProps = {
    satker: PublicSatkerInfo;
    subtitle?: string;
    children: React.ReactNode;
};

export function PublicSatkerLayout({
    satker,
    subtitle = 'E-Buku Tamu & Layanan Terpadu',
    children,
}: PublicSatkerLayoutProps) {
    const { url, props } = usePage();
    const mayura = props.mayura;
    const appName = mayura?.name || props.name || 'MAYURA';
    const appAcronym =
        mayura?.acronym ||
        'Manajemen Akses Yang Unggul, Ramah, dan Akuntabel';
    const appSlogan =
        mayura?.slogan || 'Satu Pintu untuk Semua Layanan dan Kunjungan';

    const isActive = (segment: string) =>
        url.includes(`/${satker.slug}/${segment}`);

    return (
        <div className="flex min-h-screen flex-col bg-background text-foreground print:min-h-0 print:bg-white">
            {/* BPS x Mayura Heritage Top Bar */}
            <div className="h-1.5 w-full bg-gradient-to-r from-mayura-navy via-mayura-teal to-mayura-gold print:hidden" />

            <header className="border-b bg-mayura-navy text-white shadow-sm print:hidden">
                <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-4 sm:px-6">
                    <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                        <div className="flex items-start gap-3.5">
                            <Link
                                href={publicAboutShow(satker.slug)}
                                title={`Tentang & Filosofi ${appName}`}
                                className="flex size-13 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 p-1.5 shadow-xs transition hover:bg-white/15"
                            >
                                <MayuraLogo
                                    variant="inverted"
                                    size="md"
                                    showWordmark={false}
                                    alt={`Logo ${appName}`}
                                />
                            </Link>
                            <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-sans text-base font-bold tracking-tight text-white sm:text-lg">
                                        {satker.name}
                                    </span>
                                    <Badge className="border-mayura-gold/40 bg-mayura-gold/20 font-mono text-xs font-semibold text-amber-200 hover:bg-mayura-gold/25">
                                        BPS {satker.code}
                                    </Badge>
                                    <span className="hidden text-white/30 sm:inline">
                                        |
                                    </span>
                                    <Badge className="border-teal-300/35 bg-mayura-teal/25 font-sans text-xs font-bold tracking-wide text-teal-100 hover:bg-mayura-teal/30">
                                        {appName}
                                    </Badge>
                                </div>
                                <p className="font-sans text-xs font-medium text-teal-200">
                                    <span className="font-bold text-white">
                                        {appName}
                                    </span>{' '}
                                    — {appAcronym}
                                </p>
                                <p className="font-sans text-[11px] font-semibold tracking-wide text-amber-200/95">
                                    &ldquo;{appSlogan}&rdquo;
                                    <span className="ml-2 font-normal text-slate-300">
                                        · {subtitle}
                                    </span>
                                </p>
                                <p className="hidden items-center gap-1.5 text-[11px] text-slate-300 sm:flex">
                                    <MapPin className="size-3 shrink-0 text-mayura-gold" />
                                    <span className="line-clamp-1">
                                        {satker.address}
                                    </span>
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                size="sm"
                                className="min-h-10 bg-mayura-teal text-white hover:bg-teal-600"
                                asChild
                            >
                                <Link href={publicTrackingIndex(satker.slug)}>
                                    <Search className="mr-1.5 size-4" />
                                    Lacak Tiket
                                </Link>
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                className="min-h-10 border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                                asChild
                            >
                                <Link href={login()}>Portal Pegawai</Link>
                            </Button>
                        </div>
                    </div>

                    {/* Portal Navigation Strip */}
                    <nav className="flex flex-wrap items-center gap-1.5 border-t border-white/15 pt-3">
                        <Link
                            href={createGuestbook(satker.slug)}
                            className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                                isActive('buku-tamu')
                                    ? 'bg-white text-mayura-navy shadow-xs'
                                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                            }`}
                        >
                            <BookOpenCheck className="size-3.5" />
                            <span>Buku Tamu</span>
                        </Link>

                        <Link
                            href={createPublicRequest(satker.slug)}
                            className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                                isActive('permintaan')
                                    ? 'bg-white text-mayura-navy shadow-xs'
                                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                            }`}
                        >
                            <Ticket className="size-3.5" />
                            <span>Permintaan Layanan</span>
                        </Link>

                        <Link
                            href={publicTrackingIndex(satker.slug)}
                            className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                                isActive('lacak')
                                    ? 'bg-white text-mayura-navy shadow-xs'
                                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                            }`}
                        >
                            <Search className="size-3.5" />
                            <span>Lacak Tiket</span>
                        </Link>

                        <Link
                            href={createPublicFeedback(satker.slug)}
                            className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                                isActive('survei')
                                    ? 'bg-white text-mayura-navy shadow-xs'
                                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                            }`}
                        >
                            <MessageSquareHeart className="size-3.5" />
                            <span>Survei Kepuasan</span>
                        </Link>

                        <Link
                            href={home()}
                            className="ml-auto inline-flex min-h-10 items-center rounded-lg px-3 py-1.5 text-xs text-slate-300 transition hover:bg-white/10 hover:text-white"
                        >
                            Beranda
                        </Link>
                    </nav>
                </div>
            </header>

            <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8 print:max-w-full print:p-0">
                {children}
            </main>

            <footer className="border-t bg-card py-5 text-xs text-muted-foreground print:hidden">
                <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 sm:px-6">
                    <div className="flex flex-col justify-between gap-2 border-b border-border/60 pb-3 sm:flex-row sm:items-center">
                        <div className="flex items-center gap-2.5 font-sans">
                            <MayuraLogo
                                variant="mark"
                                size="sm"
                                alt={`Logo ${appName}`}
                            />
                            <div>
                                <span className="font-bold tracking-tight text-mayura-navy dark:text-white">
                                    {appName}
                                </span>
                                <span className="mx-1.5 text-muted-foreground/60">
                                    —
                                </span>
                                <span className="font-medium text-foreground/85">
                                    {appAcronym}
                                </span>
                                <p className="font-sans text-xs font-semibold text-mayura-teal dark:text-teal-300">
                                    &ldquo;{appSlogan}&rdquo;
                                </p>
                            </div>
                        </div>
                        <Link
                            href={publicAboutShow(satker.slug)}
                            className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold text-mayura-navy transition hover:text-mayura-teal hover:underline dark:text-teal-300"
                            data-test="footer-about-mayura-link"
                        >
                            <Info className="size-3.5 text-mayura-gold" />
                            <span>Tentang &amp; Filosofi {appName}</span>
                        </Link>
                    </div>
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                        <div className="flex items-center gap-1.5">
                            <MapPin className="size-3.5 shrink-0 text-mayura-teal" />
                            <span>{satker.address}</span>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-4">
                            {satker.email && (
                                <span className="flex items-center gap-1.5">
                                    <Mail className="size-3.5 text-mayura-teal" />
                                    <span>{satker.email}</span>
                                </span>
                            )}
                            <span className="flex items-center gap-1.5 font-mono">
                                <Phone className="size-3.5 text-mayura-gold" />
                                <span>{satker.phone}</span>
                            </span>
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    );
}

export default PublicSatkerLayout;
