import { Link, usePage } from '@inertiajs/react';
import { MayuraLogo } from '@/components/MayuraLogo';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    const { mayura, name } = usePage().props;
    const appName = mayura?.name || name || 'MAYURA';
    const appAcronym =
        mayura?.acronym ||
        'Manajemen Akses Yang Unggul, Ramah, dan Akuntabel';
    const appSlogan =
        mayura?.slogan || 'Satu Pintu untuk Semua Layanan dan Kunjungan';

    return (
        <div className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-slate-100 via-white to-teal-50/60 p-5 md:p-10 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
            <div className="pointer-events-none absolute -top-24 -left-24 size-72 rounded-full bg-mayura-teal/10 blur-3xl" />
            <div className="pointer-events-none absolute -right-24 -bottom-24 size-72 rounded-full bg-mayura-gold/10 blur-3xl" />

            <div className="relative z-10 w-full max-w-md">
                <div className="overflow-hidden rounded-2xl border border-mayura-navy/15 bg-card shadow-lg shadow-mayura-navy/5">
                    <div
                        className="w-full"
                        data-test="auth-mayura-branding"
                    >
                        <div className="h-1.5 w-full bg-gradient-to-r from-[#0F294A] via-[#0D9488] to-[#D97706]" />
                        <div className="flex flex-col items-center bg-white px-6 pt-6 pb-4 text-center">
                            <Link
                                href={home()}
                                className="inline-flex flex-col items-center transition hover:opacity-90"
                            >
                                <MayuraLogo
                                    variant="full"
                                    size="lg"
                                    alt={`Logo ${appName}`}
                                />
                                <span className="sr-only">{title}</span>
                            </Link>
                        </div>
                        <div className="bg-[#0F294A] px-6 py-3 text-center text-white">
                            <p className="font-sans text-xs font-medium text-teal-200">
                                {appAcronym}
                            </p>
                            <p className="mt-0.5 font-sans text-[11px] font-semibold text-amber-300 italic">
                                &ldquo;{appSlogan}&rdquo;
                            </p>
                        </div>
                    </div>

                    <div className="space-y-5 p-6">
                        <div className="space-y-1 text-center">
                            <h1 className="text-xl font-bold tracking-tight text-mayura-navy dark:text-white">
                                {title}
                            </h1>
                            <p className="text-center text-sm text-muted-foreground">
                                {description}
                            </p>
                        </div>
                        {children}
                    </div>
                </div>
            </div>
        </div>
    );
}
