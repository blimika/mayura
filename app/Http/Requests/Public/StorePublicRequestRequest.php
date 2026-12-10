<?php

namespace App\Http\Requests\Public;

use App\Concerns\VisitorProfileRules;
use App\Enums\ServiceCategoryEnum;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;
use App\Models\ServiceType;
use App\Support\SatkerContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StorePublicRequestRequest extends FormRequest
{
    use VisitorProfileRules;

    public function authorize(): bool
    {
        /** @var Satker|null $satker */
        $satker = $this->route('satker');

        return SatkerContext::isPublicSatkerAllowed($satker);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var Satker|null $satker */
        $satker = $this->route('satker');
        $satkerId = $satker?->id;

        return [
            ...$this->visitorProfileRules($satker),
            'service_type_id' => [
                'required',
                'integer',
                Rule::exists('service_types', 'id')->where(function ($query) use ($satkerId): void {
                    if ($satkerId !== null) {
                        $query->where('satker_id', $satkerId)
                            ->where('category', ServiceCategoryEnum::PST->value)
                            ->where('is_active', true);
                    } else {
                        $query->whereRaw('1 = 0');
                    }
                }),
            ],
            'subject' => ['required', 'string', 'max:200'],
            'description' => ['required', 'string', 'max:5000'],
            'attachment' => ['nullable', 'file', 'mimes:pdf,doc,docx,jpg,jpeg,png', 'max:5120'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            /** @var Satker|null $satker */
            $satker = $this->route('satker');
            $serviceTypeId = $this->input('service_type_id');

            if (! $satker instanceof Satker || ! is_numeric($serviceTypeId)) {
                return;
            }

            $serviceType = ServiceType::withoutGlobalScope(SatkerScope::class)
                ->where('satker_id', $satker->id)
                ->find((int) $serviceTypeId);

            if ($serviceType instanceof ServiceType && $serviceType->requires_document && ! $this->hasFile('attachment')) {
                $validator->errors()->add(
                    'attachment',
                    'Dokumen pendukung wajib diunggah untuk jenis layanan ini (PDF/DOC/DOCX/JPG/PNG maks 5MB).',
                );
            }
        });
    }
}
