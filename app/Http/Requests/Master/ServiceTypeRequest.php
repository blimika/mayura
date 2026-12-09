<?php

namespace App\Http\Requests\Master;

use App\Concerns\ResolvesTargetSatker;
use App\Enums\ServiceCategoryEnum;
use App\Models\ServiceType;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class ServiceTypeRequest extends FormRequest
{
    use ResolvesTargetSatker;

    public function authorize(): bool
    {
        /** @var ServiceType|null $serviceType */
        $serviceType = $this->route('service_type');

        return $serviceType instanceof ServiceType
            ? (bool) $this->user()?->can('update', $serviceType)
            : (bool) $this->user()?->can('create', ServiceType::class);
    }

    protected function prepareForValidation(): void
    {
        /** @var ServiceType|null $serviceType */
        $serviceType = $this->route('service_type');
        $resolvedSatkerId = $this->resolveTargetSatkerId(
            $this->user(),
            $this->input('satker_id', $serviceType?->satker_id),
        );

        $rawCustomFields = $this->input('custom_fields');
        $normalizedCustomFields = null;

        if (is_array($rawCustomFields) && $rawCustomFields !== []) {
            $normalizedCustomFields = [];
            foreach ($rawCustomFields as $field) {
                if (! is_array($field)) {
                    continue;
                }

                $type = isset($field['type']) ? (string) $field['type'] : 'text';
                $label = trim((string) ($field['label'] ?? ''));
                $rawKey = trim((string) ($field['key'] ?? ''));
                $keySource = $rawKey !== '' ? $rawKey : $label;
                $normalizedKey = Str::of($keySource)->lower()->snake()->replaceMatches('/[^a-z0-9_]+/', '_')->trim('_')->toString();

                $options = [];
                if ($type === 'select') {
                    $rawOptions = $field['options'] ?? [];
                    if (is_string($rawOptions)) {
                        $rawOptions = explode(',', $rawOptions);
                    }
                    if (is_array($rawOptions)) {
                        $options = array_values(array_filter(
                            array_map(static fn (mixed $opt): string => trim((string) $opt), $rawOptions),
                            static fn (string $opt): bool => $opt !== '',
                        ));
                    }
                }

                $normalizedCustomFields[] = [
                    'key' => $normalizedKey,
                    'label' => $label,
                    'type' => $type,
                    'options' => $options,
                    'required' => filter_var($field['required'] ?? false, FILTER_VALIDATE_BOOLEAN),
                ];
            }

            if ($normalizedCustomFields === []) {
                $normalizedCustomFields = null;
            }
        }

        $sortOrderInput = $this->input('sort_order');

        $this->merge([
            'satker_id' => $resolvedSatkerId,
            'requires_document' => $this->boolean('requires_document', false),
            'is_active' => $this->boolean('is_active', true),
            'sort_order' => is_numeric($sortOrderInput) ? (int) $sortOrderInput : 0,
            'custom_fields' => $normalizedCustomFields,
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'satker_id' => ['required', 'integer', 'exists:satkers,id'],
            'category' => ['required', Rule::enum(ServiceCategoryEnum::class)],
            'name' => ['required', 'string', 'max:120'],
            'sla_days' => ['required', 'integer', 'min:1', 'max:365'],
            'requires_document' => ['required', 'boolean'],
            'sort_order' => ['required', 'integer', 'min:0', 'max:65535'],
            'custom_fields' => ['nullable', 'array', 'max:25'],
            'custom_fields.*.key' => ['required', 'string', 'max:60', 'regex:/^[a-z0-9_]+$/'],
            'custom_fields.*.label' => ['required', 'string', 'max:120'],
            'custom_fields.*.type' => ['required', Rule::in(['text', 'textarea', 'select'])],
            'custom_fields.*.options' => ['nullable', 'array', 'max:50'],
            'custom_fields.*.options.*' => ['required', 'string', 'max:120'],
            'custom_fields.*.required' => ['required', 'boolean'],
            'is_active' => ['required', 'boolean'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $customFields = $this->input('custom_fields');
            if (! is_array($customFields)) {
                return;
            }

            /** @var list<string> $seenKeys */
            $seenKeys = [];

            foreach ($customFields as $index => $field) {
                if (! is_array($field)) {
                    continue;
                }

                $key = (string) ($field['key'] ?? '');
                if ($key !== '') {
                    if (in_array($key, $seenKeys, true)) {
                        $validator->errors()->add(
                            "custom_fields.{$index}.key",
                            "Key '{$key}' tidak boleh duplikat dalam satu layanan.",
                        );
                    }
                    $seenKeys[] = $key;
                }

                if (($field['type'] ?? 'text') === 'select' && empty($field['options'])) {
                    $validator->errors()->add(
                        "custom_fields.{$index}.options",
                        'Minimal 1 opsi pilihan wajib diisi untuk tipe select.',
                    );
                }
            }
        });
    }
}
