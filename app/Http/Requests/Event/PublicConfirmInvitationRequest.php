<?php

namespace App\Http\Requests\Event;

use App\Rules\WhatsAppNumber;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class PublicConfirmInvitationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $normalizeGender = static function (mixed $raw): string {
            $gender = strtoupper(trim((string) ($raw ?? '')));
            if (in_array($gender, ['LAKI-LAKI', 'LAKI', 'PRIA', 'M', 'MALE'], true)) {
                return 'L';
            }
            if (in_array($gender, ['PEREMPUAN', 'WANITA', 'F', 'FEMALE'], true)) {
                return 'P';
            }

            return $gender;
        };

        $email = trim((string) $this->input('invitee_email', ''));
        $institution = trim((string) $this->input('invitee_institution', ''));
        $position = trim((string) $this->input('invitee_position', ''));
        $quotaId = $this->input('event_institution_quota_id');

        $merged = [
            'invitee_name' => trim((string) $this->input('invitee_name', '')),
            'invitee_gender' => $normalizeGender($this->input('invitee_gender')),
            'invitee_institution' => $institution !== '' ? $institution : null,
            'invitee_position' => $position !== '' ? $position : null,
            'invitee_phone_wa' => trim((string) $this->input('invitee_phone_wa', '')),
            'invitee_email' => $email !== '' ? $email : null,
            'event_institution_quota_id' => is_numeric($quotaId) ? (int) $quotaId : null,
        ];

        $rawParticipants = $this->input('participants');
        if (is_array($rawParticipants)) {
            $normalizedParticipants = [];
            foreach ($rawParticipants as $item) {
                if (! is_array($item)) {
                    continue;
                }
                $itemPos = trim((string) ($item['invitee_position'] ?? ''));
                $itemPhone = trim((string) ($item['invitee_phone_wa'] ?? ''));
                $itemEmail = trim((string) ($item['invitee_email'] ?? ''));
                $normalizedParticipants[] = [
                    'invitee_name' => trim((string) ($item['invitee_name'] ?? '')),
                    'invitee_gender' => $normalizeGender($item['invitee_gender'] ?? ''),
                    'invitee_position' => $itemPos !== '' ? $itemPos : null,
                    'invitee_phone_wa' => $itemPhone !== '' ? $itemPhone : null,
                    'invitee_email' => $itemEmail !== '' ? $itemEmail : null,
                ];
            }
            $merged['participants'] = $normalizedParticipants;
        }

        $this->merge($merged);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $hasParticipantsArray = is_array($this->input('participants')) && count($this->input('participants')) > 0;

        if ($hasParticipantsArray) {
            return [
                'event_institution_quota_id' => ['nullable', 'integer'],
                'invitee_institution' => ['nullable', 'string', 'max:255'],
                'invitee_phone_wa' => ['required', 'string', 'min:8', 'max:25', new WhatsAppNumber],
                'invitee_email' => ['nullable', 'email', 'max:150'],
                'participants' => ['required', 'array', 'min:1', 'max:50'],
                'participants.*.invitee_name' => ['required', 'string', 'max:120'],
                'participants.*.invitee_gender' => ['required', 'in:L,P'],
                'participants.*.invitee_position' => ['nullable', 'string', 'max:150'],
                'participants.*.invitee_phone_wa' => ['nullable', 'string', 'min:8', 'max:25', new WhatsAppNumber],
                'participants.*.invitee_email' => ['nullable', 'email', 'max:150'],
            ];
        }

        return [
            'invitee_name' => ['required', 'string', 'max:120'],
            'invitee_gender' => ['required', 'in:L,P'],
            'event_institution_quota_id' => ['nullable', 'integer'],
            'invitee_institution' => ['nullable', 'string', 'max:255'],
            'invitee_position' => ['nullable', 'string', 'max:150'],
            'invitee_phone_wa' => ['required', 'string', 'min:8', 'max:25', new WhatsAppNumber],
            'invitee_email' => ['nullable', 'email', 'max:150'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'invitee_name.required' => 'Nama lengkap wajib diisi.',
            'invitee_gender.required' => 'Jenis kelamin wajib dipilih.',
            'invitee_gender.in' => 'Jenis kelamin harus Laki-laki (L) atau Perempuan (P).',
            'invitee_phone_wa.required' => 'Nomor WhatsApp wajib diisi.',
            'invitee_email.email' => 'Format alamat email tidak valid.',
            'participants.required' => 'Minimal 1 peserta wajib diisi.',
            'participants.min' => 'Minimal 1 peserta wajib diisi.',
            'participants.*.invitee_name.required' => 'Nama lengkap setiap peserta wajib diisi.',
            'participants.*.invitee_gender.required' => 'Jenis kelamin setiap peserta wajib dipilih.',
            'participants.*.invitee_gender.in' => 'Jenis kelamin harus Laki-laki (L) atau Perempuan (P).',
            'participants.*.invitee_email.email' => 'Format alamat email peserta tidak valid.',
        ];
    }
}
