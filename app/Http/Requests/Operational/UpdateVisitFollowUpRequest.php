<?php

namespace App\Http\Requests\Operational;

use App\Concerns\ValidatesVisitHandler;
use App\Models\Visit;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateVisitFollowUpRequest extends FormRequest
{
    use ValidatesVisitHandler;

    public function authorize(): bool
    {
        /** @var Visit|null $visit */
        $visit = $this->route('visit');

        return $visit instanceof Visit && (bool) $this->user()?->can('update', $visit);
    }

    protected function prepareForValidation(): void
    {
        $handledBy = $this->input('handled_by');

        $this->merge([
            'handled_by' => is_numeric($handledBy) ? (int) $handledBy : null,
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var Visit|null $visit */
        $visit = $this->route('visit');

        return [
            'handled_by' => $this->visitHandlerRules($visit?->satker_id),
            'follow_up_note' => ['nullable', 'string', 'max:5000'],
        ];
    }
}
