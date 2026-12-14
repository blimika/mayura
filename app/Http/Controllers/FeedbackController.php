<?php

namespace App\Http\Controllers;

use App\Enums\RequestStatusEnum;
use App\Enums\VisitStatusEnum;
use App\Http\Requests\Public\StoreFeedbackRequest;
use App\Models\Feedback;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;
use App\Models\ServiceRequest;
use App\Models\Visit;
use App\Support\SatkerContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class FeedbackController extends Controller
{
    public function create(Request $request, Satker $satker): Response
    {
        abort_unless($satker->is_active, 404);

        $visitCode = strtoupper(trim((string) $request->query('visit', '')));
        $ticketNumber = strtoupper(trim((string) $request->query('ticket', '')));

        $surveyTarget = null;
        $lookupError = null;

        if ($visitCode !== '' || $ticketNumber !== '') {
            $lookupCode = $visitCode !== '' ? $visitCode : $ticketNumber;
            $visit = null;
            $serviceRequest = null;

            if ($visitCode !== '') {
                $visit = Visit::withoutGlobalScope(SatkerScope::class)
                    ->with(['visitor:id,full_name', 'serviceType:id,name', 'handler:id,full_name', 'feedbacks'])
                    ->where('satker_id', $satker->id)
                    ->where('visit_code', $visitCode)
                    ->first();

                if (! $visit instanceof Visit) {
                    $serviceRequest = ServiceRequest::withoutGlobalScope(SatkerScope::class)
                        ->with(['visitor:id,full_name', 'serviceType:id,name', 'assignee:id,full_name', 'feedbacks'])
                        ->where('satker_id', $satker->id)
                        ->where('ticket_number', $visitCode)
                        ->first();
                }
            } else {
                $serviceRequest = ServiceRequest::withoutGlobalScope(SatkerScope::class)
                    ->with(['visitor:id,full_name', 'serviceType:id,name', 'assignee:id,full_name', 'feedbacks'])
                    ->where('satker_id', $satker->id)
                    ->where('ticket_number', $ticketNumber)
                    ->first();

                if (! $serviceRequest instanceof ServiceRequest) {
                    $visit = Visit::withoutGlobalScope(SatkerScope::class)
                        ->with(['visitor:id,full_name', 'serviceType:id,name', 'handler:id,full_name', 'feedbacks'])
                        ->where('satker_id', $satker->id)
                        ->where('visit_code', $ticketNumber)
                        ->first();
                }
            }

            if ($visit instanceof Visit) {
                $existingFeedback = $visit->feedbacks->first();
                $surveyTarget = [
                    'type' => 'visit',
                    'code' => $visit->visit_code,
                    'service_name' => $visit->serviceType->name ?? $visit->visit_category->label(),
                    'subject' => $visit->purpose_detail ?: "Kunjungan {$visit->visit_category->label()}",
                    'visitor_name' => $visit->visitor->full_name ?? null,
                    'handler_name' => $visit->handler?->full_name,
                    'status' => $visit->status->value,
                    'is_eligible' => $visit->status === VisitStatusEnum::SELESAI,
                    'ineligible_reason' => $visit->status === VisitStatusEnum::SELESAI
                        ? null
                        : 'Survei kepuasan hanya dapat diisi setelah kunjungan berstatus SELESAI.',
                    'already_submitted' => $existingFeedback instanceof Feedback,
                    'existing_rating' => $existingFeedback?->rating,
                    'existing_staff_rating' => $existingFeedback instanceof Feedback
                        ? ($existingFeedback->staff_rating ?? (int) round((float) $existingFeedback->rating))
                        : null,
                    'existing_facility_rating' => $existingFeedback instanceof Feedback
                        ? ($existingFeedback->facility_rating ?? (int) round((float) $existingFeedback->rating))
                        : null,
                    'existing_comment' => $existingFeedback?->comment,
                ];
            } elseif ($serviceRequest instanceof ServiceRequest) {
                $existingFeedback = $serviceRequest->feedbacks->first();
                $surveyTarget = [
                    'type' => 'ticket',
                    'code' => $serviceRequest->ticket_number,
                    'service_name' => $serviceRequest->serviceType->name ?? 'Layanan PST',
                    'subject' => $serviceRequest->subject,
                    'visitor_name' => $serviceRequest->visitor->full_name ?? null,
                    'handler_name' => $serviceRequest->assignee?->full_name,
                    'status' => $serviceRequest->current_status->value,
                    'is_eligible' => $serviceRequest->current_status === RequestStatusEnum::SELESAI,
                    'ineligible_reason' => $serviceRequest->current_status === RequestStatusEnum::SELESAI
                        ? null
                        : 'Survei kepuasan hanya dapat diisi setelah permintaan layanan berstatus SELESAI.',
                    'already_submitted' => $existingFeedback instanceof Feedback,
                    'existing_rating' => $existingFeedback?->rating,
                    'existing_staff_rating' => $existingFeedback instanceof Feedback
                        ? ($existingFeedback->staff_rating ?? (int) round((float) $existingFeedback->rating))
                        : null,
                    'existing_facility_rating' => $existingFeedback instanceof Feedback
                        ? ($existingFeedback->facility_rating ?? (int) round((float) $existingFeedback->rating))
                        : null,
                    'existing_comment' => $existingFeedback?->comment,
                ];
            } else {
                $lookupError = $visitCode !== ''
                    ? "Kode kunjungan {$lookupCode} tidak ditemukan pada {$satker->name}."
                    : "Nomor tiket {$lookupCode} tidak ditemukan pada {$satker->name}.";
            }
        }

        return Inertia::render('public/feedback', [
            'satker' => [
                'id' => $satker->id,
                'code' => $satker->code,
                'slug' => $satker->slug,
                'name' => $satker->name,
                'address' => $satker->address,
                'phone' => $satker->phone,
                'email' => $satker->email,
                'logo_url' => $satker->logo_url,
            ],
            'queryVisitCode' => $visitCode,
            'queryTicketNumber' => $ticketNumber,
            'surveyTarget' => $surveyTarget,
            'lookupError' => $lookupError,
            'feedbackReceipt' => $request->session()->get('feedbackReceipt'),
        ]);
    }

    public function store(StoreFeedbackRequest $request, Satker $satker): RedirectResponse
    {
        abort_unless($satker->is_active, 404);

        $visitCode = strtoupper(trim((string) ($request->validated('visit_code') ?? '')));
        $ticketNumber = strtoupper(trim((string) ($request->validated('ticket_number') ?? '')));
        $staffRating = (int) $request->validated('staff_rating');
        $facilityRating = (int) $request->validated('facility_rating');
        $rating = round(($staffRating + $facilityRating) / 2, 2);
        $comment = isset($request->validated()['comment']) && trim((string) $request->validated()['comment']) !== ''
            ? trim((string) $request->validated()['comment'])
            : null;

        return SatkerContext::forSatker($satker->id, function () use ($satker, $visitCode, $ticketNumber, $rating, $staffRating, $facilityRating, $comment): RedirectResponse {
            return DB::transaction(function () use ($satker, $visitCode, $ticketNumber, $rating, $staffRating, $facilityRating, $comment): RedirectResponse {
                $visit = null;
                $serviceRequest = null;

                if ($visitCode !== '') {
                    $visit = Visit::withoutGlobalScope(SatkerScope::class)
                        ->where('satker_id', $satker->id)
                        ->where('visit_code', $visitCode)
                        ->lockForUpdate()
                        ->first();

                    if (! $visit instanceof Visit) {
                        throw ValidationException::withMessages([
                            'visit_code' => ['Kode kunjungan tidak ditemukan pada satker ini.'],
                        ]);
                    }

                    if ($visit->status !== VisitStatusEnum::SELESAI) {
                        throw ValidationException::withMessages([
                            'visit_code' => ['Survei kepuasan hanya dapat diisi setelah kunjungan selesai dilayani.'],
                        ]);
                    }

                    if (Feedback::withoutGlobalScope(SatkerScope::class)->where('visit_id', $visit->id)->exists()) {
                        throw ValidationException::withMessages([
                            'visit_code' => ['Kunjungan ini sudah pernah dinilai sebelumnya.'],
                        ]);
                    }
                } else {
                    $serviceRequest = ServiceRequest::withoutGlobalScope(SatkerScope::class)
                        ->where('satker_id', $satker->id)
                        ->where('ticket_number', $ticketNumber)
                        ->lockForUpdate()
                        ->first();

                    if (! $serviceRequest instanceof ServiceRequest) {
                        throw ValidationException::withMessages([
                            'ticket_number' => ['Nomor tiket layanan tidak ditemukan pada satker ini.'],
                        ]);
                    }

                    if ($serviceRequest->current_status !== RequestStatusEnum::SELESAI) {
                        throw ValidationException::withMessages([
                            'ticket_number' => ['Survei kepuasan hanya dapat diisi setelah permintaan layanan berstatus SELESAI.'],
                        ]);
                    }

                    if (Feedback::withoutGlobalScope(SatkerScope::class)->where('request_id', $serviceRequest->id)->exists()) {
                        throw ValidationException::withMessages([
                            'ticket_number' => ['Tiket layanan ini sudah pernah dinilai sebelumnya.'],
                        ]);
                    }
                }

                $feedback = Feedback::query()->create([
                    'satker_id' => $satker->id,
                    'visit_id' => $visit?->id,
                    'request_id' => $serviceRequest?->id,
                    'rating' => $rating,
                    'staff_rating' => $staffRating,
                    'facility_rating' => $facilityRating,
                    'comment' => $comment,
                    'created_at' => now(),
                ]);

                $referenceCode = $visit instanceof Visit
                    ? $visit->visit_code
                    : $serviceRequest->ticket_number;

                $queryParams = $visit instanceof Visit
                    ? ['satker' => $satker->slug, 'visit' => $visit->visit_code]
                    : ['satker' => $satker->slug, 'ticket' => $serviceRequest->ticket_number];

                return to_route('public.feedback.create', $queryParams)->with('feedbackReceipt', [
                    'reference_code' => $referenceCode,
                    'rating' => $feedback->rating,
                    'staff_rating' => $feedback->staff_rating,
                    'facility_rating' => $feedback->facility_rating,
                    'comment' => $feedback->comment,
                    'submitted_at' => $feedback->created_at?->toIso8601String(),
                    'updated' => false,
                ]);
            });
        });
    }

    public function update(StoreFeedbackRequest $request, Satker $satker): RedirectResponse
    {
        abort_unless($satker->is_active, 404);

        $visitCode = strtoupper(trim((string) ($request->validated('visit_code') ?? '')));
        $ticketNumber = strtoupper(trim((string) ($request->validated('ticket_number') ?? '')));
        $staffRating = (int) $request->validated('staff_rating');
        $facilityRating = (int) $request->validated('facility_rating');
        $rating = round(($staffRating + $facilityRating) / 2, 2);
        $comment = isset($request->validated()['comment']) && trim((string) $request->validated()['comment']) !== ''
            ? trim((string) $request->validated()['comment'])
            : null;

        return SatkerContext::forSatker($satker->id, function () use ($satker, $visitCode, $ticketNumber, $rating, $staffRating, $facilityRating, $comment): RedirectResponse {
            return DB::transaction(function () use ($satker, $visitCode, $ticketNumber, $rating, $staffRating, $facilityRating, $comment): RedirectResponse {
                $visit = null;
                $serviceRequest = null;

                if ($visitCode !== '') {
                    $visit = Visit::withoutGlobalScope(SatkerScope::class)
                        ->where('satker_id', $satker->id)
                        ->where('visit_code', $visitCode)
                        ->lockForUpdate()
                        ->first();

                    if (! $visit instanceof Visit) {
                        throw ValidationException::withMessages([
                            'visit_code' => ['Kode kunjungan tidak ditemukan pada satker ini.'],
                        ]);
                    }

                    if ($visit->status !== VisitStatusEnum::SELESAI) {
                        throw ValidationException::withMessages([
                            'visit_code' => ['Survei kepuasan hanya dapat diubah untuk kunjungan yang telah selesai dilayani.'],
                        ]);
                    }

                    $feedback = Feedback::withoutGlobalScope(SatkerScope::class)
                        ->where('visit_id', $visit->id)
                        ->lockForUpdate()
                        ->first();

                    if (! $feedback instanceof Feedback) {
                        throw ValidationException::withMessages([
                            'visit_code' => ['Kunjungan ini belum memiliki penilaian untuk diperbarui.'],
                        ]);
                    }
                } else {
                    $serviceRequest = ServiceRequest::withoutGlobalScope(SatkerScope::class)
                        ->where('satker_id', $satker->id)
                        ->where('ticket_number', $ticketNumber)
                        ->lockForUpdate()
                        ->first();

                    if (! $serviceRequest instanceof ServiceRequest) {
                        throw ValidationException::withMessages([
                            'ticket_number' => ['Nomor tiket layanan tidak ditemukan pada satker ini.'],
                        ]);
                    }

                    if ($serviceRequest->current_status !== RequestStatusEnum::SELESAI) {
                        throw ValidationException::withMessages([
                            'ticket_number' => ['Survei kepuasan hanya dapat diubah untuk permintaan layanan yang berstatus SELESAI.'],
                        ]);
                    }

                    $feedback = Feedback::withoutGlobalScope(SatkerScope::class)
                        ->where('request_id', $serviceRequest->id)
                        ->lockForUpdate()
                        ->first();

                    if (! $feedback instanceof Feedback) {
                        throw ValidationException::withMessages([
                            'ticket_number' => ['Tiket layanan ini belum memiliki penilaian untuk diperbarui.'],
                        ]);
                    }
                }

                $feedback->update([
                    'rating' => $rating,
                    'staff_rating' => $staffRating,
                    'facility_rating' => $facilityRating,
                    'comment' => $comment,
                ]);

                $referenceCode = $visit instanceof Visit
                    ? $visit->visit_code
                    : $serviceRequest->ticket_number;

                $queryParams = $visit instanceof Visit
                    ? ['satker' => $satker->slug, 'visit' => $visit->visit_code]
                    : ['satker' => $satker->slug, 'ticket' => $serviceRequest->ticket_number];

                return to_route('public.feedback.create', $queryParams)->with('feedbackReceipt', [
                    'reference_code' => $referenceCode,
                    'rating' => $feedback->rating,
                    'staff_rating' => $feedback->staff_rating,
                    'facility_rating' => $feedback->facility_rating,
                    'comment' => $feedback->comment,
                    'submitted_at' => $feedback->created_at?->toIso8601String(),
                    'updated' => true,
                ]);
            });
        });
    }
}
