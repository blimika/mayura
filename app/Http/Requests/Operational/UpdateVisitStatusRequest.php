<?php

namespace App\Http\Requests\Operational;

use App\Concerns\ValidatesVisitHandler;
use App\Enums\VisitStatusEnum;
use App\Models\Visit;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateVisitStatusRequest extends FormRequest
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
            'status' => ['required', Rule::enum(VisitStatusEnum::class)],
            'handled_by' => $this->visitHandlerRules($visit?->satker_id),
            'follow_up_note' => ['nullable', 'string', 'max:5000'],
        ];
    }
}
