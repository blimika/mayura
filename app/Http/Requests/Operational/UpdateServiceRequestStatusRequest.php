<?php

namespace App\Http\Requests\Operational;

use App\Enums\RequestStatusEnum;
use App\Models\ServiceRequest;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateServiceRequestStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        /** @var ServiceRequest|null $serviceRequest */
        $serviceRequest = $this->route('serviceRequest');
        $user = $this->user();

        if (! $serviceRequest instanceof ServiceRequest || $user === null || ! $user->can('updateStatus', $serviceRequest)) {
            return false;
        }

        if ($this->hasFile('result_file')) {
            return $user->can('uploadResult', $serviceRequest);
        }

        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('is_visible_to_visitor')) {
            $this->merge([
                'is_visible_to_visitor' => $this->boolean('is_visible_to_visitor', true),
            ]);
        }
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $targetStatus = (string) $this->input('status');
        $requiresPublicNote = in_array($targetStatus, [
            RequestStatusEnum::PERLU_REVISI->value,
            RequestStatusEnum::DITOLAK->value,
        ], true);

        return [
            'status' => ['required', Rule::enum(RequestStatusEnum::class)],
            'public_note' => [
                $requiresPublicNote ? 'required' : 'nullable',
                'string',
                'max:2000',
            ],
            'internal_note' => ['nullable', 'string', 'max:2000'],
            'is_visible_to_visitor' => ['nullable', 'boolean'],
            'result_file' => ['nullable', 'file', 'mimes:pdf,doc,docx,xls,xlsx,zip,jpg,jpeg,png', 'max:10240'],
        ];
    }
}
