import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    CheckCircle2,
    MessageSquareHeart,
    Pencil,
    Save,
    Search,
    Send,
    X,
} from 'lucide-react';
import { useState } from 'react';
import { DualFeedbackRatingFields } from '@/components/DualFeedbackRatingFields';
import InputError from '@/components/input-error';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
import {
    create as createFeedback,
    store as storeFeedback,
    update as updateFeedback,
} from '@/routes/public/feedback';
import type { FeedbackReceipt, PublicSatkerInfo, SurveyTarget } from '@/types';

type Props = {
    satker: PublicSatkerInfo;
    queryVisitCode: string;
    queryTicketNumber: string;
    surveyTarget: SurveyTarget | null;
    lookupError: string | null;
    feedbackReceipt?: FeedbackReceipt | null;
};

export default function PublicFeedback({
    satker,
    queryVisitCode,
    queryTicketNumber,
    surveyTarget,
    lookupError,
    feedbackReceipt,
}: Props) {
    const [refType, setRefType] = useState<'ticket' | 'visit'>(
        queryVisitCode ? 'visit' : 'ticket',
    );
    const [refCode, setRefCode] = useState(
        queryVisitCode || queryTicketNumber || '',
    );

    const [isEditing, setIsEditing] = useState(false);

    const form = useForm({
        visit_code: surveyTarget?.type === 'visit' ? surveyTarget.code : '',
        ticket_number: surveyTarget?.type === 'ticket' ? surveyTarget.code : '',
        staff_rating: surveyTarget?.existing_staff_rating ?? 5,
        facility_rating: surveyTarget?.existing_facility_rating ?? 5,
        comment: surveyTarget?.existing_comment ?? '',
    });

    const startEditing = () => {
        if (!surveyTarget) return;
        form.setData({
            visit_code: surveyTarget.type === 'visit' ? surveyTarget.code : '',
            ticket_number:
                surveyTarget.type === 'ticket' ? surveyTarget.code : '',
            staff_rating:
                surveyTarget.existing_staff_rating ??
                Math.round(surveyTarget.existing_rating ?? 5),
            facility_rating:
                surveyTarget.existing_facility_rating ??
                Math.round(surveyTarget.existing_rating ?? 5),
            comment: surveyTarget.existing_comment ?? '',
        });
        form.clearErrors();
        setIsEditing(true);
    };

    const handleFindTarget = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = refCode.trim().toUpperCase();
        if (!trimmed) {
            return;
        }

        const effectiveType: 'ticket' | 'visit' = trimmed.startsWith('VIS-')
            ? 'visit'
            : trimmed.startsWith('PST-') || trimmed.startsWith('REQ-')
              ? 'ticket'
              : refType;

        if (effectiveType !== refType) {
            setRefType(effectiveType);
        }

        router.get(
            createFeedback.url(satker.slug, {
                query:
                    effectiveType === 'visit'
                        ? { visit: trimmed }
                        : { ticket: trimmed },
            }),
            {},
            { preserveScroll: true },
        );
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!surveyTarget) {
            return;
        }

        form.transform((data) => ({
            ...data,
            visit_code: surveyTarget.type === 'visit' ? surveyTarget.code : '',
            ticket_number:
                surveyTarget.type === 'ticket' ? surveyTarget.code : '',
        }));

        if (surveyTarget.already_submitted && isEditing) {
            form.put(updateFeedback.url(satker.slug), {
                preserveScroll: true,
                onSuccess: () => setIsEditing(false),
            });

            return;
        }

        form.post(storeFeedback.url(satker.slug), {
            preserveScroll: true,
        });
    };

    return (
        <PublicSatkerLayout
            satker={satker}
            subtitle="Survei Kepuasan Masyarakat"
        >
            <Head title={`Survei Kepuasan — ${satker.name}`} />

            <div className="mx-auto max-w-2xl space-y-6">
                <div className="space-y-1">
                    <Badge variant="outline">
                        Survei Kepuasan Layanan · {satker.code}
                    </Badge>
                    <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight sm:text-3xl">
                        <MessageSquareHeart className="size-7 text-rose-500" />
                        <span>Survei Kepuasan Masyarakat</span>
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Berikan penilaian Anda terhadap pelayanan di{' '}
                        {satker.name} untuk membantu kami meningkatkan kualitas
                        layanan publik.
                    </p>
                </div>

                {feedbackReceipt && (
                    <Alert
                        className="border-emerald-500/60 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-100"
                        data-test="feedback-receipt"
                    >
                        <CheckCircle2 className="size-5 text-emerald-600" />
                        <AlertTitle>
                            {feedbackReceipt.updated
                                ? 'Penilaian Anda Berhasil Diperbarui!'
                                : 'Terima Kasih atas Penilaian Anda!'}
                        </AlertTitle>
                        <AlertDescription>
                            Survei untuk referensi{' '}
                            <strong className="font-mono">
                                {feedbackReceipt.reference_code}
                            </strong>{' '}
                            telah berhasil disimpan (Petugas:{' '}
                            <strong>
                                {feedbackReceipt.staff_rating ??
                                    feedbackReceipt.rating}{' '}
                                / 5
                            </strong>
                            , Sarana &amp; Prasarana:{' '}
                            <strong>
                                {feedbackReceipt.facility_rating ??
                                    feedbackReceipt.rating}{' '}
                                / 5
                            </strong>
                            , Rata-rata:{' '}
                            <strong>{feedbackReceipt.rating} / 5</strong>).
                        </AlertDescription>
                    </Alert>
                )}

                {lookupError && (
                    <Alert variant="destructive">
                        <AlertTriangle className="size-5" />
                        <AlertTitle>Data Tidak Ditemukan</AlertTitle>
                        <AlertDescription>{lookupError}</AlertDescription>
                    </Alert>
                )}

                {!surveyTarget ? (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">
                                Cari Kunjungan atau Tiket Layanan Selesai
                            </CardTitle>
                            <CardDescription>
                                Masukkan Kode Kunjungan (`VIS-...`) atau Nomor
                                Tiket (`PST-...` / `REQ-...`) yang telah selesai
                                dilayani.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form
                                onSubmit={handleFindTarget}
                                className="space-y-4"
                            >
                                <div className="flex gap-2">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={
                                            refType === 'ticket'
                                                ? 'default'
                                                : 'outline'
                                        }
                                        onClick={() => setRefType('ticket')}
                                    >
                                        Nomor Tiket
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={
                                            refType === 'visit'
                                                ? 'default'
                                                : 'outline'
                                        }
                                        onClick={() => setRefType('visit')}
                                    >
                                        Kode Kunjungan
                                    </Button>
                                </div>

                                <div className="flex gap-2">
                                    <Input
                                        value={refCode}
                                        onChange={(e) =>
                                            setRefCode(
                                                e.target.value.toUpperCase(),
                                            )
                                        }
                                        placeholder={
                                            refType === 'visit'
                                                ? 'VIS-5271-20261209-001'
                                                : 'PST-5271-2026-00001'
                                        }
                                        className="font-mono uppercase"
                                        required
                                        data-test="survey-ref-input"
                                    />
                                    <Button
                                        type="submit"
                                        data-test="survey-lookup-btn"
                                    >
                                        <Search className="mr-1.5 size-4" />
                                        Cek
                                    </Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>
                ) : (
                    <Card data-test="survey-form-card">
                        <CardHeader>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <Badge variant="outline" className="font-mono">
                                    {surveyTarget.code}
                                </Badge>
                                <Badge variant="secondary">
                                    {surveyTarget.status}
                                </Badge>
                            </div>
                            <CardTitle className="pt-1 text-lg">
                                {surveyTarget.service_name}
                            </CardTitle>
                            <CardDescription>
                                {surveyTarget.subject}
                                {surveyTarget.visitor_name
                                    ? ` · ${surveyTarget.visitor_name}`
                                    : ''}
                                {surveyTarget.handler_name
                                    ? ` · Petugas: ${surveyTarget.handler_name}`
                                    : ''}
                            </CardDescription>
                        </CardHeader>

                        <CardContent className="space-y-5">
                            {surveyTarget.already_submitted && !isEditing ? (
                                <div className="space-y-4">
                                    <Alert className="border-emerald-500/60 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-100">
                                        <CheckCircle2 className="size-5 text-emerald-600" />
                                        <AlertTitle>
                                            Survei Sudah Diisi
                                        </AlertTitle>
                                        <AlertDescription className="space-y-1">
                                            <p>
                                                Penilaian untuk referensi ini
                                                sudah tercatat (Petugas:{' '}
                                                <strong>
                                                    {surveyTarget.existing_staff_rating ??
                                                        surveyTarget.existing_rating}{' '}
                                                    / 5
                                                </strong>
                                                , Sarana &amp; Prasarana:{' '}
                                                <strong>
                                                    {surveyTarget.existing_facility_rating ??
                                                        surveyTarget.existing_rating}{' '}
                                                    / 5
                                                </strong>
                                                , Rata-rata:{' '}
                                                <strong>
                                                    {
                                                        surveyTarget.existing_rating
                                                    }{' '}
                                                    / 5
                                                </strong>
                                                ).
                                            </p>
                                            {surveyTarget.existing_comment && (
                                                <p className="text-xs italic">
                                                    &ldquo;
                                                    {
                                                        surveyTarget.existing_comment
                                                    }
                                                    &rdquo;
                                                </p>
                                            )}
                                        </AlertDescription>
                                    </Alert>

                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            asChild
                                        >
                                            <Link
                                                href={createFeedback.url(
                                                    satker.slug,
                                                )}
                                            >
                                                Ganti Kode Referensi
                                            </Link>
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={startEditing}
                                            data-test="edit-feedback-btn"
                                        >
                                            <Pencil className="mr-1.5 size-4" />
                                            Edit / Perbaiki Penilaian
                                        </Button>
                                    </div>
                                </div>
                            ) : !surveyTarget.is_eligible ? (
                                <Alert variant="destructive">
                                    <AlertTriangle className="size-5" />
                                    <AlertTitle>Belum Dapat Dinilai</AlertTitle>
                                    <AlertDescription>
                                        {surveyTarget.ineligible_reason}
                                    </AlertDescription>
                                </Alert>
                            ) : (
                                <form
                                    onSubmit={handleSubmit}
                                    className="space-y-5"
                                >
                                    <DualFeedbackRatingFields
                                        staffRating={form.data.staff_rating}
                                        facilityRating={
                                            form.data.facility_rating
                                        }
                                        onStaffRatingChange={(value) =>
                                            form.setData('staff_rating', value)
                                        }
                                        onFacilityRatingChange={(value) =>
                                            form.setData(
                                                'facility_rating',
                                                value,
                                            )
                                        }
                                        staffError={form.errors.staff_rating}
                                        facilityError={
                                            form.errors.facility_rating
                                        }
                                    />
                                    <InputError
                                        message={
                                            form.errors.visit_code ||
                                            form.errors.ticket_number
                                        }
                                    />

                                    <div className="grid gap-2">
                                        <Label htmlFor="fb-comment">
                                            Komentar / Saran Perbaikan
                                            (Opsional)
                                        </Label>
                                        <textarea
                                            id="fb-comment"
                                            value={form.data.comment}
                                            onChange={(e) =>
                                                form.setData(
                                                    'comment',
                                                    e.target.value,
                                                )
                                            }
                                            rows={3}
                                            placeholder="Tuliskan kesan atau masukan Anda terhadap kecepatan dan keramahan pelayanan..."
                                            className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                                            data-test="feedback-comment-input"
                                        />
                                        <InputError
                                            message={form.errors.comment}
                                        />
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        {isEditing ? (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() =>
                                                    setIsEditing(false)
                                                }
                                                disabled={form.processing}
                                                data-test="cancel-edit-feedback-btn"
                                            >
                                                <X className="mr-1.5 size-4" />
                                                Batal
                                            </Button>
                                        ) : (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                asChild
                                            >
                                                <Link
                                                    href={createFeedback.url(
                                                        satker.slug,
                                                    )}
                                                >
                                                    Ganti Kode Referensi
                                                </Link>
                                            </Button>
                                        )}
                                        <Button
                                            type="submit"
                                            disabled={form.processing}
                                            data-test="submit-feedback-btn"
                                        >
                                            {isEditing ? (
                                                <>
                                                    <Save className="mr-1.5 size-4" />
                                                    {form.processing
                                                        ? 'Menyimpan...'
                                                        : 'Simpan Perubahan Penilaian'}
                                                </>
                                            ) : (
                                                <>
                                                    <Send className="mr-1.5 size-4" />
                                                    {form.processing
                                                        ? 'Mengirim...'
                                                        : 'Kirim Penilaian'}
                                                </>
                                            )}
                                        </Button>
                                    </div>
                                </form>
                            )}
                        </CardContent>
                    </Card>
                )}
            </div>
        </PublicSatkerLayout>
    );
}
