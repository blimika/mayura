<?php

namespace App\Http\Requests\Master;

use App\Concerns\ResolvesTargetSatker;
use App\Models\Unit;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class UnitRequest extends FormRequest
{
    use ResolvesTargetSatker;

    public function authorize(): bool
    {
        /** @var Unit|null $unit */
        $unit = $this->route('unit');

        return $unit instanceof Unit
            ? (bool) $this->user()?->can('update', $unit)
            : (bool) $this->user()?->can('create', Unit::class);
    }

    protected function prepareForValidation(): void
    {
        /** @var Unit|null $unit */
        $unit = $this->route('unit');
        $resolvedSatkerId = $this->resolveTargetSatkerId(
            $this->user(),
            $this->input('satker_id', $unit?->satker_id),
        );

        $this->merge([
            'satker_id' => $resolvedSatkerId,
            'code' => is_string($this->input('code')) ? Str::upper(trim($this->input('code'))) : $this->input('code'),
            'is_pst' => $this->boolean('is_pst', false),
            'is_active' => $this->boolean('is_active', true),
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var Unit|null $unit */
        $unit = $this->route('unit');
        $satkerId = $this->input('satker_id');

        return [
            'satker_id' => ['required', 'integer', 'exists:satkers,id'],
            'code' => [
                'required',
                'string',
                'max:20',
                Rule::unique('units', 'code')
                    ->where('satker_id', $satkerId)
                    ->ignore($unit?->id),
            ],
            'name' => ['required', 'string', 'max:100'],
            'is_pst' => ['required', 'boolean'],
            'is_active' => ['required', 'boolean'],
        ];
    }
}
