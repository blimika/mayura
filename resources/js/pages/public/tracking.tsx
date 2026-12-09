import { Head, Link, useForm } from '@inertiajs/react';
import { KeyRound, RotateCcw, Search, ShieldCheck, Ticket } from 'lucide-react';
import InputError from '@/components/input-error';
import { TrackingTimeline } from '@/components/TrackingTimeline';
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
import { Label } from '@/components/ui/label';
import PublicSatkerLayout from '@/layouts/PublicSatkerLayout';
import { create as createPublicRequest } from '@/routes/public/requests';
import {
    index as trackingIndex,
    lookup as trackingLookup,
} from '@/routes/public/tracking';
import type { PublicSatkerInfo, PublicTrackingPayload } from '@/types';

type Props = {
    satker: PublicSatkerInfo;
    prefillTicketNumber: string;
    trackedRequest: PublicTrackingPayload | null;
};

export default function PublicTracking({
    satker,
    prefillTicketNumber,
    trackedRequest,
}: Props) {
    const form = useForm({
        ticket_number: prefillTicketNumber || '',
        tracking_pin: '',
    });

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        form.post(trackingLookup.url(satker.slug), {
            preserveScroll: true,
        });
    };

    return (
        <PublicSatkerLayout
            satker={satker}
            subtitle="Pelacakan Status Layanan Publik"
        >
            <Head title={`Lacak Layanan — ${satker.name}`} />

            <div className="space-y-6">
                <div className="flex flex-col justify-between gap-4 rounded-2xl border bg-card p-5 shadow-xs sm:flex-row sm:items-end sm:p-6">
                    <div className="space-y-1">
                        <Badge className="bg-mayura-teal/15 text-mayura-teal hover:bg-mayura-teal/20">
                            Public Tracing · BPS {satker.code}
                        </Badge>
                        <h1 className="text-2xl font-bold tracking-tight text-mayura-navy sm:text-3xl dark:text-white">
                            Lacak Status Permintaan Layanan
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Masukkan Nomor Tiket dan PIN Lacak (4 digit terakhir
                            nomor WhatsApp pemohon).
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {trackedRequest && (
                            <Button
                                variant="outline"
                                className="min-h-11"
                                asChild
                            >
                                <Link
                                    href={trackingIndex.url(satker.slug, {
                                        query: { reset: 1 },
                                    })}
                                >
                                    <RotateCcw className="mr-1.5 size-4" />
                                    Cari Tiket Lain
                                </Link>
                            </Button>
                        )}
                        <Button
                            variant="outline"
                            className="min-h-11 border-mayura-navy/30 text-mayura-navy dark:text-white"
                            asChild
                        >
                            <Link href={createPublicRequest.url(satker.slug)}>
                                <Ticket className="mr-1.5 size-4 text-mayura-teal" />
                                Ajukan Permintaan Baru
                            </Link>
                        </Button>
                    </div>
                </div>

                {/* Form Pencarian Nomor Tiket + PIN */}
                <Card className="shadow-sm">
                    <CardHeader className="pb-4">
                        <CardTitle className="flex items-center gap-2 text-base">
                            <ShieldCheck className="size-5 text-mayura-teal" />
                            <span>Verifikasi Nomor Tiket &amp; PIN Lacak</span>
                        </CardTitle>
                        <CardDescription>
                            Demi privasi data pemohon, rincian layanan hanya
                            ditampilkan bila Nomor Tiket dan PIN cocok.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form
                            onSubmit={handleSearch}
                            className="grid gap-4 sm:grid-cols-12 sm:items-start"
                        >
                            <div className="grid gap-2 sm:col-span-6">
                                <Label htmlFor="track-ticket">
                                    Nomor Tiket *
                                </Label>
                                <Input
                                    id="track-ticket"
                                    value={form.data.ticket_number}
                                    onChange={(e) =>
                                        form.setData(
                                            'ticket_number',
                                            e.target.value.toUpperCase(),
                                        )
                                    }
                                    placeholder="PST-5271-2026-00001"
                                    className="min-h-[52px] font-mono text-base font-semibold uppercase"
                                    required
                                    data-test="track-ticket-input"
                                />
                                <InputError
                                    message={form.errors.ticket_number}
                                />
                            </div>

                            <div className="grid gap-2 sm:col-span-3">
                                <Label
                                    htmlFor="track-pin"
                                    className="flex items-center gap-1"
                                >
                                    <KeyRound className="size-3.5 text-mayura-gold" />
                                    <span>PIN Lacak *</span>
                                </Label>
                                <Input
                                    id="track-pin"
                                    value={form.data.tracking_pin}
                                    onChange={(e) =>
                                        form.setData(
                                            'tracking_pin',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="4 digit WA"
                                    className="min-h-[52px] font-mono text-base tracking-widest"
                                    maxLength={10}
                                    required
                                    data-test="track-pin-input"
                                />
                                <InputError
                                    message={form.errors.tracking_pin}
                                />
                            </div>

                            <div className="grid gap-2 sm:col-span-3">
                                <span
                                    aria-hidden="true"
                                    className="hidden text-sm sm:invisible sm:block"
                                >
                                    Aksi
                                </span>
                                <Button
                                    type="submit"
                                    className="min-h-[52px] w-full bg-mayura-navy text-base font-semibold text-white hover:bg-mayura-navy/90"
                                    disabled={form.processing}
                                    data-test="track-submit-btn"
                                >
                                    <Search className="mr-2 size-4" />
                                    {form.processing
                                        ? 'Mencari...'
                                        : 'Lacak Tiket'}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>

                {trackedRequest && (
                    <TrackingTimeline
                        ticket={trackedRequest}
                        satkerSlug={satker.slug}
                        interactivePublic={true}
                        showInternalDetails={false}
                    />
                )}
            </div>
        </PublicSatkerLayout>
    );
}
