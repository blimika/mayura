<?php

namespace App\Http\Requests\Master;

use App\Enums\RoleEnum;
use App\Models\Holiday;
use App\Models\Satker;
use App\Models\User;
use App\Support\SatkerContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class HolidayRequest extends FormRequest
{
    public function authorize(): bool
    {
        $actor = $this->user();

        return $actor instanceof User
            && $actor->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value]);
    }

    protected function prepareForValidation(): void
    {
        $description = is_string($this->input('description')) ? trim($this->input('description')) : null;

        $this->merge([
            'name' => is_string($this->input('name')) ? trim($this->input('name')) : $this->input('name'),
            'is_national' => $this->boolean('is_national', true),
            'description' => $description !== '' ? $description : null,
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var Holiday|null $holiday */
        $holiday = $this->route('holiday');
        $satker = ($holiday instanceof Holiday ? $holiday->satker : null)
            ?? SatkerContext::current()
            ?? SatkerContext::primarySatker();
        $satkerId = $satker instanceof Satker ? $satker->id : null;

        return [
            'holiday_date' => [
                'required',
                'date_format:Y-m-d',
                Rule::unique('holidays', 'holiday_date')
                    ->where('satker_id', $satkerId)
                    ->ignore($holiday?->id),
            ],
            'name' => ['required', 'string', 'min:3', 'max:150'],
            'is_national' => ['required', 'boolean'],
            'description' => ['nullable', 'string', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'holiday_date.required' => 'Tanggal hari libur wajib diisi.',
            'holiday_date.date_format' => 'Format tanggal hari libur harus YYYY-MM-DD.',
            'holiday_date.unique' => 'Tanggal tersebut sudah terdaftar sebagai hari libur pada satker ini.',
            'name.required' => 'Nama hari besar / libur wajib diisi.',
            'name.min' => 'Nama hari besar / libur minimal 3 karakter.',
            'name.max' => 'Nama hari besar / libur maksimal 150 karakter.',
        ];
    }
}
