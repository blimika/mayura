import { Globe } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

type CountryDialOption = {
    code: string;
    label: string;
    shortLabel: string;
    sample: string;
};

const COUNTRY_DIAL_OPTIONS: CountryDialOption[] = [
    {
        code: '+62',
        label: 'Indonesia (+62)',
        shortLabel: 'ID +62',
        sample: '081234567890 atau +6281234567890',
    },
    {
        code: '+60',
        label: 'Malaysia (+60)',
        shortLabel: 'MY +60',
        sample: '+60123456789',
    },
    {
        code: '+65',
        label: 'Singapura (+65)',
        shortLabel: 'SG +65',
        sample: '+6591234567',
    },
    {
        code: '+61',
        label: 'Australia (+61)',
        shortLabel: 'AU +61',
        sample: '+61412345678',
    },
    {
        code: '+81',
        label: 'Jepang (+81)',
        shortLabel: 'JP +81',
        sample: '+819012345678',
    },
    {
        code: '+82',
        label: 'Korea Selatan (+82)',
        shortLabel: 'KR +82',
        sample: '+821012345678',
    },
    {
        code: '+86',
        label: 'Tiongkok (+86)',
        shortLabel: 'CN +86',
        sample: '+8613800138000',
    },
    {
        code: '+66',
        label: 'Thailand (+66)',
        shortLabel: 'TH +66',
        sample: '+66812345678',
    },
    {
        code: '+63',
        label: 'Filipina (+63)',
        shortLabel: 'PH +63',
        sample: '+639171234567',
    },
    {
        code: '+84',
        label: 'Vietnam (+84)',
        shortLabel: 'VN +84',
        sample: '+84912345678',
    },
    {
        code: '+1',
        label: 'AS / Kanada (+1)',
        shortLabel: 'US +1',
        sample: '+14155552671',
    },
    {
        code: '+44',
        label: 'Inggris (+44)',
        shortLabel: 'UK +44',
        sample: '+447911123456',
    },
    {
        code: '+31',
        label: 'Belanda (+31)',
        shortLabel: 'NL +31',
        sample: '+31612345678',
    },
    {
        code: '+49',
        label: 'Jerman (+49)',
        shortLabel: 'DE +49',
        sample: '+4915112345678',
    },
    {
        code: '+33',
        label: 'Prancis (+33)',
        shortLabel: 'FR +33',
        sample: '+33612345678',
    },
    {
        code: '+91',
        label: 'India (+91)',
        shortLabel: 'IN +91',
        sample: '+919876543210',
    },
    {
        code: '+966',
        label: 'Arab Saudi (+966)',
        shortLabel: 'SA +966',
        sample: '+966501234567',
    },
    {
        code: '+971',
        label: 'UEA (+971)',
        shortLabel: 'AE +971',
        sample: '+971501234567',
    },
    {
        code: 'OTHER',
        label: 'Negara Lainnya (+...)',
        shortLabel: 'Lainnya +',
        sample: '+kode_negara nomor (contoh: +41791234567)',
    },
];

// Sort longest dial codes first so "+966" matches before "+9..."
const SORTED_PRESETS = COUNTRY_DIAL_OPTIONS.filter(
    (opt) => opt.code !== 'OTHER',
).sort((a, b) => b.code.length - a.code.length);

function detectSelectedCountry(value: string): string {
    const trimmed = value.trim();

    if (trimmed === '' || trimmed.startsWith('0')) {
        return '+62';
    }

    if (trimmed.startsWith('+')) {
        const compact = '+' + trimmed.slice(1).replace(/\D/g, '');
        for (const preset of SORTED_PRESETS) {
            if (compact.startsWith(preset.code)) {
                return preset.code;
            }
        }

        return 'OTHER';
    }

    const digits = trimmed.replace(/\D/g, '');
    if (digits.startsWith('62') || digits.startsWith('8')) {
        return '+62';
    }

    for (const preset of SORTED_PRESETS) {
        const codeDigits = preset.code.slice(1);
        if (digits.startsWith(codeDigits)) {
            return preset.code;
        }
    }

    return 'OTHER';
}

function stripExistingPrefix(value: string): string {
    const trimmed = value.trim();
    if (trimmed === '') {
        return '';
    }

    if (trimmed.startsWith('+')) {
        const compact = '+' + trimmed.slice(1).replace(/\D/g, '');
        for (const preset of SORTED_PRESETS) {
            if (compact.startsWith(preset.code)) {
                return compact.slice(preset.code.length);
            }
        }

        return compact.slice(1);
    }

    const digits = trimmed.replace(/\D/g, '');
    if (digits.startsWith('00')) {
        return digits.slice(2);
    }
    if (digits.startsWith('62')) {
        return digits.slice(2);
    }
    if (digits.startsWith('0')) {
        return digits.slice(1);
    }

    return digits;
}

type Props = {
    id?: string;
    value: string;
    onChange: (value: string) => void;
    required?: boolean;
    autoFocus?: boolean;
    inputClassName?: string;
    selectClassName?: string;
    dataTest?: string;
};

export function WhatsAppPhoneInput({
    id,
    value,
    onChange,
    required = false,
    autoFocus = false,
    inputClassName,
    selectClassName,
    dataTest,
}: Props) {
    const selectedCode = detectSelectedCountry(value);
    const activeOption =
        COUNTRY_DIAL_OPTIONS.find((opt) => opt.code === selectedCode) ??
        COUNTRY_DIAL_OPTIONS[0];

    const handleCountrySelect = (nextCode: string) => {
        const localPart = stripExistingPrefix(value);

        if (nextCode === 'OTHER') {
            onChange(localPart !== '' ? `+${localPart}` : '+');
            return;
        }

        if (nextCode === '+62') {
            onChange(localPart !== '' ? `0${localPart}` : '');
            return;
        }

        onChange(`${nextCode}${localPart}`);
    };

    return (
        <div className="flex flex-1 gap-2">
            <Select value={selectedCode} onValueChange={handleCountrySelect}>
                <SelectTrigger
                    aria-label="Pilih kode negara WhatsApp"
                    className={cn(
                        'w-[126px] shrink-0 bg-card font-mono text-xs sm:w-[138px]',
                        selectClassName,
                    )}
                >
                    <Globe className="mr-1 size-3.5 shrink-0 text-mayura-teal" />
                    <SelectValue>{activeOption.shortLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                    {COUNTRY_DIAL_OPTIONS.map((opt) => (
                        <SelectItem key={opt.code} value={opt.code}>
                            {opt.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>

            <Input
                id={id}
                type="tel"
                inputMode="tel"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={activeOption.sample}
                autoFocus={autoFocus}
                required={required}
                className={cn('flex-1 bg-card font-mono', inputClassName)}
                data-test={dataTest}
            />
        </div>
    );
}
