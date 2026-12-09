<?php

namespace App\Http\Requests\Public;

use App\Models\Satker;
use App\Support\SatkerContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StoreFeedbackRequest extends FormRequest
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
            'visit_code' => ['nullable', 'string', 'max:35'],
            'ticket_number' => ['nullable', 'string', 'max:35'],
            'staff_rating' => ['required', 'integer', 'min:1', 'max:5'],
            'facility_rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['nullable', 'string', 'max:2000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'staff_rating.required' => 'Nilai untuk petugas kami wajib dipilih (1–5 bintang).',
            'facility_rating.required' => 'Nilai untuk sarana dan prasarana kami wajib dipilih (1–5 bintang).',
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $hasVisit = trim((string) $this->input('visit_code', '')) !== '';
            $hasTicket = trim((string) $this->input('ticket_number', '')) !== '';

            if (! $hasVisit && ! $hasTicket) {
                $validator->errors()->add(
                    'reference_code',
                    'Kode kunjungan atau nomor tiket layanan wajib disertakan untuk mengisi survei.',
                );
            }
        });
    }
}
