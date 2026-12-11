<?php

namespace App\Http\Requests\Event;

use App\Models\Event;
use App\Rules\WhatsAppNumber;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreInvitationRequest extends FormRequest
{
    public function authorize(): bool
    {
        /** @var Event|null $event */
        $event = $this->route('event');

        return $event instanceof Event && (bool) $this->user()?->can('manageParticipants', $event);
    }

    protected function prepareForValidation(): void
    {
        $gender = strtoupper(trim((string) $this->input('invitee_gender', '')));
        if (in_array($gender, ['LAKI-LAKI', 'LAKI', 'PRIA', 'M', 'MALE'], true)) {
            $gender = 'L';
        } elseif (in_array($gender, ['PEREMPUAN', 'WANITA', 'F', 'FEMALE'], true)) {
            $gender = 'P';
        }

        $email = trim((string) $this->input('invitee_email', ''));
        $institution = trim((string) $this->input('invitee_institution', ''));
        $position = trim((string) $this->input('invitee_position', ''));
        $quotaId = $this->input('event_institution_quota_id');

        $this->merge([
            'invitee_name' => trim((string) $this->input('invitee_name', '')),
            'invitee_gender' => $gender,
            'invitee_institution' => $institution !== '' ? $institution : null,
            'invitee_position' => $position !== '' ? $position : null,
            'invitee_phone_wa' => trim((string) $this->input('invitee_phone_wa', '')),
            'invitee_email' => $email !== '' ? $email : null,
            'event_institution_quota_id' => is_numeric($quotaId) ? (int) $quotaId : null,
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'invitee_name' => ['required', 'string', 'max:120'],
            'invitee_gender' => ['required', 'in:L,P'],
            'invitee_institution' => ['nullable', 'string', 'max:255'],
            'invitee_position' => ['nullable', 'string', 'max:150'],
            'invitee_phone_wa' => ['required', 'string', 'min:8', 'max:25', new WhatsAppNumber],
            'invitee_email' => ['nullable', 'email', 'max:150'],
            'event_institution_quota_id' => ['nullable', 'integer'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'invitee_name.required' => 'Nama lengkap peserta wajib diisi.',
            'invitee_gender.required' => 'Jenis kelamin wajib dipilih.',
            'invitee_gender.in' => 'Jenis kelamin harus Laki-laki (L) atau Perempuan (P).',
            'invitee_phone_wa.required' => 'Nomor WhatsApp wajib diisi.',
            'invitee_email.email' => 'Format alamat email tidak valid.',
        ];
    }
}
