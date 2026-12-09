<?php

namespace App\Http\Requests\Master;

use App\Models\Satker;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class SatkerRequest extends FormRequest
{
    public function authorize(): bool
    {
        /** @var Satker|null $satker */
        $satker = $this->route('satker');

        return $satker instanceof Satker
            ? (bool) $this->user()?->can('update', $satker)
            : (bool) $this->user()?->can('create', Satker::class);
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'code' => is_string($this->input('code')) ? trim($this->input('code')) : $this->input('code'),
            'slug' => is_string($this->input('slug')) ? Str::slug(trim($this->input('slug'))) : $this->input('slug'),
            'is_active' => $this->boolean('is_active', true),
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var Satker|null $satker */
        $satker = $this->route('satker');

        return [
            'code' => ['required', 'string', 'max:10', Rule::unique('satkers', 'code')->ignore($satker?->id)],
            'slug' => ['required', 'string', 'max:60', 'alpha_dash', Rule::unique('satkers', 'slug')->ignore($satker?->id)],
            'name' => ['required', 'string', 'max:150'],
            'address' => ['required', 'string'],
            'phone' => ['required', 'string', 'max:30'],
            'logo_url' => ['nullable', 'string', 'max:255'],
            'is_active' => ['required', 'boolean'],
        ];
    }
}
