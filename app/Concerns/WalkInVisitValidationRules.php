<?php

namespace App\Concerns;

use App\Enums\VisitCategoryEnum;
use App\Enums\VisitPartyTypeEnum;
use App\Models\Scopes\SatkerScope;
use App\Models\ServiceType;
use App\Support\CustomFieldValidator;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

trait WalkInVisitValidationRules
{
    use VisitorProfileRules;

    /**
     * Build validation rules for walk-in guestbook / lobby visit registration.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    protected function walkInRules(?int $satkerId): array
    {
        $visitCategory = (string) $this->input('visit_category');

        return [
            ...$this->visitorProfileRules($satkerId),
            'visit_category' => [
                'required',
                Rule::in([
                    VisitCategoryEnum::PST->value,
                    VisitCategoryEnum::URUSAN_KANTOR->value,
                ]),
            ],
            'visit_party_type' => ['required', Rule::enum(VisitPartyTypeEnum::class)],
            'male_count' => ['nullable', 'required_if:visit_party_type,KELOMPOK', 'integer', 'min:0', 'max:1000'],
            'female_count' => ['nullable', 'required_if:visit_party_type,KELOMPOK', 'integer', 'min:0', 'max:1000'],
            'service_type_id' => [
                'required',
                'integer',
                Rule::exists('service_types', 'id')->where(function ($query) use ($satkerId, $visitCategory): void {
                    if ($satkerId !== null) {
                        $query->where('satker_id', $satkerId)
                            ->where('is_active', true);

                        if (in_array($visitCategory, [VisitCategoryEnum::PST->value, VisitCategoryEnum::URUSAN_KANTOR->value], true)) {
                            $query->where('category', $visitCategory);
                        }
                    } else {
                        $query->whereRaw('1 = 0');
                    }
                }),
            ],
            'target_unit_id' => [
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
            'target_employee_id' => [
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
            'purpose_detail' => ['required', 'string', 'max:2000'],
            'custom_answers' => ['nullable', 'array'],
            'custom_answers.*' => ['nullable', 'string', 'max:2000'],
            'attachment' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
            'photo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ];
    }

    protected function validatePartyCounts(Validator $validator): void
    {
        if ($this->input('visit_party_type') !== VisitPartyTypeEnum::KELOMPOK->value) {
            return;
        }

        $male = $this->input('male_count');
        $female = $this->input('female_count');

        if (is_numeric($male) && is_numeric($female) && ((int) $male + (int) $female) < 1) {
            $validator->errors()->add(
                'male_count',
                'Total jumlah pengunjung kelompok (laki-laki + perempuan) minimal 1 orang.',
            );
        }
    }

    protected function validateOfficeTarget(Validator $validator): void
    {
        if (
            $this->input('visit_category') === VisitCategoryEnum::URUSAN_KANTOR->value
            && ! $this->filled('target_unit_id')
            && ! $this->filled('target_employee_id')
        ) {
            $validator->errors()->add(
                'target_unit_id',
                'Pilih unit kerja atau pegawai tujuan kunjungan urusan kantor.',
            );
        }
    }

    protected function validateCustomAnswers(Validator $validator, ?int $satkerId): void
    {
        $serviceTypeId = $this->input('service_type_id');
        if ($satkerId === null || ! is_numeric($serviceTypeId)) {
            return;
        }

        $serviceType = ServiceType::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satkerId)
            ->find((int) $serviceTypeId);

        if (! $serviceType instanceof ServiceType) {
            return;
        }

        $rawAnswers = is_array($this->input('custom_answers'))
            ? $this->input('custom_answers')
            : [];

        CustomFieldValidator::validateAndSanitize($serviceType, $rawAnswers, $validator);
    }
}
