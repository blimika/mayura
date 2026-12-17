import { useForm } from '@inertiajs/react';
import { Briefcase, Contact, GraduationCap, MapPin } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { update } from '@/routes/visitors';
import type { SelectOption } from '@/types';

export type EditableVisitor = {
    id: number;
    satker_id: number;
    full_name: string;
    phone_wa: string;
    email: string | null;
    gender: string | null;
    birth_year?: number | null;
    institution_name: string | null;
    occupation: string | null;
    education?: string | null;
    address?: string | null;
};

type Props = {
    visitor: EditableVisitor | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    genders: SelectOption[];
    occupations: SelectOption[];
    educations: SelectOption[];
};

const mergeExistingOption = (
    options: SelectOption[],
    existingValue: string | null | undefined,
): SelectOption[] => {
    const trimmed = existingValue?.trim();
    if (!trimmed) {
        return options;
    }

    if (options.some((opt) => opt.value === trimmed)) {
        return options;
    }

    return [...options, { value: trimmed, label: trimmed }];
};

export function EditVisitorDialog({
    visitor,
    open,
    onOpenChange,
    genders,
    occupations,
    educations,
}: Props) {
    const currentYear = new Date().getFullYear();

    const form = useForm({
        full_name: '',
        phone_wa: '',
        email: '',
        gender: '',
        birth_year: '',
        institution_name: '',
        occupation: '',
        education: '',
        address: '',
    });

    const { clearErrors, setData } = form;

    useEffect(() => {
        if (!open || !visitor) {
            return;
        }

        setData({
            full_name: visitor.full_name ?? '',
            phone_wa: visitor.phone_wa ?? '',
            email: visitor.email ?? '',
            gender: visitor.gender ?? '',
            birth_year:
                visitor.birth_year !== null && visitor.birth_year !== undefined
                    ? String(visitor.birth_year)
                    : '',
            institution_name: visitor.institution_name ?? '',
            occupation: visitor.occupation ?? '',
            education: visitor.education ?? '',
            address: visitor.address ?? '',
        });
        clearErrors();
    }, [open, visitor, setData, clearErrors]);

    const mergedOccupations = useMemo(
        () => mergeExistingOption(occupations, visitor?.occupation),
        [occupations, visitor?.occupation],
    );

    const mergedEducations = useMemo(
        () => mergeExistingOption(educations, visitor?.education),
        [educations, visitor?.education],
    );

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!visitor) return;

        form.transform((data) => ({
            ...data,
            gender: data.gender || null,
            birth_year: data.birth_year ? Number(data.birth_year) : null,
            occupation: data.occupation || null,
            education: data.education || null,
            address: data.address || null,
        }));

        form.put(update.url(visitor.id), {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className="max-h-[90vh] overflow-y-auto sm:max-w-xl"
                data-test="edit-visitor-dialog"
            >
                <DialogHeader className="border-b pb-3">
                    <DialogTitle className="flex items-center gap-2 text-mayura-navy dark:text-white">
                        <span className="flex size-8 items-center justify-center rounded-lg bg-mayura-teal/15 text-mayura-teal">
                            <Contact className="size-4" />
                        </span>
                        <span>Edit Profil Pengunjung</span>
                    </DialogTitle>
                    <DialogDescription>
                        Perbarui data identitas, kontak WhatsApp, pekerjaan,
                        atau pendidikan terakhir pengunjung.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4 pt-1">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="edit-v-name">Nama Lengkap</Label>
                            <Input
                                id="edit-v-name"
                                value={form.data.full_name}
                                onChange={(e) =>
                                    form.setData('full_name', e.target.value)
                                }
                                required
                            />
                            <InputError message={form.errors.full_name} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="edit-v-wa">Nomor WhatsApp</Label>
                            <Input
                                id="edit-v-wa"
                                value={form.data.phone_wa}
                                onChange={(e) =>
                                    form.setData('phone_wa', e.target.value)
                                }
                                placeholder="081234567890 atau +6591234567"
                                required
                            />
                            <p className="text-xs text-muted-foreground">
                                Mendukung nomor Indonesia (08...) atau
                                internasional (+kode negara).
                            </p>
                            <InputError message={form.errors.phone_wa} />
                        </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid min-w-0 gap-2">
                            <Label htmlFor="edit-v-email">Email</Label>
                            <Input
                                id="edit-v-email"
                                type="email"
                                value={form.data.email}
                                onChange={(e) =>
                                    form.setData('email', e.target.value)
                                }
                                placeholder="nama@email.com"
                            />
                            <InputError message={form.errors.email} />
                        </div>
                        <div className="grid min-w-0 gap-2">
                            <Label htmlFor="edit-v-gender">Jenis Kelamin</Label>
                            <Select
                                value={form.data.gender || undefined}
                                onValueChange={(value) =>
                                    form.setData('gender', value)
                                }
                            >
                                <SelectTrigger id="edit-v-gender">
                                    <SelectValue placeholder="Pilih jenis kelamin" />
                                </SelectTrigger>
                                <SelectContent>
                                    {genders.map((g) => (
                                        <SelectItem
                                            key={g.value}
                                            value={g.value}
                                        >
                                            {g.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={form.errors.gender} />
                        </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid min-w-0 gap-2">
                            <Label htmlFor="edit-v-inst-name">
                                Nama Instansi / Universitas
                            </Label>
                            <Input
                                id="edit-v-inst-name"
                                value={form.data.institution_name}
                                onChange={(e) =>
                                    form.setData(
                                        'institution_name',
                                        e.target.value,
                                    )
                                }
                                placeholder="Contoh: Bappeda / Universitas Mataram"
                            />
                            <InputError
                                message={form.errors.institution_name}
                            />
                        </div>
                        <div className="grid min-w-0 gap-2">
                            <Label htmlFor="edit-v-birth-year">
                                Tahun Lahir
                            </Label>
                            <Input
                                id="edit-v-birth-year"
                                type="number"
                                min={1920}
                                max={currentYear}
                                value={form.data.birth_year}
                                onChange={(e) =>
                                    form.setData('birth_year', e.target.value)
                                }
                                placeholder="1995"
                                className="font-mono"
                            />
                            <InputError message={form.errors.birth_year} />
                        </div>
                    </div>

                    <div className="grid gap-4 rounded-xl border bg-muted/25 p-3.5 sm:grid-cols-2">
                        <div className="grid min-w-0 gap-2">
                            <Label
                                htmlFor="edit-v-occ"
                                className="flex items-center gap-1.5"
                            >
                                <Briefcase className="size-3.5 text-mayura-teal" />
                                <span>Pekerjaan</span>
                            </Label>
                            <Select
                                value={form.data.occupation || undefined}
                                onValueChange={(value) =>
                                    form.setData('occupation', value)
                                }
                            >
                                <SelectTrigger
                                    id="edit-v-occ"
                                    className="bg-background"
                                >
                                    <SelectValue placeholder="Pilih pekerjaan" />
                                </SelectTrigger>
                                <SelectContent>
                                    {mergedOccupations.map((occ) => (
                                        <SelectItem
                                            key={occ.value}
                                            value={occ.value}
                                        >
                                            {occ.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={form.errors.occupation} />
                        </div>

                        <div className="grid min-w-0 gap-2">
                            <Label
                                htmlFor="edit-v-edu"
                                className="flex items-center gap-1.5"
                            >
                                <GraduationCap className="size-3.5 text-mayura-teal" />
                                <span>Pendidikan Terakhir</span>
                            </Label>
                            <Select
                                value={form.data.education || undefined}
                                onValueChange={(value) =>
                                    form.setData('education', value)
                                }
                            >
                                <SelectTrigger
                                    id="edit-v-edu"
                                    className="bg-background"
                                >
                                    <SelectValue placeholder="Pilih pendidikan" />
                                </SelectTrigger>
                                <SelectContent>
                                    {mergedEducations.map((ed) => (
                                        <SelectItem
                                            key={ed.value}
                                            value={ed.value}
                                        >
                                            {ed.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={form.errors.education} />
                        </div>
                    </div>

                    <div className="grid min-w-0 gap-2">
                        <Label
                            htmlFor="edit-v-address"
                            className="flex items-center gap-1.5"
                        >
                            <MapPin className="size-3.5 text-mayura-teal" />
                            <span>Alamat</span>
                        </Label>
                        <Input
                            id="edit-v-address"
                            value={form.data.address}
                            onChange={(e) =>
                                form.setData('address', e.target.value)
                            }
                            placeholder="Alamat lengkap pengunjung"
                        />
                        <InputError message={form.errors.address} />
                    </div>

                    <DialogFooter className="border-t pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                        >
                            Batal
                        </Button>
                        <Button
                            type="submit"
                            disabled={form.processing}
                            className="bg-mayura-teal text-white hover:bg-mayura-teal/90"
                        >
                            {form.processing
                                ? 'Menyimpan...'
                                : 'Simpan Perubahan'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
