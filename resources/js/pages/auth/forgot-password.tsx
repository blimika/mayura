import { Form, Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    CheckCircle2,
    Info,
    Mail,
    MessageSquareText,
    Phone,
    Send,
    User,
} from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { login } from '@/routes';
import { email as emailReset, whatsapp } from '@/routes/password';

export default function ForgotPassword({ status }: { status?: string }) {
    const [method, setMethod] = useState<'whatsapp' | 'email'>('whatsapp');

    const waForm = useForm({
        username: '',
        phone_wa: '',
    });

    const handleWhatsAppSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        waForm.post(whatsapp.url(), {
            preserveScroll: true,
        });
    };

    return (
        <>
            <Head title="Lupa Kata Sandi" />

            {status && (
                <Alert
                    className="border-emerald-400/70 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/35 dark:text-emerald-100"
                    data-test="forgot-password-status"
                >
                    <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                    <AlertDescription className="text-xs leading-relaxed">
                        {status}
                    </AlertDescription>
                </Alert>
            )}

            {/* Pilihan Metode Reset: WhatsApp / Email */}
            <div className="grid grid-cols-2 gap-2 rounded-xl border bg-muted/40 p-1">
                <button
                    type="button"
                    onClick={() => setMethod('whatsapp')}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                        method === 'whatsapp'
                            ? 'bg-mayura-navy text-white shadow-xs dark:bg-mayura-teal'
                            : 'text-muted-foreground hover:text-foreground'
                    }`}
                    data-test="reset-method-whatsapp-tab"
                >
                    <MessageSquareText className="size-3.5" />
                    <span>Via WhatsApp</span>
                </button>
                <button
                    type="button"
                    onClick={() => setMethod('email')}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                        method === 'email'
                            ? 'bg-mayura-navy text-white shadow-xs dark:bg-mayura-teal'
                            : 'text-muted-foreground hover:text-foreground'
                    }`}
                    data-test="reset-method-email-tab"
                >
                    <Mail className="size-3.5" />
                    <span>Via Email</span>
                </button>
            </div>

            {method === 'whatsapp' ? (
                <>
                    <Alert className="border-mayura-teal/35 bg-teal-50/60 dark:border-teal-800 dark:bg-teal-950/30">
                        <Info className="size-4 text-mayura-teal" />
                        <AlertTitle className="text-xs font-semibold">
                            Reset Kata Sandi via WhatsApp
                        </AlertTitle>
                        <AlertDescription className="text-xs leading-relaxed">
                            Masukkan <strong>username</strong> dan{' '}
                            <strong>nomor WhatsApp</strong> yang terdaftar. Jika
                            cocok, kata sandi sementara dikirim ke WhatsApp Anda
                            dan <strong>wajib diubah</strong> setelah login.
                            Jika tidak memiliki nomor WA valid, gunakan tab{' '}
                            <strong>Via Email</strong>.
                        </AlertDescription>
                    </Alert>

                    <form
                        onSubmit={handleWhatsAppSubmit}
                        className="flex flex-col gap-4"
                        data-test="forgot-password-wa-form"
                    >
                        <div className="grid gap-2">
                            <Label
                                htmlFor="fp-username"
                                className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                            >
                                <User className="size-3.5 text-mayura-teal" />
                                <span>Username Pegawai *</span>
                            </Label>
                            <Input
                                id="fp-username"
                                type="text"
                                value={waForm.data.username}
                                onChange={(e) =>
                                    waForm.setData('username', e.target.value)
                                }
                                autoComplete="username"
                                autoFocus
                                required
                                placeholder="Masukkan username terdaftar"
                                className="h-10"
                                data-test="fp-username-input"
                            />
                            <InputError message={waForm.errors.username} />
                        </div>

                        <div className="grid gap-2">
                            <Label
                                htmlFor="fp-phone-wa"
                                className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                            >
                                <Phone className="size-3.5 text-mayura-teal" />
                                <span>Nomor WhatsApp Terdaftar *</span>
                            </Label>
                            <Input
                                id="fp-phone-wa"
                                type="text"
                                value={waForm.data.phone_wa}
                                onChange={(e) =>
                                    waForm.setData('phone_wa', e.target.value)
                                }
                                autoComplete="tel"
                                required
                                placeholder="Contoh: 081234567890"
                                className="h-10 font-mono"
                                data-test="fp-phone-input"
                            />
                            <InputError message={waForm.errors.phone_wa} />
                        </div>

                        <Button
                            type="submit"
                            className="mt-1 h-10 w-full bg-mayura-navy font-semibold text-white shadow-sm hover:bg-mayura-navy/90 dark:bg-mayura-teal dark:hover:bg-teal-600"
                            disabled={waForm.processing}
                            data-test="send-wa-password-btn"
                        >
                            {waForm.processing ? (
                                <Spinner />
                            ) : (
                                <Send className="mr-1.5 size-4" />
                            )}
                            {waForm.processing
                                ? 'Mengirim ke WhatsApp...'
                                : 'Kirim Kata Sandi Sementara ke WhatsApp'}
                        </Button>
                    </form>
                </>
            ) : (
                <>
                    <Alert className="border-mayura-teal/35 bg-teal-50/60 dark:border-teal-800 dark:bg-teal-950/30">
                        <Mail className="size-4 text-mayura-teal" />
                        <AlertTitle className="text-xs font-semibold">
                            Reset Kata Sandi via Email
                        </AlertTitle>
                        <AlertDescription className="text-xs leading-relaxed">
                            Jika akun Anda belum memiliki nomor WhatsApp yang
                            valid, masukkan <strong>alamat email</strong> yang
                            terdaftar untuk menerima tautan pengaturan ulang
                            kata sandi.
                        </AlertDescription>
                    </Alert>

                    <Form
                        {...emailReset.form()}
                        className="flex flex-col gap-4"
                        data-test="forgot-password-email-form"
                    >
                        {({ processing, errors }) => (
                            <>
                                <div className="grid gap-2">
                                    <Label
                                        htmlFor="email"
                                        className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                                    >
                                        <Mail className="size-3.5 text-mayura-teal" />
                                        <span>Alamat Email Terdaftar *</span>
                                    </Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        name="email"
                                        autoComplete="email"
                                        autoFocus
                                        required
                                        placeholder="nama@bps.go.id"
                                        className="h-10"
                                        data-test="fp-email-input"
                                    />
                                    <InputError message={errors.email} />
                                </div>

                                <Button
                                    type="submit"
                                    className="mt-1 h-10 w-full bg-mayura-navy font-semibold text-white shadow-sm hover:bg-mayura-navy/90 dark:bg-mayura-teal dark:hover:bg-teal-600"
                                    disabled={processing}
                                    data-test="email-password-reset-link-button"
                                >
                                    {processing ? (
                                        <Spinner />
                                    ) : (
                                        <Send className="mr-1.5 size-4" />
                                    )}
                                    {processing
                                        ? 'Mengirim Tautan...'
                                        : 'Kirim Tautan Reset ke Email'}
                                </Button>
                            </>
                        )}
                    </Form>
                </>
            )}

            <div className="border-t pt-4 text-center">
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-xs text-muted-foreground hover:text-foreground"
                    asChild
                >
                    <Link href={login()}>
                        <ArrowLeft className="mr-1.5 size-3.5" />
                        Kembali ke Halaman Login
                    </Link>
                </Button>
            </div>
        </>
    );
}

ForgotPassword.layout = {
    title: 'Lupa Kata Sandi',
    description:
        'Pilih reset via WhatsApp (username & nomor WA) atau via Email terdaftar',
};
