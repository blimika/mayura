<?php

namespace App\Http\Requests\Operational;

use App\Concerns\VisitorProfileRules;
use App\Models\Visitor;
use App\Rules\WhatsAppNumber;
use App\Support\PhoneNormalizer;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateVisitorRequest extends FormRequest
{
    use VisitorProfileRules;

    public function authorize(): bool
    {
        /** @var Visitor|null $visitor */
        $visitor = $this->route('visitor');

        return $visitor instanceof Visitor && (bool) $this->user()?->can('update', $visitor);
    }

    protected function prepareForValidation(): void
    {
        $rawPhone = $this->input('phone_wa');

        if (is_string($rawPhone) && PhoneNormalizer::isValid($rawPhone)) {
            $this->merge([
                'phone_wa' => PhoneNormalizer::normalize($rawPhone),
            ]);
        }
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var Visitor|null $visitor */
        $visitor = $this->route('visitor');

        return [
            ...$this->visitorProfileRules(
                $visitor?->satker_id,
                $visitor?->occupation,
                $visitor?->education,
            ),
            'phone_wa' => [
                'required',
                'string',
                'min:8',
                'max:25',
                new WhatsAppNumber,
                Rule::unique('visitors', 'phone_wa')
                    ->where('satker_id', $visitor?->satker_id)
                    ->ignore($visitor?->id),
            ],
        ];
    }
}
