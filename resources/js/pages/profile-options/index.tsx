import { Head, router, useForm } from '@inertiajs/react';
import {
    ArrowDown,
    ArrowUp,
    Briefcase,
    CheckCircle2,
    GraduationCap,
    Plus,
    RotateCcw,
    Save,
    Sparkles,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { dashboard } from '@/routes';
import {
    index as profileOptionsIndex,
    reset as resetProfileOptions,
    update as updateProfileOptions,
} from '@/routes/profile-options';

type Props = {
    satker: {
        id: number;
        code: string;
        name: string;
    };
    occupations: string[];
    educations: string[];
    defaultOccupations: string[];
    defaultEducations: string[];
    isCustomOccupations: boolean;
    isCustomEducations: boolean;
};

export default function ProfileOptionsIndex({
    satker,
    occupations,
    educations,
    isCustomOccupations,
    isCustomEducations,
}: Props) {
    const form = useForm({
        occupations: [...occupations],
        educations: [...educations],
    });

    const [newOccupation, setNewOccupation] = useState('');
    const [newEducation, setNewEducation] = useState('');
    const [resettingGroup, setResettingGroup] = useState<
        'occupations' | 'educations' | null
    >(null);

    useEffect(() => {
        form.setData({
            occupations: [...occupations],
            educations: [...educations],
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [occupations.join('|'), educations.join('|')]);

    const addOption = (group: 'occupations' | 'educations') => {
        const raw = group === 'occupations' ? newOccupation : newEducation;
        const clean = raw.trim().replace(/\s+/g, ' ');
        if (clean.length < 2) {
            return;
        }

        const current = form.data[group];
        const exists = current.some(
            (item) => item.toLowerCase() === clean.toLowerCase(),
        );
        if (exists) {
            if (group === 'occupations') setNewOccupation('');
            else setNewEducation('');
            return;
        }

        form.setData(group, [...current, clean]);
        if (group === 'occupations') setNewOccupation('');
        else setNewEducation('');
    };

    const updateOption = (
        group: 'occupations' | 'educations',
        idx: number,
        value: string,
    ) => {
        const next = [...form.data[group]];
        next[idx] = value;
        form.setData(group, next);
    };

    const removeOption = (group: 'occupations' | 'educations', idx: number) => {
        const current = form.data[group];
        if (current.length <= 1) {
            return;
        }
        form.setData(
            group,
            current.filter((_, i) => i !== idx),
        );
    };

    const moveOption = (
        group: 'occupations' | 'educations',
        idx: number,
        direction: -1 | 1,
    ) => {
        const current = [...form.data[group]];
        const target = idx + direction;
        if (target < 0 || target >= current.length) {
            return;
        }
        const [moved] = current.splice(idx, 1);
        current.splice(target, 0, moved);
        form.setData(group, current);
    };

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        form.put(updateProfileOptions.url(), {
            preserveScroll: true,
        });
    };

    const handleResetGroup = (group: 'occupations' | 'educations') => {
        setResettingGroup(group);
        router.delete(resetProfileOptions.url(group), {
            preserveScroll: true,
            onFinish: () => setResettingGroup(null),
        });
    };

    const hasChanges =
        form.data.occupations.join('|') !== occupations.join('|') ||
        form.data.educations.join('|') !== educations.join('|');

    const renderGroupCard = ({
        group,
        title,
        description,
        icon,
        items,
        isCustom,
        newValue,
        setNewValue,
        placeholder,
    }: {
        group: 'occupations' | 'educations';
        title: string;
        description: string;
        icon: React.ReactNode;
        items: string[];
        isCustom: boolean;
        newValue: string;
        setNewValue: (v: string) => void;
        placeholder: string;
    }) => (
        <Card className="flex flex-col overflow-hidden shadow-xs">
            <CardHeader className="border-b bg-muted/20 pb-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                        <CardTitle className="flex items-center gap-2 text-base font-bold text-mayura-navy dark:text-white">
                            {icon}
                            <span>{title}</span>
                        </CardTitle>
                        <CardDescription className="mt-1 text-xs">
                            {description}
                        </CardDescription>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <Badge
                            variant="outline"
                            className="font-mono text-[11px]"
                        >
                            {items.length} opsi
                        </Badge>
                        {isCustom ? (
                            <Badge className="bg-mayura-teal text-[10px] text-white">
                                <CheckCircle2 className="mr-1 size-3" />
                                Custom
                            </Badge>
                        ) : (
                            <Badge
                                variant="outline"
                                className="text-[10px] text-muted-foreground"
                            >
                                Default
                            </Badge>
                        )}
                    </div>
                </div>
            </CardHeader>

            <CardContent className="flex flex-1 flex-col gap-4 pt-5">
                <div className="flex gap-2">
                    <Input
                        value={newValue}
                        onChange={(e) => setNewValue(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                addOption(group);
                            }
                        }}
                        placeholder={placeholder}
                        maxLength={80}
                        data-test={`add-${group}-input`}
                    />
                    <Button
                        type="button"
                        variant="secondary"
                        onClick={() => addOption(group)}
                        disabled={newValue.trim().length < 2}
                        data-test={`add-${group}-btn`}
                    >
                        <Plus className="mr-1.5 size-4" />
                        Tambah
                    </Button>
                </div>

                <InputError message={form.errors[group]} />

                <div className="space-y-2">
                    {items.map((item, idx) => (
                        <div
                            key={`${group}-${idx}`}
                            className="flex items-center gap-2 rounded-xl border bg-muted/20 p-2"
                        >
                            <span className="w-6 shrink-0 text-center font-mono text-xs text-muted-foreground">
                                {idx + 1}
                            </span>
                            <Input
                                value={item}
                                onChange={(e) =>
                                    updateOption(group, idx, e.target.value)
                                }
                                maxLength={80}
                                className="h-9 bg-background text-sm"
                                data-test={`item-${group}-${idx}`}
                            />
                            <div className="flex shrink-0 items-center gap-1">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="size-8"
                                    disabled={idx === 0}
                                    onClick={() => moveOption(group, idx, -1)}
                                    title="Geser ke atas"
                                >
                                    <ArrowUp className="size-3.5" />
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="size-8"
                                    disabled={idx === items.length - 1}
                                    onClick={() => moveOption(group, idx, 1)}
                                    title="Geser ke bawah"
                                >
                                    <ArrowDown className="size-3.5" />
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                    disabled={items.length <= 1}
                                    onClick={() => removeOption(group, idx)}
                                    title="Hapus opsi"
                                >
                                    <Trash2 className="size-3.5" />
                                </Button>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="mt-auto flex items-center justify-between border-t pt-3">
                    <span className="text-[11px] text-muted-foreground">
                        Urutan di atas menentukan urutan dropdown formulir.
                    </span>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={
                            !isCustom ||
                            resettingGroup !== null ||
                            form.processing
                        }
                        onClick={() => handleResetGroup(group)}
                        data-test={`reset-${group}-btn`}
                    >
                        <RotateCcw className="mr-1.5 size-3.5" />
                        {resettingGroup === group
                            ? 'Mengembalikan...'
                            : 'Default'}
                    </Button>
                </div>
            </CardContent>
        </Card>
    );

    return (
        <>
            <Head title="Opsi Pekerjaan & Pendidikan" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-mayura-navy dark:text-white">
                            <Briefcase className="size-6 text-mayura-teal" />
                            <span>Opsi Pekerjaan &amp; Pendidikan</span>
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Kelola daftar pilihan dropdown{' '}
                            <strong>Pekerjaan</strong> dan{' '}
                            <strong>Pendidikan Terakhir</strong> yang tampil
                            pada Buku Tamu, Permintaan Online, dan Profil
                            Pengunjung untuk <strong>{satker.name}</strong> (
                            {satker.code}).
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {hasChanges && (
                            <Badge
                                variant="outline"
                                className="border-amber-400 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950/30 dark:text-amber-300"
                            >
                                <Sparkles className="mr-1.5 size-3.5" />
                                Ada Perubahan Belum Disimpan
                            </Badge>
                        )}
                    </div>
                </div>

                <form onSubmit={handleSave} className="space-y-6">
                    <div className="grid gap-6 lg:grid-cols-2">
                        {renderGroupCard({
                            group: 'occupations',
                            title: 'Pilihan Pekerjaan',
                            description:
                                'Tambah, ubah, urutkan, atau hapus pilihan pekerjaan (misal: Peneliti/Dosen, Pegawai BUMN/D).',
                            icon: (
                                <Briefcase className="size-4 text-mayura-teal" />
                            ),
                            items: form.data.occupations,
                            isCustom: isCustomOccupations,
                            newValue: newOccupation,
                            setNewValue: setNewOccupation,
                            placeholder: 'Contoh: Pegawai Swasta / Konsultan',
                        })}

                        {renderGroupCard({
                            group: 'educations',
                            title: 'Pilihan Pendidikan Terakhir',
                            description:
                                'Kelola daftar jenjang pendidikan terakhir yang tersedia pada formulir biodata pengunjung.',
                            icon: (
                                <GraduationCap className="size-4 text-mayura-gold" />
                            ),
                            items: form.data.educations,
                            isCustom: isCustomEducations,
                            newValue: newEducation,
                            setNewValue: setNewEducation,
                            placeholder: 'Contoh: D4 / Sarjana Terapan',
                        })}
                    </div>

                    <div className="flex items-center justify-end gap-3 rounded-xl border bg-card p-4 shadow-xs">
                        <span className="mr-auto text-xs text-muted-foreground">
                            Data pengunjung lama yang pernah memilih opsi
                            sebelumnya tetap aman tersimpan di riwayat.
                        </span>
                        <Button
                            type="submit"
                            disabled={form.processing}
                            className="bg-mayura-teal text-white hover:bg-teal-600"
                            data-test="save-profile-options-btn"
                        >
                            <Save className="mr-1.5 size-4" />
                            {form.processing
                                ? 'Menyimpan...'
                                : 'Simpan Semua Pilihan'}
                        </Button>
                    </div>
                </form>
            </div>
        </>
    );
}

ProfileOptionsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        {
            title: 'Pekerjaan & Pendidikan',
            href: profileOptionsIndex(),
        },
    ],
};
