import { ListChecks } from 'lucide-react';
import InputError from '@/components/input-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { ReceiptCustomAnswer, ServiceCustomField } from '@/types';

type CustomFieldsRendererProps = {
    serviceName?: string;
    fields?: ServiceCustomField[] | null;
    values: Record<string, string>;
    onChange: (key: string, value: string) => void;
    errors?: Record<string, string | undefined>;
    idPrefix?: string;
    kiosk?: boolean;
};

export function formatCustomAnswersForDisplay(
    customAnswers?: Record<string, string> | null,
    schema?: ServiceCustomField[] | null,
): ReceiptCustomAnswer[] {
    if (!customAnswers) {
        return [];
    }

    const labelMap = new Map<string, string>();
    for (const field of schema ?? []) {
        labelMap.set(field.key, field.label);
    }

    return Object.entries(customAnswers)
        .filter(([, value]) => typeof value === 'string' && value.trim() !== '')
        .map(([key, value]) => ({
            key,
            label:
                labelMap.get(key) ??
                key
                    .replaceAll('_', ' ')
                    .replace(/\b\w/g, (char) => char.toUpperCase()),
            value: value.trim(),
        }));
}

export function CustomFieldsRenderer({
    serviceName,
    fields,
    values,
    onChange,
    errors = {},
    idPrefix = 'cf',
    kiosk = false,
}: CustomFieldsRendererProps) {
    if (!fields || fields.length === 0) {
        return null;
    }

    const controlSizeClass = kiosk
        ? 'min-h-[52px] bg-card text-base'
        : 'bg-card text-sm';

    return (
        <div
            className="space-y-4 rounded-xl border border-mayura-teal/35 bg-teal-50/45 p-4 sm:p-5 dark:bg-teal-950/20"
            data-test="custom-fields-section"
        >
            <div className="flex items-center gap-2 text-sm font-semibold text-mayura-navy dark:text-teal-200">
                <ListChecks className="size-4 text-mayura-teal" />
                <span>
                    Detail Khusus Layanan
                    {serviceName ? `: ${serviceName}` : ''}
                </span>
            </div>

            <div className="grid gap-4">
                {fields.map((field) => {
                    const inputId = `${idPrefix}-${field.key}`;
                    const value = values[field.key] ?? '';
                    const errorMsg = errors[`custom_answers.${field.key}`];

                    return (
                        <div key={field.key} className="grid gap-2">
                            <Label
                                htmlFor={inputId}
                                className="text-sm font-medium"
                            >
                                {field.label}
                                {field.required ? ' *' : ''}
                            </Label>

                            {field.type === 'textarea' ? (
                                <textarea
                                    id={inputId}
                                    rows={kiosk ? 3 : 2}
                                    required={field.required}
                                    value={value}
                                    onChange={(e) =>
                                        onChange(field.key, e.target.value)
                                    }
                                    placeholder={`Isi ${field.label.toLowerCase()}...`}
                                    className={
                                        kiosk
                                            ? 'flex min-h-[96px] w-full rounded-xl border border-input bg-card px-4 py-3 text-base shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none'
                                            : 'flex w-full rounded-md border border-input bg-card px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none'
                                    }
                                    data-test={`custom-field-${field.key}`}
                                />
                            ) : field.type === 'select' ? (
                                <Select
                                    value={value || '__empty__'}
                                    onValueChange={(nextValue) =>
                                        onChange(
                                            field.key,
                                            nextValue === '__empty__'
                                                ? ''
                                                : nextValue,
                                        )
                                    }
                                >
                                    <SelectTrigger
                                        id={inputId}
                                        className={controlSizeClass}
                                        data-test={`custom-field-${field.key}`}
                                    >
                                        <SelectValue
                                            placeholder={`Pilih ${field.label.toLowerCase()}`}
                                        />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="__empty__">
                                            Pilih salah satu
                                        </SelectItem>
                                        {field.options.map((opt) => (
                                            <SelectItem key={opt} value={opt}>
                                                {opt}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            ) : (
                                <Input
                                    id={inputId}
                                    value={value}
                                    required={field.required}
                                    onChange={(e) =>
                                        onChange(field.key, e.target.value)
                                    }
                                    placeholder={`Masukkan ${field.label.toLowerCase()}...`}
                                    className={controlSizeClass}
                                    data-test={`custom-field-${field.key}`}
                                />
                            )}

                            <InputError message={errorMsg} />
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
