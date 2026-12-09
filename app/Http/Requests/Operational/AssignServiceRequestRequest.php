<?php

namespace App\Http\Requests\Operational;

use App\Models\ServiceRequest;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AssignServiceRequestRequest extends FormRequest
{
    public function authorize(): bool
    {
        /** @var ServiceRequest|null $serviceRequest */
        $serviceRequest = $this->route('serviceRequest');

        return $serviceRequest instanceof ServiceRequest && (bool) $this->user()?->can('assign', $serviceRequest);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var ServiceRequest|null $serviceRequest */
        $serviceRequest = $this->route('serviceRequest');
        $satkerId = $serviceRequest?->satker_id;

        return [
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
            'internal_note' => ['nullable', 'string', 'max:2000'],
            'public_note' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
