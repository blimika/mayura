import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { ServiceCustomField, ServiceCustomFieldType } from '@/types';

type Props = {
    fields: ServiceCustomField[];
    onChange: (nextFields: ServiceCustomField[]) => void;
    errors?: Record<string, string | undefined>;
};

const toSnakeKey = (text: string): string =>
    text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 60);

export function ServiceCustomFieldBuilder({
    fields,
    onChange,
    errors = {},
}: Props) {
    const addField = () => {
        onChange([
            ...fields,
            {
                key: '',
                label: '',
                type: 'text',
                options: [],
                required: false,
            },
        ]);
    };

    const updateField = (index: number, patch: Partial<ServiceCustomField>) => {
        onChange(
            fields.map((item, idx) =>
                idx === index ? { ...item, ...patch } : item,
            ),
        );
    };

    const moveField = (index: number, direction: -1 | 1) => {
        const target = index + direction;
        if (target < 0 || target >= fields.length) {
            return;
        }
        const next = [...fields];
        const [moved] = next.splice(index, 1);
        next.splice(target, 0, moved);
        onChange(next);
    };

    const removeField = (index: number) => {
        onChange(fields.filter((_, idx) => idx !== index));
    };

    return (
        <div className="space-y-3 rounded-xl border bg-muted/25 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <div className="text-sm font-semibold text-mayura-navy dark:text-white">
                        Builder Pertanyaan Custom Layanan
                    </div>
                    <p className="text-xs text-muted-foreground">
                        Atur formulir dinamis yang muncul saat pengunjung
                        memilih layanan ini di Buku Tamu.
                    </p>
                </div>
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={addField}
                    data-test="add-custom-field-btn"
                >
                    <Plus className="mr-1 size-3.5" />
                    Tambah Pertanyaan
                </Button>
            </div>

            <InputError message={errors.custom_fields} />

            {fields.length === 0 ? (
                <div className="rounded-lg border border-dashed bg-card px-4 py-5 text-center text-xs text-muted-foreground">
                    Belum ada pertanyaan custom. Klik{' '}
                    <strong>Tambah Pertanyaan</strong> untuk menambahkan kolom
                    isian dinamis (text, textarea, atau select).
                </div>
            ) : (
                <div className="space-y-3">
                    {fields.map((field, idx) => (
                        <div
                            key={idx}
                            className="space-y-3 rounded-lg border bg-card p-3.5 shadow-xs"
                            data-test={`builder-field-${idx}`}
                        >
                            <div className="flex items-center justify-between gap-2 border-b pb-2">
                                <div className="flex items-center gap-2">
                                    <Badge
                                        variant="secondary"
                                        className="font-mono text-[11px]"
                                    >
                                        #{idx + 1}
                                    </Badge>
                                    <span className="text-xs font-medium text-muted-foreground">
                                        {field.label || 'Pertanyaan Baru'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-1">
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        className="size-7"
                                        disabled={idx === 0}
                                        onClick={() => moveField(idx, -1)}
                                        title="Geser Naik"
                                    >
                                        <ArrowUp className="size-3.5" />
                                    </Button>
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        className="size-7"
                                        disabled={idx === fields.length - 1}
                                        onClick={() => moveField(idx, 1)}
                                        title="Geser Turun"
                                    >
                                        <ArrowDown className="size-3.5" />
                                    </Button>
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        className="size-7 text-destructive hover:text-destructive"
                                        onClick={() => removeField(idx)}
                                        title="Hapus Pertanyaan"
                                    >
                                        <Trash2 className="size-3.5" />
                                    </Button>
                                </div>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="grid gap-1.5">
                                    <Label
                                        htmlFor={`cf-label-${idx}`}
                                        className="text-xs"
                                    >
                                        Label Pertanyaan *
                                    </Label>
                                    <Input
                                        id={`cf-label-${idx}`}
                                        value={field.label}
                                        onChange={(e) => {
                                            const nextLabel = e.target.value;
                                            const autoKey =
                                                field.key === '' ||
                                                field.key ===
                                                    toSnakeKey(field.label)
                                                    ? toSnakeKey(nextLabel)
                                                    : field.key;
                                            updateField(idx, {
                                                label: nextLabel,
                                                key: autoKey,
                                            });
                                        }}
                                        placeholder="Judul Publikasi yang Dicari"
                                        required
                                    />
                                    <InputError
                                        message={
                                            errors[`custom_fields.${idx}.label`]
                                        }
                                    />
                                </div>

                                <div className="grid gap-1.5">
                                    <Label
                                        htmlFor={`cf-key-${idx}`}
                                        className="text-xs"
                                    >
                                        Key JSON (snake_case) *
                                    </Label>
                                    <Input
                                        id={`cf-key-${idx}`}
                                        value={field.key}
                                        onChange={(e) =>
                                            updateField(idx, {
                                                key: toSnakeKey(e.target.value),
                                            })
                                        }
                                        placeholder="judul_publikasi"
                                        className="font-mono text-xs"
                                        required
                                    />
                                    <InputError
                                        message={
                                            errors[`custom_fields.${idx}.key`]
                                        }
                                    />
                                </div>
                            </div>

                            <div className="grid items-end gap-3 sm:grid-cols-2">
                                <div className="grid gap-1.5">
                                    <Label
                                        htmlFor={`cf-type-${idx}`}
                                        className="text-xs"
                                    >
                                        Tipe Input
                                    </Label>
                                    <Select
                                        value={field.type}
                                        onValueChange={(value) => {
                                            const nextType =
                                                value as ServiceCustomFieldType;
                                            updateField(idx, {
                                                type: nextType,
                                                options:
                                                    nextType === 'select'
                                                        ? field.options.length >
                                                          0
                                                            ? field.options
                                                            : ['Opsi 1']
                                                        : [],
                                            });
                                        }}
                                    >
                                        <SelectTrigger id={`cf-type-${idx}`}>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="text">
                                                Teks Singkat (text)
                                            </SelectItem>
                                            <SelectItem value="textarea">
                                                Paragraf Panjang (textarea)
                                            </SelectItem>
                                            <SelectItem value="select">
                                                Pilihan Dropdown (select)
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <InputError
                                        message={
                                            errors[`custom_fields.${idx}.type`]
                                        }
                                    />
                                </div>

                                <div className="flex h-9 items-center space-x-2">
                                    <Checkbox
                                        id={`cf-req-${idx}`}
                                        checked={field.required}
                                        onCheckedChange={(checked) =>
                                            updateField(idx, {
                                                required: checked === true,
                                            })
                                        }
                                    />
                                    <Label
                                        htmlFor={`cf-req-${idx}`}
                                        className="text-xs"
                                    >
                                        Wajib diisi pengunjung
                                    </Label>
                                </div>
                            </div>

                            {field.type === 'select' && (
                                <div className="space-y-2 rounded-md border bg-muted/30 p-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <Label className="text-xs font-medium">
                                            Daftar Opsi Pilihan
                                        </Label>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            className="h-7 px-2 text-xs"
                                            onClick={() =>
                                                updateField(idx, {
                                                    options: [
                                                        ...field.options,
                                                        '',
                                                    ],
                                                })
                                            }
                                        >
                                            <Plus className="mr-1 size-3" />
                                            Tambah Opsi
                                        </Button>
                                    </div>
                                    <div className="space-y-1.5">
                                        {field.options.map((opt, optIdx) => (
                                            <div
                                                key={optIdx}
                                                className="flex items-center gap-2"
                                            >
                                                <Input
                                                    value={opt}
                                                    onChange={(e) => {
                                                        const nextOpts = [
                                                            ...field.options,
                                                        ];
                                                        nextOpts[optIdx] =
                                                            e.target.value;
                                                        updateField(idx, {
                                                            options: nextOpts,
                                                        });
                                                    }}
                                                    placeholder={`Opsi ${optIdx + 1}`}
                                                    className="h-8 bg-card text-xs"
                                                />
                                                <Button
                                                    type="button"
                                                    size="icon"
                                                    variant="ghost"
                                                    className="size-8 shrink-0 text-destructive"
                                                    disabled={
                                                        field.options.length <=
                                                        1
                                                    }
                                                    onClick={() =>
                                                        updateField(idx, {
                                                            options:
                                                                field.options.filter(
                                                                    (_, i) =>
                                                                        i !==
                                                                        optIdx,
                                                                ),
                                                        })
                                                    }
                                                >
                                                    <Trash2 className="size-3.5" />
                                                </Button>
                                            </div>
                                        ))}
                                    </div>
                                    <InputError
                                        message={
                                            errors[
                                                `custom_fields.${idx}.options`
                                            ]
                                        }
                                    />
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
