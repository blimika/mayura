<?php

namespace App\Http\Requests\Event;

use App\Concerns\ResolvesTargetSatker;
use App\Enums\EventRequirementStageEnum;
use App\Enums\EventStatusEnum;
use App\Models\Event;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class EventRequest extends FormRequest
{
    use ResolvesTargetSatker;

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

        $payload = [
            'satker_id' => $resolvedSatkerId,
            'description' => $description !== '' ? $description : null,
            'start_time' => is_string($startTime) && strlen($startTime) >= 5 ? substr($startTime, 0, 5) : $startTime,
            'end_time' => is_string($endTime) && $endTime !== '' ? substr($endTime, 0, 5) : null,
            'unit_id' => is_numeric($unitId) ? (int) $unitId : null,
            'status' => $this->input('status') ?: EventStatusEnum::ACTIVE->value,
        ];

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
            'requirements' => ['nullable', 'array', 'max:25'],
            'requirements.*.id' => ['nullable', 'integer'],
            'requirements.*.title' => ['required', 'string', 'max:150'],
            'requirements.*.category' => ['nullable', 'string', 'max:40'],
            'requirements.*.stage' => ['required', Rule::enum(EventRequirementStageEnum::class)],
            'requirements.*.is_required' => ['boolean'],
            'requirements.*.notes' => ['nullable', 'string', 'max:500'],
            'requirements.*.file' => [
                'nullable',
                'file',
                'mimes:pdf,doc,docx,xls,xlsx,ppt,pptx,jpg,jpeg,png,webp',
                'max:10240',
            ],
        ];
    }
}
