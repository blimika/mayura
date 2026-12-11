import {
    Loader2,
    Mail,
    Phone,
    Search,
    Sparkles,
    UserCheck,
} from 'lucide-react';
import InputError from '@/components/input-error';
import { WhatsAppPhoneInput } from '@/components/WhatsAppPhoneInput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { SelectOption } from '@/types';

export type VisitorBiodataValues = {
    phone_wa: string;
    full_name: string;
    birth_year: string;
    gender: string;
    education: string;
    occupation: string;
    institution_name: string;
    email: string;
    address: string;
};

type VisitorBiodataErrors = Partial<Record<keyof VisitorBiodataValues, string>>;

type Props = {
    idPrefix: string;
    values: VisitorBiodataValues;
    errors: VisitorBiodataErrors;
    onChange: (field: keyof VisitorBiodataValues, value: string) => void;
    genders: SelectOption[];
    educations: SelectOption[];
    occupations: SelectOption[];
    lookupStatus: 'idle' | 'loading' | 'found' | 'not_found';
    onLookupClick: () => void;
    requireDemographics?: boolean;
    autoFocusPhone?: boolean;
    phoneTestId?: string;
    nameTestId?: string;
    emailHint?: string;
};

export function VisitorBiodataFields({
    idPrefix,
    values,
    errors,
    onChange,
    genders,
    educations,
    occupations,
    lookupStatus,
    onLookupClick,
    requireDemographics = false,
    autoFocusPhone = false,
    phoneTestId,
    nameTestId,
    emailHint = 'Jika diisi, bukti pendaftaran & pembaruan notifikasi juga akan dikirim ke email Anda.',
}: Props) {
    const currentYear = new Date().getFullYear();
    const reqMark = requireDemographics ? ' *' : '';

    return (
        <div className="space-y-5">
            {/* Nomor WhatsApp + Auto-fill Lookup Box */}
            <div className="space-y-3 rounded-2xl border border-mayura-teal/25 bg-gradient-to-r from-teal-50/60 via-card to-sky-50/40 p-4 sm:p-5 dark:from-teal-950/25 dark:via-card dark:to-slate-900/40">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label
                        htmlFor={`${idPrefix}-wa`}
                        className="flex items-center gap-2 text-sm font-semibold text-mayura-navy dark:text-white"
                    >
                        <Phone className="size-4 text-mayura-teal" />
                        <span>Nomor WhatsApp Aktif *</span>
                    </Label>
                    <span className="text-[11px] text-muted-foreground">
                        Otomatis mengisi profil jika pernah terdaftar
                    </span>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                    <WhatsAppPhoneInput
                        id={`${idPrefix}-wa`}
                        value={values.phone_wa}
                        onChange={(val) => onChange('phone_wa', val)}
                        autoFocus={autoFocusPhone}
                        required
                        selectClassName="min-h-[50px]"
                        inputClassName="min-h-[50px] text-base tracking-wide sm:text-lg"
                        dataTest={phoneTestId}
                    />
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onLookupClick}
                        disabled={lookupStatus === 'loading'}
                        className="min-h-[50px] border-mayura-navy/20 bg-card px-5 text-sm font-semibold hover:bg-mayura-navy/5"
                    >
                        {lookupStatus === 'loading' ? (
                            <Loader2 className="size-4 animate-spin text-mayura-teal" />
                        ) : (
                            <Search className="size-4 text-mayura-navy dark:text-teal-300" />
                        )}
                        <span className="ml-2">Cek Nomor WA</span>
                    </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                    Mendukung nomor Indonesia (<code>08...</code> /{' '}
                    <code>+62...</code>) maupun nomor luar negeri dengan kode
                    negara (misal: <code>+60...</code>, <code>+65...</code>,{' '}
                    <code>+61...</code>, <code>+81...</code>,{' '}
                    <code>+1...</code>).
                </p>
                <InputError message={errors.phone_wa} />

                {lookupStatus === 'found' && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-mayura-teal/40 bg-teal-50 p-3.5 text-sm font-medium text-teal-900 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-100">
                        <Sparkles className="mt-0.5 size-4 shrink-0 text-mayura-teal" />
                        <span>
                            Data profil ditemukan dan diisi otomatis! Silakan
                            periksa kembali sebelum melanjutkan.
                        </span>
                    </div>
                )}
                {lookupStatus === 'not_found' && (
                    <div className="flex items-start gap-2.5 rounded-xl border bg-card p-3.5 text-sm text-muted-foreground">
                        <UserCheck className="mt-0.5 size-4 shrink-0 text-mayura-navy dark:text-teal-300" />
                        <span>
                            Nomor belum terdaftar — silakan lengkapi biodata
                            pengunjung baru di bawah ini.
                        </span>
                    </div>
                )}
            </div>

            {/* Nama Lengkap & Tahun Lahir */}
            <div className="grid gap-5 sm:grid-cols-2">
                <div className="grid min-w-0 gap-2">
                    <Label
                        htmlFor={`${idPrefix}-name`}
                        className="text-sm font-medium"
                    >
                        Nama Lengkap *
                    </Label>
                    <Input
                        id={`${idPrefix}-name`}
                        value={values.full_name}
                        onChange={(e) => onChange('full_name', e.target.value)}
                        placeholder="Nama lengkap sesuai identitas"
                        className="min-h-[50px] text-base"
                        required
                        data-test={nameTestId}
                    />
                    <InputError message={errors.full_name} />
                </div>

                <div className="grid min-w-0 gap-2">
                    <Label
                        htmlFor={`${idPrefix}-birth-year`}
                        className="text-sm font-medium"
                    >
                        Tahun Lahir
                    </Label>
                    <Input
                        id={`${idPrefix}-birth-year`}
                        type="number"
                        min={1920}
                        max={currentYear}
                        value={values.birth_year}
                        onChange={(e) => onChange('birth_year', e.target.value)}
                        placeholder="Contoh: 1995"
                        className="min-h-[50px] font-mono text-base"
                    />
                    <InputError message={errors.birth_year} />
                </div>
            </div>

            {/* Jenis Kelamin & Pendidikan Terakhir */}
            <div className="grid gap-5 sm:grid-cols-2">
                <div className="grid min-w-0 gap-2">
                    <Label
                        htmlFor={`${idPrefix}-gender`}
                        className="text-sm font-medium"
                    >
                        Jenis Kelamin{reqMark}
                    </Label>
                    <Select
                        value={values.gender || undefined}
                        onValueChange={(value) => onChange('gender', value)}
                    >
                        <SelectTrigger
                            id={`${idPrefix}-gender`}
                            className="min-h-[50px] text-base"
                        >
                            <SelectValue placeholder="Pilih jenis kelamin" />
                        </SelectTrigger>
                        <SelectContent>
                            {genders.map((item) => (
                                <SelectItem key={item.value} value={item.value}>
                                    {item.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <InputError message={errors.gender} />
                </div>

                <div className="grid min-w-0 gap-2">
                    <Label
                        htmlFor={`${idPrefix}-education`}
                        className="text-sm font-medium"
                    >
                        Pendidikan Terakhir{reqMark}
                    </Label>
                    <Select
                        value={values.education || undefined}
                        onValueChange={(value) => onChange('education', value)}
                    >
                        <SelectTrigger
                            id={`${idPrefix}-education`}
                            className="min-h-[50px] text-base"
                        >
                            <SelectValue placeholder="Pilih pendidikan terakhir" />
                        </SelectTrigger>
                        <SelectContent>
                            {educations.map((item) => (
                                <SelectItem key={item.value} value={item.value}>
                                    {item.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <InputError message={errors.education} />
                </div>
            </div>

            {/* Pekerjaan & Nama Instansi */}
            <div className="grid gap-5 sm:grid-cols-2">
                <div className="grid min-w-0 gap-2">
                    <Label
                        htmlFor={`${idPrefix}-occupation`}
                        className="text-sm font-medium"
                    >
                        Pekerjaan{reqMark}
                    </Label>
                    <Select
                        value={values.occupation || undefined}
                        onValueChange={(value) => onChange('occupation', value)}
                    >
                        <SelectTrigger
                            id={`${idPrefix}-occupation`}
                            className="min-h-[50px] text-base"
                        >
                            <SelectValue placeholder="Pilih pekerjaan" />
                        </SelectTrigger>
                        <SelectContent>
                            {occupations.map((item) => (
                                <SelectItem key={item.value} value={item.value}>
                                    {item.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <InputError message={errors.occupation} />
                </div>

                <div className="grid min-w-0 gap-2">
                    <Label
                        htmlFor={`${idPrefix}-inst-name`}
                        className="text-sm font-medium"
                    >
                        Nama Instansi / Kampus / Organisasi
                    </Label>
                    <Input
                        id={`${idPrefix}-inst-name`}
                        value={values.institution_name}
                        onChange={(e) =>
                            onChange('institution_name', e.target.value)
                        }
                        placeholder="Contoh: Bappeda Kota Mataram"
                        className="min-h-[50px] text-base"
                    />
                    <InputError message={errors.institution_name} />
                </div>
            </div>

            {/* Email (Opsional) */}
            <div className="grid min-w-0 gap-2">
                <Label
                    htmlFor={`${idPrefix}-email`}
                    className="flex items-center gap-1.5 text-sm font-medium"
                >
                    <Mail className="size-3.5 text-mayura-teal" />
                    <span>Email (Opsional)</span>
                </Label>
                <Input
                    id={`${idPrefix}-email`}
                    type="email"
                    value={values.email}
                    onChange={(e) => onChange('email', e.target.value)}
                    placeholder="nama@instansi.go.id"
                    className="min-h-[50px] text-base"
                />
                <p className="text-xs text-muted-foreground">{emailHint}</p>
                <InputError message={errors.email} />
            </div>

            {/* Alamat Lengkap (Opsional) */}
            <div className="grid min-w-0 gap-2">
                <Label
                    htmlFor={`${idPrefix}-address`}
                    className="text-sm font-medium"
                >
                    Alamat Lengkap (Opsional)
                </Label>
                <textarea
                    id={`${idPrefix}-address`}
                    rows={2}
                    value={values.address}
                    onChange={(e) => onChange('address', e.target.value)}
                    placeholder="Alamat domisili atau alamat kantor/kampus"
                    className="flex w-full rounded-xl border border-input bg-transparent px-3.5 py-2.5 text-base shadow-xs focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                />
                <InputError message={errors.address} />
            </div>
        </div>
    );
}
