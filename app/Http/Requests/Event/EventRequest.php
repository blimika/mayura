<?php

namespace App\Http\Requests\Event;

use App\Concerns\ResolvesTargetSatker;
use App\Concerns\ValidatesVisitHandler;
use App\Enums\EventInvitationModeEnum;
use App\Enums\EventRequirementStageEnum;
use App\Enums\EventStatusEnum;
use App\Models\Event;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class EventRequest extends FormRequest
{
    use ResolvesTargetSatker;
    use ValidatesVisitHandler;

    public function authorize(): bool
    {
        /** @var Event|null $event */
        $event = $this->route('event');

        return $event instanceof Event
            ? (bool) $this->user()?->can('update', $event)
            : (bool) $this->user()?->can('create', Event::class);
    }

    protected function prepareForValidation(): void
    {
        /** @var Event|null $event */
        $event = $this->route('event');
        $resolvedSatkerId = $this->resolveTargetSatkerId(
            $this->user(),
            $this->input('satker_id', $event?->satker_id),
        );

        $description = is_string($this->input('description')) ? trim($this->input('description')) : null;
        $startTime = is_string($this->input('start_time')) ? trim($this->input('start_time')) : $this->input('start_time');
        $endTime = is_string($this->input('end_time')) ? trim($this->input('end_time')) : $this->input('end_time');
        $unitId = $this->input('unit_id');
        $listMakerId = $this->input('list_maker_id');
        $attendancePdfPlace = is_string($this->input('attendance_pdf_place'))
            ? trim($this->input('attendance_pdf_place'))
            : null;
        $attendancePdfDate = is_string($this->input('attendance_pdf_date'))
            ? trim($this->input('attendance_pdf_date'))
            : null;
        $maxParticipants = $this->input('max_participants');
        $invitationMode = is_string($this->input('invitation_mode')) && trim($this->input('invitation_mode')) !== ''
            ? strtoupper(trim($this->input('invitation_mode')))
            : ($event?->invitation_mode->value ?? EventInvitationModeEnum::DIRECT->value);

        $payload = [
            'satker_id' => $resolvedSatkerId,
            'description' => $description !== '' ? $description : null,
            'start_time' => is_string($startTime) && strlen($startTime) >= 5 ? substr($startTime, 0, 5) : $startTime,
            'end_time' => is_string($endTime) && $endTime !== '' ? substr($endTime, 0, 5) : null,
            'unit_id' => is_numeric($unitId) ? (int) $unitId : null,
            'list_maker_id' => is_numeric($listMakerId) ? (int) $listMakerId : null,
            'attendance_pdf_place' => $attendancePdfPlace !== null && $attendancePdfPlace !== '' ? $attendancePdfPlace : null,
            'attendance_pdf_date' => $attendancePdfDate !== null && $attendancePdfDate !== '' ? $attendancePdfDate : null,
            'max_participants' => is_numeric($maxParticipants) && (int) $maxParticipants > 0 ? (int) $maxParticipants : null,
            'invitation_mode' => $invitationMode,
            'lock_institutions' => $this->has('lock_institutions')
                ? filter_var($this->input('lock_institutions'), FILTER_VALIDATE_BOOLEAN)
                : ($event?->lock_institutions ?? true),
            'requires_signature' => $this->has('requires_signature')
                ? filter_var($this->input('requires_signature'), FILTER_VALIDATE_BOOLEAN)
                : ($event instanceof Event ? $event->requires_signature : true),
            'status' => $this->input('status') ?: EventStatusEnum::ACTIVE->value,
        ];

        if ($this->has('institution_quotas') && is_array($this->input('institution_quotas'))) {
            $normalizedQuotas = [];
            foreach ($this->input('institution_quotas') as $index => $quotaItem) {
                if (! is_array($quotaItem)) {
                    continue;
                }
                $instName = is_string($quotaItem['institution_name'] ?? null) ? trim($quotaItem['institution_name']) : '';
                if ($instName === '') {
                    continue;
                }
                $normalizedQuotas[$index] = [
                    'id' => isset($quotaItem['id']) && is_numeric($quotaItem['id']) ? (int) $quotaItem['id'] : null,
                    'institution_name' => $instName,
                    'quota' => is_numeric($quotaItem['quota'] ?? null) ? max(1, (int) $quotaItem['quota']) : 1,
                ];
            }
            $payload['institution_quotas'] = array_values($normalizedQuotas);
        }

        if ($this->has('requirements') && is_array($this->input('requirements'))) {
            $normalizedRequirements = [];
            foreach ($this->input('requirements') as $index => $item) {
                if (! is_array($item)) {
                    continue;
                }
                $normalizedRequirements[$index] = [
                    'id' => isset($item['id']) && is_numeric($item['id']) ? (int) $item['id'] : null,
                    'title' => is_string($item['title'] ?? null) ? trim($item['title']) : '',
                    'category' => is_string($item['category'] ?? null) && trim($item['category']) !== ''
                        ? strtoupper(trim($item['category']))
                        : 'CUSTOM',
                    'stage' => is_string($item['stage'] ?? null) && $item['stage'] !== ''
                        ? $item['stage']
                        : EventRequirementStageEnum::PRE_EVENT->value,
                    'is_required' => filter_var($item['is_required'] ?? true, FILTER_VALIDATE_BOOLEAN),
                    'notes' => is_string($item['notes'] ?? null) && trim($item['notes']) !== ''
                        ? trim($item['notes'])
                        : null,
                    'external_url' => is_string($item['external_url'] ?? null) && trim($item['external_url']) !== ''
                        ? trim($item['external_url'])
                        : null,
                ];
            }
            $payload['requirements'] = $normalizedRequirements;
        }

        $this->merge($payload);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $satkerId = is_numeric($this->input('satker_id')) ? (int) $this->input('satker_id') : null;

        return [
            'satker_id' => ['required', 'integer', 'exists:satkers,id'],
            'title' => ['required', 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:2000'],
            'event_date' => ['required', 'date'],
            'start_time' => ['required', 'date_format:H:i'],
            'end_time' => ['nullable', 'date_format:H:i', 'after:start_time'],
            'location' => ['required', 'string', 'max:150'],
            'unit_id' => [
                'nullable',
                'integer',
                Rule::exists('units', 'id')->where(function ($query) use ($satkerId): void {
                    if ($satkerId !== null) {
                        $query->where('satker_id', $satkerId);
                    } else {
                        $query->whereRaw('1 = 0');
                    }
                }),
            ],
            'status' => ['required', Rule::enum(EventStatusEnum::class)],
            'list_maker_id' => $this->visitHandlerRules($satkerId),
            'attendance_pdf_place' => ['nullable', 'string', 'max:120'],
            'attendance_pdf_date' => ['nullable', 'date'],
            'max_participants' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'invitation_mode' => ['required', Rule::enum(EventInvitationModeEnum::class)],
            'lock_institutions' => ['boolean'],
            'requires_signature' => ['boolean'],
            'attendance_pdf_columns' => ['nullable', 'array'],
            'attendance_pdf_columns.*' => ['string', Rule::in(array_keys(Event::ATTENDANCE_PDF_COLUMN_LABELS))],
            'institution_quotas' => ['nullable', 'array', 'max:100'],
            'institution_quotas.*.id' => ['nullable', 'integer'],
            'institution_quotas.*.institution_name' => ['required', 'string', 'max:255'],
            'institution_quotas.*.quota' => ['required', 'integer', 'min:1', 'max:10000'],
            'requirements' => ['nullable', 'array', 'max:25'],
            'requirements.*.id' => ['nullable', 'integer'],
            'requirements.*.title' => ['required', 'string', 'max:150'],
            'requirements.*.category' => ['nullable', 'string', 'max:40'],
            'requirements.*.stage' => ['required', Rule::enum(EventRequirementStageEnum::class)],
            'requirements.*.is_required' => ['boolean'],
            'requirements.*.notes' => ['nullable', 'string', 'max:500'],
            'requirements.*.external_url' => ['nullable', 'url:http,https', 'max:1000'],
            'requirements.*.file' => [
                'nullable',
                'file',
                'mimes:pdf,doc,docx,xls,xlsx,ppt,pptx,jpg,jpeg,png,webp',
                'max:10240',
            ],
            'requirements.*.files' => ['nullable', 'array', 'max:20'],
            'requirements.*.files.*' => [
                'required',
                'file',
                'mimes:pdf,doc,docx,xls,xlsx,ppt,pptx,jpg,jpeg,png,webp',
                'max:10240',
            ],
        ];
    }
}
