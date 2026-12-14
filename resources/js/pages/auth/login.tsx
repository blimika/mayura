import { Form, Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    CheckCircle2,
    Lock,
    LogIn,
    MessageSquareText,
    User,
} from 'lucide-react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { home } from '@/routes';
import { store } from '@/routes/login';
import { request } from '@/routes/password';

type Props = {
    status?: string;
    canResetPassword: boolean;
    canRegister?: boolean;
};

export default function Login({ status, canResetPassword }: Props) {
    const { mayura, name, satkerContext } = usePage().props;
    const isMultiSatker = satkerContext?.multiSatker ?? false;
    const appName = mayura?.name || name || 'MAYURA';

    return (
        <>
            <Head title={`Masuk Portal ${appName}`} />

            {status && (
                <Alert
                    className="border-emerald-400/70 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/35 dark:text-emerald-100"
                    data-test="login-status-alert"
                >
                    <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                    <AlertDescription className="text-xs leading-relaxed">
                        {status}
                    </AlertDescription>
                </Alert>
            )}

            <Form
                {...store.form()}
                resetOnSuccess={['password']}
                className="flex flex-col gap-5"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-4">
                            <div className="grid gap-2">
                                <Label
                                    htmlFor="username"
                                    className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                                >
                                    <User className="size-3.5 text-mayura-teal" />
                                    <span>Username</span>
                                </Label>
                                <Input
                                    id="username"
                                    type="text"
                                    name="username"
                                    required
                                    autoFocus
                                    tabIndex={1}
                                    autoComplete="username"
                                    placeholder="Masukkan username pegawai"
                                    className="h-10"
                                />
                                <InputError message={errors.username} />
                            </div>

                            <div className="grid gap-2">
                                <div className="flex items-center justify-between gap-2">
                                    <Label
                                        htmlFor="password"
                                        className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                                    >
                                        <Lock className="size-3.5 text-mayura-teal" />
                                        <span>Kata Sandi</span>
                                    </Label>
                                    {canResetPassword && (
                                        <TextLink
                                            href={request()}
                                            className="inline-flex items-center gap-1 text-xs font-medium text-mayura-teal hover:text-teal-700 dark:text-teal-300"
                                            tabIndex={5}
                                            data-test="forgot-password-link"
                                        >
                                            <MessageSquareText className="size-3" />
                                            <span>Lupa kata sandi?</span>
                                        </TextLink>
                                    )}
                                </div>
                                <PasswordInput
                                    id="password"
                                    name="password"
                                    required
                                    tabIndex={2}
                                    autoComplete="current-password"
                                    placeholder="Masukkan kata sandi"
                                    className="h-10"
                                />
                                <InputError message={errors.password} />
                            </div>

                            <div className="flex items-center justify-between pt-0.5">
                                <label
                                    htmlFor="remember"
                                    className="flex cursor-pointer items-center gap-2.5 text-sm text-muted-foreground select-none"
                                >
                                    <Checkbox
                                        id="remember"
                                        name="remember"
                                        tabIndex={3}
                                    />
                                    <span>Ingat sesi login saya</span>
                                </label>
                            </div>

                            <Button
                                type="submit"
                                className="mt-1 h-10 w-full bg-mayura-navy font-semibold text-white shadow-sm hover:bg-mayura-navy/90 dark:bg-mayura-teal dark:hover:bg-teal-600"
                                tabIndex={4}
                                disabled={processing}
                                data-test="login-button"
                            >
                                {processing ? (
                                    <Spinner />
                                ) : (
                                    <LogIn className="mr-1.5 size-4" />
                                )}
                                Masuk ke {appName}
                            </Button>
                        </div>

                        <div className="space-y-3 border-t pt-4 text-center">
                            <p className="text-xs leading-relaxed text-muted-foreground">
                                {isMultiSatker
                                    ? 'Portal internal multi-satker BPS. Hubungi Admin Satker apabila belum memiliki akun pegawai.'
                                    : 'Portal internal pegawai BPS. Hubungi Admin apabila belum memiliki akun pegawai.'}
                            </p>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-xs text-muted-foreground hover:text-foreground"
                                asChild
                            >
                                <Link href={home()}>
                                    <ArrowLeft className="mr-1.5 size-3.5" />
                                    Kembali ke Portal Publik
                                </Link>
                            </Button>
                        </div>
                    </>
                )}
            </Form>
        </>
    );
}

Login.layout = {
    title: 'Masuk Portal Pegawai',
    description:
        'Gunakan username dan kata sandi akun pegawai Anda untuk mengakses dashboard',
};
