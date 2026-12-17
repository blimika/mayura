<?php

namespace App\Services;

use App\Enums\EducationEnum;
use App\Enums\OccupationEnum;
use App\Models\Satker;

class VisitorOptionService
{
    /**
     * @return list<string>
     */
    public function defaultOccupations(): array
    {
        return OccupationEnum::values();
    }

    /**
     * @return list<string>
     */
    public function defaultEducations(): array
    {
        return EducationEnum::values();
    }

    /**
     * @return list<string>
     */
    public function occupationsFor(?Satker $satker): array
    {
        if ($satker instanceof Satker && ! array_key_exists('occupation_options', $satker->getAttributes())) {
            $satker = Satker::query()->find($satker->id);
        }

        $custom = $satker?->occupation_options;
        if (is_array($custom) && count($custom) > 0) {
            $sanitized = $this->sanitize($custom);
            if (count($sanitized) > 0) {
                return $sanitized;
            }
        }

        return $this->defaultOccupations();
    }

    /**
     * @return list<string>
     */
    public function educationsFor(?Satker $satker): array
    {
        if ($satker instanceof Satker && ! array_key_exists('education_options', $satker->getAttributes())) {
            $satker = Satker::query()->find($satker->id);
        }

        $custom = $satker?->education_options;
        if (is_array($custom) && count($custom) > 0) {
            $sanitized = $this->sanitize($custom);
            if (count($sanitized) > 0) {
                return $sanitized;
            }
        }

        return $this->defaultEducations();
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    public function occupationSelectOptions(?Satker $satker, ?string $includeExisting = null): array
    {
        return $this->toSelectOptions($this->occupationsFor($satker), $includeExisting);
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    public function educationSelectOptions(?Satker $satker, ?string $includeExisting = null): array
    {
        return $this->toSelectOptions($this->educationsFor($satker), $includeExisting);
    }

    /**
     * Sanitize, trim, and deduplicate (case-insensitively) an ordered list of option labels.
     *
     * @param  array<int, mixed>  $items
     * @return list<string>
     */
    public function sanitize(array $items): array
    {
        $result = [];
        $seen = [];

        foreach ($items as $item) {
            if (! is_string($item)) {
                continue;
            }

            $clean = trim(preg_replace('/\s+/', ' ', $item) ?? $item);
            if ($clean === '') {
                continue;
            }

            $clean = mb_substr($clean, 0, 80);
            $key = mb_strtolower($clean);
            if (isset($seen[$key])) {
                continue;
            }

            $seen[$key] = true;
            $result[] = $clean;
        }

        return $result;
    }

    /**
     * @param  list<string>  $values
     * @return list<array{value: string, label: string}>
     */
    private function toSelectOptions(array $values, ?string $includeExisting = null): array
    {
        $list = $values;
        if (is_string($includeExisting) && trim($includeExisting) !== '' && ! in_array($includeExisting, $list, true)) {
            $list[] = $includeExisting;
        }

        return array_map(
            fn (string $value): array => [
                'value' => $value,
                'label' => $value,
            ],
            $list,
        );
    }
}
