<?php

namespace App\Http\Requests\Operational;

use App\Concerns\ResolvesTargetSatker;
use App\Concerns\WalkInVisitValidationRules;
use App\Enums\VisitPartyTypeEnum;
use App\Models\Visit;
use App\Services\WorkingDayService;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StoreVisitRequest extends FormRequest
{
    use ResolvesTargetSatker, WalkInVisitValidationRules;

    public function authorize(): bool
    {
        return (bool) $this->user()?->can('create', Visit::class);
    }

    protected function prepareForValidation(): void
    {
        $resolvedSatkerId = $this->resolveTargetSatkerId(
            $this->user(),
            $this->input('satker_id'),
        );
        $partyType = $this->input('visit_party_type');

        $this->merge([
            'satker_id' => $resolvedSatkerId,
            'visit_party_type' => is_string($partyType) && $partyType !== ''
                ? $partyType
                : VisitPartyTypeEnum::PERORANGAN->value,
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $satkerId = is_numeric($this->input('satker_id')) ? (int) $this->input('satker_id') : null;

        return [
            'satker_id' => ['required', 'integer', 'exists:satkers,id'],
            ...$this->walkInRules($satkerId),
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $satkerId = is_numeric($this->input('satker_id')) ? (int) $this->input('satker_id') : null;

            if ($satkerId !== null) {
                /** @var WorkingDayService $workingDayService */
                $workingDayService = app(WorkingDayService::class);
                $officeStatus = $workingDayService->getOfficeStatus($satkerId);
                if (! $officeStatus['is_open']) {
                    $validator->errors()->add('office_closed', $officeStatus['message']);
                }
            }

            $this->validateOfficeTarget($validator);
            $this->validatePartyCounts($validator);
            $this->validateCustomAnswers($validator, $satkerId);
        });
    }
}
