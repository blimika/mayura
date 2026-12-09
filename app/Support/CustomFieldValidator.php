<?php

namespace App\Support;

use App\Models\ServiceType;
use Illuminate\Validation\ValidationException;
use Illuminate\Validation\Validator;

class CustomFieldValidator
{
    /**
     * Validate and sanitize submitted custom_answers against a ServiceType's custom_fields schema.
     *
     * @param  array<string, mixed>  $rawAnswers
     * @return array<string, string>|null
     */
    public static function validateAndSanitize(
        ?ServiceType $serviceType,
        array $rawAnswers,
        ?Validator $validator = null,
    ): ?array {
        $schema = $serviceType?->custom_fields;

        if (! is_array($schema) || $schema === []) {
            return null;
        }

        /** @var array<string, string> $sanitized */
        $sanitized = [];
        /** @var array<string, list<string>> $errors */
        $errors = [];

        foreach ($schema as $field) {
            $key = isset($field['key']) ? trim((string) $field['key']) : '';
            if ($key === '') {
                continue;
            }

            $label = isset($field['label']) && trim((string) $field['label']) !== ''
                ? trim((string) $field['label'])
                : $key;
            $type = isset($field['type']) ? (string) $field['type'] : 'text';
            $required = (bool) ($field['required'] ?? false);
            $options = array_values(array_filter(
                array_map(static fn (mixed $opt): string => trim((string) $opt), (array) ($field['options'] ?? [])),
                static fn (string $opt): bool => $opt !== '',
            ));

            $rawValue = $rawAnswers[$key] ?? null;
            $trimmed = is_scalar($rawValue) ? trim((string) $rawValue) : '';

            if ($required && $trimmed === '') {
                $message = "Isian \"{$label}\" wajib diisi.";
                if ($validator !== null) {
                    $validator->errors()->add("custom_answers.{$key}", $message);
                } else {
                    $errors["custom_answers.{$key}"][] = $message;
                }

                continue;
            }

            if ($trimmed === '') {
                continue;
            }

            if (mb_strlen($trimmed) > 2000) {
                $message = "Isian \"{$label}\" maksimal 2000 karakter.";
                if ($validator !== null) {
                    $validator->errors()->add("custom_answers.{$key}", $message);
                } else {
                    $errors["custom_answers.{$key}"][] = $message;
                }

                continue;
            }

            if ($type === 'select' && $options !== [] && ! in_array($trimmed, $options, true)) {
                $message = "Pilihan untuk \"{$label}\" tidak valid.";
                if ($validator !== null) {
                    $validator->errors()->add("custom_answers.{$key}", $message);
                } else {
                    $errors["custom_answers.{$key}"][] = $message;
                }

                continue;
            }

            $sanitized[$key] = $trimmed;
        }

        if ($validator === null && $errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        return $sanitized === [] ? null : $sanitized;
    }

    /**
     * Pair persisted custom_answers with labels from ServiceType schema for UI display.
     *
     * @param  array<string, mixed>|null  $answers
     * @return list<array{key: string, label: string, value: string}>
     */
    public static function formatAnswersWithLabels(?ServiceType $serviceType, ?array $answers): array
    {
        if (! is_array($answers) || $answers === []) {
            return [];
        }

        /** @var array<string, string> $labelsByKey */
        $labelsByKey = [];
        $schema = $serviceType !== null ? ($serviceType->custom_fields ?? []) : [];
        foreach ($schema as $field) {
            if (isset($field['key'], $field['label'])) {
                $labelsByKey[(string) $field['key']] = (string) $field['label'];
            }
        }

        $formatted = [];
        foreach ($answers as $key => $value) {
            $trimmed = is_scalar($value) ? trim((string) $value) : '';
            if ($trimmed === '') {
                continue;
            }

            $keyStr = (string) $key;
            $formatted[] = [
                'key' => $keyStr,
                'label' => $labelsByKey[$keyStr] ?? ucwords(str_replace('_', ' ', $keyStr)),
                'value' => $trimmed,
            ];
        }

        return $formatted;
    }
}
