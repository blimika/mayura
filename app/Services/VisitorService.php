<?php

namespace App\Services;

use App\Enums\EducationEnum;
use App\Enums\GenderEnum;
use App\Enums\InstitutionTypeEnum;
use App\Enums\OccupationEnum;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;
use App\Models\Visitor;
use App\Support\PhoneNormalizer;
use App\Support\SatkerContext;

class VisitorService
{
    public function lookupByPhone(Satker $satker, string $phoneWa): ?Visitor
    {
        $rawTrimmed = trim($phoneWa);
        $normalized = PhoneNormalizer::normalize($rawTrimmed);

        if (strlen($normalized) < 6) {
            return null;
        }

        return Visitor::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->where(function ($query) use ($normalized, $rawTrimmed): void {
                $query->where('phone_wa', $normalized);

                if ($rawTrimmed !== '' && $rawTrimmed !== $normalized) {
                    $query->orWhere('phone_wa', $rawTrimmed);
                }
            })
            ->first();
    }

    /**
     * Upsert visitor profile scoped by (satker_id, phone_wa).
     *
     * @param  array<string, mixed>  $data
     */
    public function upsert(Satker $satker, array $data): Visitor
    {
        $normalizedPhone = PhoneNormalizer::normalize((string) $data['phone_wa']);
        $rawTrimmed = trim((string) $data['phone_wa']);

        return SatkerContext::forSatker($satker->id, function () use ($satker, $data, $normalizedPhone, $rawTrimmed): Visitor {
            $existing = Visitor::withoutGlobalScope(SatkerScope::class)
                ->where('satker_id', $satker->id)
                ->where(function ($query) use ($normalizedPhone, $rawTrimmed): void {
                    $query->where('phone_wa', $normalizedPhone);

                    if ($rawTrimmed !== '' && $rawTrimmed !== $normalizedPhone) {
                        $query->orWhere('phone_wa', $rawTrimmed);
                    }
                })
                ->first();

            $occupationValue = match (true) {
                ($data['occupation'] ?? null) instanceof OccupationEnum => $data['occupation']->value,
                isset($data['occupation']) && trim((string) $data['occupation']) !== '' => trim((string) $data['occupation']),
                default => null,
            };

            $educationValue = match (true) {
                ($data['education'] ?? null) instanceof EducationEnum => $data['education']->value,
                isset($data['education']) && trim((string) $data['education']) !== '' => trim((string) $data['education']),
                default => null,
            };

            $genderValue = match (true) {
                ($data['gender'] ?? null) instanceof GenderEnum => $data['gender']->value,
                isset($data['gender']) && $data['gender'] !== '' => (string) $data['gender'],
                default => null,
            };

            $institutionTypeValue = match (true) {
                ($data['institution_type'] ?? null) instanceof InstitutionTypeEnum => $data['institution_type']->value,
                isset($data['institution_type']) && trim((string) $data['institution_type']) !== '' => trim((string) $data['institution_type']),
                default => $existing?->institution_type->value ?? InstitutionTypeEnum::UMUM->value,
            };

            $attributes = [
                'satker_id' => $satker->id,
                'phone_wa' => $normalizedPhone,
                'full_name' => trim((string) $data['full_name']),
                'email' => array_key_exists('email', $data)
                    ? (isset($data['email']) && trim((string) $data['email']) !== ''
                        ? strtolower(trim((string) $data['email']))
                        : null)
                    : $existing?->email,
                'gender' => array_key_exists('gender', $data) ? $genderValue : $existing?->gender?->value,
                'birth_year' => array_key_exists('birth_year', $data)
                    ? (isset($data['birth_year']) && is_numeric($data['birth_year'])
                        ? (int) $data['birth_year']
                        : null)
                    : $existing?->birth_year,
                'institution_type' => $institutionTypeValue,
                'institution_name' => array_key_exists('institution_name', $data)
                    ? (isset($data['institution_name']) && trim((string) $data['institution_name']) !== ''
                        ? trim((string) $data['institution_name'])
                        : null)
                    : $existing?->institution_name,
                'occupation' => array_key_exists('occupation', $data) ? $occupationValue : $existing?->occupation?->value,
                'education' => array_key_exists('education', $data) ? $educationValue : $existing?->education?->value,
                'address' => array_key_exists('address', $data)
                    ? (isset($data['address']) && trim((string) $data['address']) !== ''
                        ? trim((string) $data['address'])
                        : null)
                    : $existing?->address,
            ];

            if ($existing instanceof Visitor) {
                $existing->update($attributes);

                return $existing->refresh();
            }

            return Visitor::query()->create($attributes);
        });
    }
}
