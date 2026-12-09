<?php

namespace App\Services;

use App\Enums\RequestStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\VisitCategoryEnum;
use App\Enums\VisitPartyTypeEnum;
use App\Models\Feedback;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Models\User;
use App\Models\Visit;
use App\Support\SatkerContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;

class ReportExportService
{
    /**
     * Resolve active Satker for Kop Satker header (null = Global Super Admin mode).
     */
    public function resolveHeaderSatker(User $actor): ?Satker
    {
        if (! SatkerContext::isMultiSatkerEnabled()) {
            return SatkerContext::primarySatker();
        }

        if (! $actor->hasRole(RoleEnum::SUPER_ADMIN)) {
            return $actor->satker ?? ($actor->satker_id ? Satker::query()->find($actor->satker_id) : null);
        }

        return SatkerContext::current();
    }

    /**
     * @param  array{date_from?: string, date_to?: string, visit_category?: string, request_status?: string}  $filters
     * @return list<array<string, scalar|null>>
     */
    public function getVisitsRows(array $filters): array
    {
        $dateFrom = $filters['date_from'] ?? '';
        $dateTo = $filters['date_to'] ?? '';
        $category = $filters['visit_category'] ?? '';

        return array_values(Visit::query()
            ->with([
                'satker:id,code,name',
                'visitor:id,full_name,phone_wa,institution_type,institution_name',
                'serviceType:id,name',
                'targetUnit:id,code,name',
                'targetEmployee:id,full_name',
                'handler:id,full_name',
            ])
            ->when($dateFrom !== '', fn (Builder $q) => $q->whereDate('checkin_at', '>=', $dateFrom))
            ->when($dateTo !== '', fn (Builder $q) => $q->whereDate('checkin_at', '<=', $dateTo))
            ->when(
                in_array($category, VisitCategoryEnum::values(), true),
                fn (Builder $q) => $q->where('visit_category', $category),
            )
            ->orderByDesc('checkin_at')
            ->orderByDesc('id')
            ->get()
            ->map(function (Visit $visit): array {
                $partyLabel = $visit->visit_party_type === VisitPartyTypeEnum::KELOMPOK
                    ? 'Kelompok ('.((int) $visit->male_count).'L / '.((int) $visit->female_count).'P)'
                    : 'Perorangan';

                return [
                    'visit_code' => $visit->visit_code,
                    'satker_code' => $visit->satker->code ?? '-',
                    'checkin_at' => $visit->checkin_at->format('d/m/Y H:i'),
                    'checkout_at' => $visit->checkout_at?->format('d/m/Y H:i') ?? '-',
                    'visitor_name' => $visit->visitor->full_name ?? '-',
                    'phone_wa' => $visit->visitor->phone_wa ?? '-',
                    'institution' => $visit->visitor
                        ? ($visit->visitor->institution_name
                            ? "{$visit->visitor->institution_type->value} ({$visit->visitor->institution_name})"
                            : $visit->visitor->institution_type->value)
                        : '-',
                    'category' => $visit->visit_category->value,
                    'party_type' => $partyLabel,
                    'service_name' => $visit->serviceType->name ?? $visit->purpose_detail ?? '-',
                    'target' => $visit->targetEmployee->full_name ?? $visit->targetUnit->name ?? '-',
                    'status' => $visit->status->label(),
                    'handler' => $visit->handler->full_name ?? '-',
                    'follow_up_note' => $visit->follow_up_note ?? '-',
                ];
            })
            ->all());
    }

    /**
     * @param  array{date_from?: string, date_to?: string, visit_category?: string, request_status?: string}  $filters
     * @return list<array<string, scalar|null>>
     */
    public function getServiceRequestsRows(array $filters): array
    {
        $dateFrom = $filters['date_from'] ?? '';
        $dateTo = $filters['date_to'] ?? '';
        $status = $filters['request_status'] ?? '';

        return array_values(ServiceRequest::query()
            ->with([
                'satker:id,code,name',
                'visitor:id,full_name,phone_wa,institution_name',
                'serviceType:id,name,sla_days',
                'assignedUnit:id,code,name',
                'assignee:id,full_name',
            ])
            ->when($dateFrom !== '', fn (Builder $q) => $q->whereDate('created_at', '>=', $dateFrom))
            ->when($dateTo !== '', fn (Builder $q) => $q->whereDate('created_at', '<=', $dateTo))
            ->when(
                in_array($status, RequestStatusEnum::values(), true),
                fn (Builder $q) => $q->where('current_status', $status),
            )
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get()
            ->map(function (ServiceRequest $req): array {
                $slaCompliance = 'Dalam Proses';
                if ($req->current_status === RequestStatusEnum::SELESAI) {
                    $onTime = $req->due_date === null
                        || ($req->completed_at !== null && $req->completed_at->toDateString() <= $req->due_date->toDateString());
                    $slaCompliance = $onTime ? 'Tepat Waktu' : 'Terlambat';
                } elseif ($req->current_status === RequestStatusEnum::DITOLAK) {
                    $slaCompliance = 'Ditolak';
                } elseif ($req->due_date !== null && now()->toDateString() > $req->due_date->toDateString()) {
                    $slaCompliance = 'Terlambat (Aktif)';
                }

                return [
                    'ticket_number' => $req->ticket_number,
                    'satker_code' => $req->satker->code ?? '-',
                    'created_at' => $req->created_at?->format('d/m/Y H:i') ?? '-',
                    'channel' => $req->channel->label(),
                    'visitor_name' => $req->visitor->full_name ?? '-',
                    'service_name' => $req->serviceType->name ?? '-',
                    'subject' => $req->subject,
                    'unit' => $req->assignedUnit ? "{$req->assignedUnit->code} - {$req->assignedUnit->name}" : 'Belum Disposisi',
                    'assignee' => $req->assignee->full_name ?? '-',
                    'due_date' => $req->due_date?->format('d/m/Y') ?? '-',
                    'completed_at' => $req->completed_at?->format('d/m/Y H:i') ?? '-',
                    'status' => $req->current_status->label(),
                    'sla_compliance' => $slaCompliance,
                ];
            })
            ->all());
    }

    /**
     * @param  array{date_from?: string, date_to?: string, visit_category?: string, request_status?: string}  $filters
     * @return list<array<string, scalar|null>>
     */
    public function getFeedbacksRows(array $filters): array
    {
        $dateFrom = $filters['date_from'] ?? '';
        $dateTo = $filters['date_to'] ?? '';

        return array_values(Feedback::query()
            ->with([
                'satker:id,code,name',
                'visit.visitor:id,full_name',
                'visit.serviceType:id,name',
                'serviceRequest.visitor:id,full_name',
                'serviceRequest.serviceType:id,name',
            ])
            ->when($dateFrom !== '', fn (Builder $q) => $q->whereDate('created_at', '>=', $dateFrom))
            ->when($dateTo !== '', fn (Builder $q) => $q->whereDate('created_at', '<=', $dateTo))
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get()
            ->map(function (Feedback $fb): array {
                $isVisit = $fb->visit_id !== null;
                $sourceType = $isVisit ? 'Kunjungan Lobi' : 'Tiket Layanan';
                $refCode = $isVisit
                    ? ($fb->visit->visit_code ?? '-')
                    : ($fb->serviceRequest->ticket_number ?? '-');
                $visitorName = $isVisit
                    ? ($fb->visit->visitor->full_name ?? '-')
                    : ($fb->serviceRequest->visitor->full_name ?? '-');
                $serviceName = $isVisit
                    ? ($fb->visit->serviceType->name ?? $fb->visit?->visit_category->label() ?? '-')
                    : ($fb->serviceRequest->serviceType->name ?? '-');

                return [
                    'created_at' => $fb->created_at instanceof Carbon ? $fb->created_at->format('d/m/Y H:i') : '-',
                    'satker_code' => $fb->satker->code ?? '-',
                    'source_type' => $sourceType,
                    'reference_code' => $refCode,
                    'visitor_name' => $visitorName,
                    'service_name' => $serviceName,
                    'staff_rating' => $fb->staff_rating ?? $fb->rating,
                    'facility_rating' => $fb->facility_rating ?? $fb->rating,
                    'rating' => $fb->rating,
                    'comment' => $fb->comment ?? '-',
                ];
            })
            ->all());
    }
}
