import { Building2, Star, UserCheck } from 'lucide-react';
import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';

export const FEEDBACK_RATING_LABELS: Record<number, string> = {
    1: 'Sangat Kurang',
    2: 'Kurang Memuaskan',
    3: 'Cukup Baik',
    4: 'Memuaskan',
    5: 'Sangat Memuaskan',
};

type Props = {
    staffRating: number;
    facilityRating: number;
    onStaffRatingChange: (value: number) => void;
    onFacilityRatingChange: (value: number) => void;
    staffError?: string;
    facilityError?: string;
    compact?: boolean;
};

export function DualFeedbackRatingFields({
    staffRating,
    facilityRating,
    onStaffRatingChange,
    onFacilityRatingChange,
    staffError,
    facilityError,
    compact = false,
}: Props) {
    const sections = [
        {
            key: 'staff',
            title: '1. Beri Nilai Petugas Kami *',
            description:
                'Keramahan, kecepatan respon, kejelasan informasi, dan ketepatan pelayanan petugas kami.',
            icon: UserCheck,
            value: staffRating,
            onChange: onStaffRatingChange,
            error: staffError,
            dataTestPrefix: 'staff-star-btn',
            ariaGroupLabel: 'Penilaian Petugas Kami',
        },
        {
            key: 'facility',
            title: '2. Beri Nilai Sarana dan Prasarana Kami *',
            description:
                'Kenyamanan ruang layanan, kebersihan, fasilitas tunggu, serta kesiapan perangkat layanan.',
            icon: Building2,
            value: facilityRating,
            onChange: onFacilityRatingChange,
            error: facilityError,
            dataTestPrefix: 'facility-star-btn',
            ariaGroupLabel: 'Penilaian Sarana dan Prasarana Kami',
        },
    ];

    const average = ((staffRating + facilityRating) / 2).toFixed(1);

    return (
        <div className="space-y-4">
            {sections.map((section) => {
                const Icon = section.icon;
                return (
                    <div
                        key={section.key}
                        className="space-y-2.5 rounded-xl border bg-muted/25 p-4"
                        data-test={`rating-section-${section.key}`}
                    >
                        <div className="space-y-0.5">
                            <Label className="flex items-center gap-2 text-sm font-semibold text-mayura-navy dark:text-white">
                                <Icon className="size-4 text-mayura-teal" />
                                <span>{section.title}</span>
                            </Label>
                            <p className="text-xs text-muted-foreground">
                                {section.description}
                            </p>
                        </div>

                        <div
                            className="flex flex-wrap items-center gap-2"
                            role="radiogroup"
                            aria-label={section.ariaGroupLabel}
                        >
                            {[1, 2, 3, 4, 5].map((star) => {
                                const active = section.value >= star;
                                return (
                                    <button
                                        key={star}
                                        type="button"
                                        onClick={() => section.onChange(star)}
                                        aria-label={`${section.ariaGroupLabel}: ${star} Bintang`}
                                        className={`flex items-center gap-1 rounded-lg border font-medium transition-colors ${
                                            compact
                                                ? 'min-h-[42px] px-3 py-1.5 text-sm'
                                                : 'min-h-[46px] px-3.5 py-2 text-sm'
                                        } ${
                                            active
                                                ? 'border-amber-400 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                                                : 'border-border bg-card text-muted-foreground hover:bg-muted'
                                        }`}
                                        data-test={`${section.dataTestPrefix}-${star}`}
                                    >
                                        <Star
                                            className={`size-5 ${
                                                active
                                                    ? 'fill-amber-400 text-amber-500'
                                                    : 'text-muted-foreground'
                                            }`}
                                        />
                                        <span className="font-mono">
                                            {star}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                            Pilihan Anda:{' '}
                            {FEEDBACK_RATING_LABELS[section.value] ?? ''} (
                            {section.value} / 5)
                        </p>
                        <InputError message={section.error} />
                    </div>
                );
            })}

            <div className="flex items-center justify-between rounded-lg border border-mayura-teal/30 bg-teal-50/40 px-4 py-2.5 text-xs dark:bg-teal-950/20">
                <span className="font-medium text-muted-foreground">
                    Rata-rata Skor Kepuasan Anda
                </span>
                <span className="font-mono text-sm font-bold text-mayura-navy dark:text-teal-300">
                    {average} / 5.0
                </span>
            </div>
        </div>
    );
}
