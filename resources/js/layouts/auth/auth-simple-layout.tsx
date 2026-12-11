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
        <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background p-6 md:p-10">
            <div className="w-full max-w-md">
                <div className="flex flex-col gap-6">
                    <div className="flex flex-col items-center gap-4">
                        <div
                            className="w-full overflow-hidden rounded-2xl border border-mayura-navy/15 bg-card shadow-sm"
                            data-test="auth-mayura-branding"
                        >
                            <div className="h-1.5 w-full bg-gradient-to-r from-[#0F294A] via-[#0D9488] to-[#D97706]" />
                            <div className="flex flex-col items-center bg-white px-5 pt-5 pb-4 text-center">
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
                            <div className="bg-[#0F294A] px-5 py-3 text-center text-white">
                                <p className="font-sans text-xs font-medium text-teal-200">
                                    {appAcronym}
                                </p>
                                <p className="mt-1 font-sans text-[11px] font-semibold text-amber-300 italic">
                                    &ldquo;{appSlogan}&rdquo;
                                </p>
                            </div>
                        </div>

                        <div className="space-y-1.5 text-center">
                            <h1 className="text-xl font-semibold tracking-tight">
                                {title}
                            </h1>
                            <p className="text-center text-sm text-muted-foreground">
                                {description}
                            </p>
                        </div>
                    </div>
                    {children}
                </div>
            </div>
        </div>
    );
}
