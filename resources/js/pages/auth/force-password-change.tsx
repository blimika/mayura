import { Head, router, useForm } from '@inertiajs/react';
import { KeyRound, LogOut, ShieldAlert } from 'lucide-react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { logout } from '@/routes';
import { update as forceChangeUpdate } from '@/routes/password/force-change';

type Props = {
    username: string;
    fullName: string;
};

export default function ForcePasswordChange({ username, fullName }: Props) {
    const form = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.put(forceChangeUpdate.url(), {
            preserveScroll: true,
        });
    };

    const handleLogout = () => {
        router.post(logout.url());
    };

    return (
        <>
            <Head title="Wajib Ganti Kata Sandi" />

            <Alert className="border-amber-400/70 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-100">
                <ShieldAlert className="size-4 text-amber-600 dark:text-amber-400" />
                <AlertTitle className="text-xs font-semibold">
                    Kata Sandi Sementara Harus Diganti
                </AlertTitle>
                <AlertDescription className="text-xs leading-relaxed">
                    Halo <strong>{fullName}</strong> (
                    <span className="font-mono">{username}</span>). Anda masuk
                    menggunakan kata sandi sementara. Demi keamanan akun, buat
                    kata sandi baru terlebih dahulu sebelum mengakses dashboard.
                </AlertDescription>
            </Alert>

            <form
                onSubmit={handleSubmit}
                className="flex flex-col gap-4"
                data-test="force-password-change-form"
            >
                <div className="grid gap-2">
                    <Label htmlFor="fpc-current">
                        Kata Sandi Sementara (Saat Ini) *
                    </Label>
                    <PasswordInput
                        id="fpc-current"
                        value={form.data.current_password}
                        onChange={(e) =>
                            form.setData('current_password', e.target.value)
                        }
                        required
                        autoFocus
                        autoComplete="current-password"
                        placeholder="Masukkan kata sandi sementara dari WhatsApp"
                        className="h-10"
                        data-test="fpc-current-password"
                    />
                    <InputError message={form.errors.current_password} />
                </div>

                <div className="grid gap-2">
                    <Label htmlFor="fpc-new">Kata Sandi Baru *</Label>
                    <PasswordInput
                        id="fpc-new"
                        value={form.data.password}
                        onChange={(e) =>
                            form.setData('password', e.target.value)
                        }
                        required
                        autoComplete="new-password"
                        placeholder="Minimal 8 karakter"
                        className="h-10"
                        data-test="fpc-new-password"
                    />
                    <InputError message={form.errors.password} />
                </div>

                <div className="grid gap-2">
                    <Label htmlFor="fpc-confirm">
                        Konfirmasi Kata Sandi Baru *
                    </Label>
                    <PasswordInput
                        id="fpc-confirm"
                        value={form.data.password_confirmation}
                        onChange={(e) =>
                            form.setData(
                                'password_confirmation',
                                e.target.value,
                            )
                        }
                        required
                        autoComplete="new-password"
                        placeholder="Ulangi kata sandi baru"
                        className="h-10"
                        data-test="fpc-confirm-password"
                    />
                    <InputError message={form.errors.password_confirmation} />
                </div>

                <Button
                    type="submit"
                    className="mt-1 h-10 w-full bg-mayura-navy font-semibold text-white shadow-sm hover:bg-mayura-navy/90 dark:bg-mayura-teal dark:hover:bg-teal-600"
                    disabled={form.processing}
                    data-test="fpc-submit-btn"
                >
                    {form.processing ? (
                        <Spinner />
                    ) : (
                        <KeyRound className="mr-1.5 size-4" />
                    )}
                    {form.processing
                        ? 'Menyimpan...'
                        : 'Simpan Kata Sandi Baru & Masuk Dashboard'}
                </Button>

                <div className="border-t pt-3 text-center">
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleLogout}
                        className="text-xs text-muted-foreground hover:text-foreground"
                    >
                        <LogOut className="mr-1.5 size-3.5" />
                        Keluar dari Akun
                    </Button>
                </div>
            </form>
        </>
    );
}

ForcePasswordChange.layout = {
    title: 'Ubah Kata Sandi Sementara',
    description:
        'Buat kata sandi baru yang aman sebelum melanjutkan ke portal pegawai',
};
