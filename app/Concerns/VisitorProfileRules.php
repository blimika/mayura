<?php

namespace App\Concerns;

use App\Enums\EducationEnum;
use App\Enums\GenderEnum;
use App\Enums\InstitutionTypeEnum;
use App\Enums\OccupationEnum;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Validation\Rule;

trait VisitorProfileRules
{
    /**
     * Validation rules for visitor identity payload used by guestbook and online requests.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    protected function visitorProfileRules(): array
    {
        return [
            'phone_wa' => ['required', 'string', 'min:8', 'max:20'],
            'full_name' => ['required', 'string', 'max:120'],
            'email' => ['nullable', 'email', 'max:120'],
            'gender' => ['nullable', Rule::enum(GenderEnum::class)],
            'birth_year' => ['nullable', 'integer', 'min:1920', 'max:'.now()->year],
            'institution_type' => ['required', Rule::enum(InstitutionTypeEnum::class)],
            'institution_name' => ['nullable', 'string', 'max:150'],
            'occupation' => ['nullable', Rule::enum(OccupationEnum::class)],
            'education' => ['nullable', Rule::enum(EducationEnum::class)],
            'address' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
