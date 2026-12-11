<?php

namespace App\Concerns;

use App\Enums\GenderEnum;
use App\Enums\InstitutionTypeEnum;
use App\Models\Satker;
use App\Rules\WhatsAppNumber;
use App\Services\VisitorOptionService;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Validation\Rule;

trait VisitorProfileRules
{
    /**
     * Validation rules for visitor identity payload used by guestbook and online requests.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    protected function visitorProfileRules(
        Satker|int|null $satker = null,
        ?string $preserveOccupation = null,
        ?string $preserveEducation = null,
    ): array {
        $resolvedSatker = $satker instanceof Satker
            ? $satker
            : (is_int($satker) ? Satker::query()->find($satker) : null);

        /** @var VisitorOptionService $optionService */
        $optionService = app(VisitorOptionService::class);
        $allowedOccupations = $optionService->occupationsFor($resolvedSatker);
        if (is_string($preserveOccupation) && trim($preserveOccupation) !== '' && ! in_array($preserveOccupation, $allowedOccupations, true)) {
            $allowedOccupations[] = $preserveOccupation;
        }

        $allowedEducations = $optionService->educationsFor($resolvedSatker);
        if (is_string($preserveEducation) && trim($preserveEducation) !== '' && ! in_array($preserveEducation, $allowedEducations, true)) {
            $allowedEducations[] = $preserveEducation;
        }

        return [
            'phone_wa' => ['required', 'string', 'min:8', 'max:25', new WhatsAppNumber],
            'full_name' => ['required', 'string', 'max:120'],
            'email' => ['nullable', 'email', 'max:120'],
            'gender' => ['nullable', Rule::enum(GenderEnum::class)],
            'birth_year' => ['nullable', 'integer', 'min:1920', 'max:'.now()->year],
            'institution_type' => ['nullable', Rule::enum(InstitutionTypeEnum::class)],
            'institution_name' => ['nullable', 'string', 'max:150'],
            'occupation' => ['nullable', 'string', 'max:80', Rule::in($allowedOccupations)],
            'education' => ['nullable', 'string', 'max:80', Rule::in($allowedEducations)],
            'address' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
