<?php

namespace App\Http\Requests\Public;

use App\Concerns\WalkInVisitValidationRules;
use App\Enums\GenderEnum;
use App\Enums\InstitutionTypeEnum;
use App\Enums\VisitPartyTypeEnum;
use App\Models\Satker;
use App\Services\VisitorOptionService;
use App\Services\WorkingDayService;
use App\Support\SatkerContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class PublicGuestbookRequest extends FormRequest
{
    use WalkInVisitValidationRules;

    public function authorize(): bool
    {
        /** @var Satker|null $satker */
        $satker = $this->route('satker');

        return SatkerContext::isPublicSatkerAllowed($satker);
    }

    protected function prepareForValidation(): void
    {
        $partyType = $this->input('visit_party_type');

        $this->merge([
            'visit_party_type' => is_string($partyType) && $partyType !== ''
                ? $partyType
                : VisitPartyTypeEnum::PERORANGAN->value,
            'institution_type' => $this->input('institution_type') ?: null,
            'gender' => $this->input('gender') ?: null,
            'education' => $this->input('education') ?: null,
            'occupation' => $this->input('occupation') ?: null,
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var Satker|null $satker */
        $satker = $this->route('satker');
        /** @var VisitorOptionService $optionService */
        $optionService = app(VisitorOptionService::class);

        return [
            ...$this->walkInRules($satker?->id),
            'institution_type' => ['nullable', Rule::enum(InstitutionTypeEnum::class)],
            'gender' => ['required', Rule::enum(GenderEnum::class)],
            'education' => ['required', 'string', 'max:80', Rule::in($optionService->educationsFor($satker))],
            'occupation' => ['required', 'string', 'max:80', Rule::in($optionService->occupationsFor($satker))],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            /** @var Satker|null $satker */
            $satker = $this->route('satker');

            if ($satker instanceof Satker) {
                /** @var WorkingDayService $workingDayService */
                $workingDayService = app(WorkingDayService::class);
                $officeStatus = $workingDayService->getOfficeStatus($satker);
                if (! $officeStatus['is_open']) {
                    $validator->errors()->add('office_closed', $officeStatus['message']);
                }
            }

            $this->validateOfficeTarget($validator);
            $this->validatePartyCounts($validator);
            $this->validateCustomAnswers($validator, $satker?->id);
        });
    }
}
