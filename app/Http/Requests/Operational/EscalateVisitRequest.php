<?php

namespace App\Http\Requests\Operational;

use App\Enums\ServiceCategoryEnum;
use App\Models\Visit;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class EscalateVisitRequest extends FormRequest
{
    public function authorize(): bool
    {
        /** @var Visit|null $visit */
        $visit = $this->route('visit');

        return $visit instanceof Visit && (bool) $this->user()?->can('escalate', $visit);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var Visit|null $visit */
        $visit = $this->route('visit');
        $satkerId = $visit?->satker_id;

        return [
            'service_type_id' => [
                $visit?->service_type_id === null ? 'required' : 'nullable',
                'integer',
                Rule::exists('service_types', 'id')->where(function ($query) use ($satkerId): void {
                    if ($satkerId !== null) {
                        $query->where('satker_id', $satkerId)
                            ->where('category', ServiceCategoryEnum::PST->value)
                            ->where('is_active', true);
                    } else {
                        $query->whereRaw('1 = 0');
                    }
                }),
            ],
            'subject' => ['nullable', 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:5000'],
            'assigned_unit_id' => [
                'nullable',
                'integer',
                Rule::exists('units', 'id')->where(function ($query) use ($satkerId): void {
                    if ($satkerId !== null) {
                        $query->where('satker_id', $satkerId)->where('is_active', true);
                    } else {
                        $query->whereRaw('1 = 0');
                    }
                }),
            ],
            'assigned_to' => [
                'nullable',
                'integer',
                Rule::exists('users', 'id')->where(function ($query) use ($satkerId): void {
                    if ($satkerId !== null) {
                        $query->where('satker_id', $satkerId)->where('is_active', true);
                    } else {
                        $query->whereRaw('1 = 0');
                    }
                }),
            ],
        ];
    }
}
