import { usePage } from '@inertiajs/react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

export type MayuraLogoVariant = 'full' | 'mark' | 'inverted' | 'monochrome';
export type MayuraLogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type MayuraLogoLayout = 'vertical' | 'horizontal';

type MayuraLogoProps = {
    variant?: MayuraLogoVariant;
    size?: MayuraLogoSize;
    layout?: MayuraLogoLayout;
    showWordmark?: boolean;
    className?: string;
    alt?: string;
};

const MARK_SIZE_CLASSES: Record<MayuraLogoSize, string> = {
    xs: 'h-6 w-auto',
    sm: 'h-8 w-auto',
    md: 'h-10 w-auto',
    lg: 'h-16 w-auto',
    xl: 'h-28 w-auto',
};

const FULL_PNG_SIZE_CLASSES: Record<MayuraLogoSize, string> = {
    xs: 'h-8 w-auto',
    sm: 'h-12 w-auto',
    md: 'h-16 w-auto',
    lg: 'h-24 w-auto',
    xl: 'h-40 w-auto',
};

const WORDMARK_SIZE_CLASSES: Record<MayuraLogoSize, string> = {
    xs: 'text-[10px] tracking-[0.22em]',
    sm: 'text-xs tracking-[0.24em]',
    md: 'text-sm tracking-[0.26em]',
    lg: 'text-xl tracking-[0.28em]',
    xl: 'text-3xl tracking-[0.3em]',
};

/**
 * Precision 2-color inline SVG of the official MAYURA emblem:
 * Bale Kembang tiered roofs (1744) + arched portal + 6 stepped bar-chart pillars + single water wave.
 * Neutral multi-satker design (never contains Satker name or code).
 */
export function MayuraEmblemSvg({
    variant = 'full',
    className,
}: {
    variant?: MayuraLogoVariant;
    className?: string;
}) {
    const primary =
        variant === 'inverted'
            ? '#FFFFFF'
            : variant === 'monochrome'
              ? 'currentColor'
              : '#0F294A';
    const accent =
        variant === 'inverted'
            ? '#F59E0B'
            : variant === 'monochrome'
              ? 'currentColor'
              : '#D97706';

    return (
        <svg
            viewBox="0 0 120 104"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={className}
            aria-hidden="true"
        >
            {/* 1. Puncak Mustaka Bale Kembang */}
            <path
                d="M60 7 C55.5 13.5 50 16.5 44 17.5 L44 20 L76 20 L76 17.5 C70 16.5 64.5 13.5 60 7 Z"
                fill={primary}
            />

            {/* 2. Atap Bertingkat Dua Bale Kembang */}
            <path
                d="M44 23 L76 23 C81.5 27.5 87 29.5 92 28.2 C90 32.2 86.2 34 81.5 34 L38.5 34 C33.8 34 30 32.2 28 28.2 C33 29.5 38.5 27.5 44 23 Z"
                fill={accent}
            />
            <path
                d="M35 37 L85 37 C91.5 42 98 44 104 42.2 C101.2 46.8 97 48.5 91.5 48.5 L28.5 48.5 C23 48.5 18.8 46.8 16 42.2 C22 44 28.5 42 35 37 Z"
                fill={accent}
            />

            {/* 3. Enam Pilar Grafik Batang Statistik (3 Kiri, 3 Kanan) */}
            <rect x="17" y="69" width="6.5" height="17" rx="0.6" fill={primary} />
            <rect x="27" y="60" width="6.5" height="24" rx="0.6" fill={accent} />
            <rect x="37" y="51" width="6.5" height="33" rx="0.6" fill={primary} />

            <rect x="76.5" y="51" width="6.5" height="37" rx="0.6" fill={primary} />
            <rect x="86.5" y="60" width="6.5" height="28.5" rx="0.6" fill={accent} />
            <rect x="96.5" y="69" width="6.5" height="18.5" rx="0.6" fill={primary} />

            {/* 4. Gerbang Portal Melengkung Simetris (Satu Pintu) */}
            <path d="M47 51 L54 51 C50.8 53 48.5 55.6 47 59 Z" fill={primary} />
            <path d="M73 51 L66 51 C69.2 53 71.5 55.6 73 59 Z" fill={accent} />
            <path
                d="M47 84.5 L47 64 C47 55.8 52.8 51 60 51 L60 57 C55.8 57 53 60.2 53 64.5 L53 84.5 Z"
                fill={accent}
            />
            <path
                d="M60 51 C67.2 51 73 55.8 73 64 L73 88 L67 88 L67 64.5 C67 60.2 64.2 57 60 57 Z"
                fill={primary}
            />

            {/* 5. Satu Garis Gelombang Air Landai */}
            <path
                d="M9 95.5 C27 85.5 44 86.2 62 92 C78.5 97.4 95.5 97.2 112 88.8 C98.5 100.5 78.5 102.2 58 96.4 C41 91.5 24.5 90.5 9 95.5 Z"
                fill={primary}
            />
        </svg>
    );
}

export function MayuraLogo({
    variant = 'full',
    size = 'md',
    layout = 'vertical',
    showWordmark,
    className,
    alt = 'Logo MAYURA',
}: MayuraLogoProps) {
    const { mayura } = usePage().props;
    const [imgFailed, setImgFailed] = useState(false);

    const appName = (mayura?.name || 'MAYURA').toUpperCase();
    const logoUrl = mayura?.logo_url ?? null;
    const shouldShowWordmark = showWordmark ?? variant !== 'mark';

    // Use official PNG for standard full vertical variant when available
    const useOfficialPng =
        variant === 'full' &&
        layout === 'vertical' &&
        shouldShowWordmark &&
        Boolean(logoUrl) &&
        !imgFailed;

    if (useOfficialPng && logoUrl) {
        return (
            <img
                src={logoUrl}
                alt={alt}
                onError={() => setImgFailed(true)}
                className={cn(
                    'object-contain select-none',
                    FULL_PNG_SIZE_CLASSES[size],
                    className,
                )}
                data-test={`mayura-logo-${variant}`}
            />
        );
    }

    const wordmarkColorClass =
        variant === 'inverted'
            ? 'text-white'
            : variant === 'monochrome'
              ? 'text-[#0F294A] print:text-black'
              : 'text-[#0F294A] dark:text-white';

    return (
        <span
            className={cn(
                'inline-flex items-center select-none',
                layout === 'vertical' ? 'flex-col gap-1.5' : 'flex-row gap-2.5',
                variant === 'monochrome' && 'text-[#0F294A] print:text-black',
                className,
            )}
            role="img"
            aria-label={alt}
            data-test={`mayura-logo-${variant}`}
        >
            <MayuraEmblemSvg
                variant={variant}
                className={cn('shrink-0', MARK_SIZE_CLASSES[size])}
            />
            {shouldShowWordmark && (
                <span
                    className={cn(
                        'font-sans leading-none font-extrabold uppercase',
                        WORDMARK_SIZE_CLASSES[size],
                        wordmarkColorClass,
                    )}
                >
                    {appName}
                </span>
            )}
        </span>
    );
}

export default MayuraLogo;
