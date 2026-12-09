import { Head, useForm } from '@inertiajs/react';
import { Camera } from 'lucide-react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
    edit as editGuestbookSettings,
    update as updateGuestbookSettings,
} from '@/routes/guestbook-settings';

type Props = {
    satker: {
        id: number;
        code: string;
        slug: string;
        name: string;
        guestbook_photo_enabled: boolean;
    };
};

export default function GuestbookSettings({ satker }: Props) {
    const form = useForm({
        guestbook_photo_enabled: satker.guestbook_photo_enabled,
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.patch(updateGuestbookSettings.url(), {
            preserveScroll: true,
        });
    };

    return (
        <>
            <Head title="Pengaturan Buku Tamu" />

            <h1 className="sr-only">Pengaturan Buku Tamu</h1>

            <div className="space-y-6">
                <Heading
                    variant="small"
                    title="Pengaturan Buku Tamu"
                    description={`Konfigurasi formulir buku tamu untuk ${satker.name} (${satker.code})`}
                />

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="rounded-xl border bg-card p-5 shadow-xs">
                        <div className="flex items-start gap-3">
                            <Checkbox
                                id="guestbook-photo-enabled"
                                checked={form.data.guestbook_photo_enabled}
                                onCheckedChange={(checked) =>
                                    form.setData(
                                        'guestbook_photo_enabled',
                                        checked === true,
                                    )
                                }
                                className="mt-1"
                                data-test="toggle-guestbook-photo"
                            />
                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="guestbook-photo-enabled"
                                    className="flex cursor-pointer items-center gap-2 text-sm font-semibold"
                                >
                                    <Camera className="size-4 text-mayura-teal" />
                                    <span>
                                        Tampilkan Isian Foto Kamera pada Buku
                                        Tamu
                                    </span>
                                    <Badge variant="outline">
                                        {form.data.guestbook_photo_enabled
                                            ? 'Aktif'
                                            : 'Nonaktif'}
                                    </Badge>
                                </Label>
                                <p className="text-sm text-muted-foreground">
                                    Jika diaktifkan, halaman registrasi buku
                                    tamu menampilkan fitur foto webcam / kamera
                                    HP. Pengunjung tetap dapat memilih tombol{' '}
                                    <span className="font-medium text-foreground">
                                        Tidak Bersedia Foto
                                    </span>{' '}
                                    dan tetap mengirim buku tamu.
                                </p>
                            </div>
                        </div>
                        <InputError
                            className="mt-2"
                            message={form.errors.guestbook_photo_enabled}
                        />
                    </div>

                    <div className="flex items-center gap-4">
                        <Button
                            type="submit"
                            disabled={form.processing}
                            data-test="save-guestbook-settings"
                        >
                            {form.processing
                                ? 'Menyimpan...'
                                : 'Simpan Pengaturan'}
                        </Button>
                        {form.recentlySuccessful && (
                            <p className="text-sm text-muted-foreground">
                                Tersimpan.
                            </p>
                        )}
                    </div>
                </form>
            </div>
        </>
    );
}

GuestbookSettings.layout = {
    breadcrumbs: [
        {
            title: 'Pengaturan Buku Tamu',
            href: editGuestbookSettings(),
        },
    ],
};
