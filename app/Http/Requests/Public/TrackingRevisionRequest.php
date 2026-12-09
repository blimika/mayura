<?php

namespace App\Http\Requests\Public;

use App\Models\Satker;
use App\Support\SatkerContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class TrackingRevisionRequest extends FormRequest
{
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
        return [
            'ticket_number' => ['required', 'string', 'max:35'],
            'tracking_pin' => ['required', 'string', 'min:4', 'max:10'],
            'revision_note' => ['nullable', 'string', 'max:2000'],
            'attachment' => ['nullable', 'file', 'mimes:pdf,doc,docx,jpg,jpeg,png', 'max:5120'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if (trim((string) $this->input('revision_note', '')) === '' && ! $this->hasFile('attachment')) {
                $validator->errors()->add(
                    'revision_note',
                    'Unggah dokumen perbaikan atau isi catatan balasan untuk melanjutkan.',
                );
            }
        });
    }
}
