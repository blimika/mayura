import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

type Props = {
    id?: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    required?: boolean;
    autoFocus?: boolean;
    inputClassName?: string;
    dataTest?: string;
};

export function WhatsAppPhoneInput({
    id,
    value,
    onChange,
    placeholder = '081234567890 atau +6591234567 / +14155552671',
    required = false,
    autoFocus = false,
    inputClassName,
    dataTest,
}: Props) {
    return (
        <Input
            id={id}
            type="tel"
            inputMode="tel"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            autoFocus={autoFocus}
            required={required}
            className={cn('flex-1 bg-card font-mono', inputClassName)}
            data-test={dataTest}
        />
    );
}
