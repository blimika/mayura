<?php

namespace App\Http\Requests\Operational;

use App\Enums\RoleEnum;
use App\Models\Satker;
use App\Models\User;
use App\Services\DutyScheduleService;
use App\Support\SatkerContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class SaveDutyScheduleRequest extends FormRequest
{
    public function authorize(): bool
    {
        $actor = $this->user();

        return $actor instanceof User
            && $actor->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'duty_date' => ['required', 'date_format:Y-m-d'],
            'receptionist_user_id' => ['required', 'integer', 'exists:users,id'],
            'pst_officer_1_user_id' => ['required', 'integer', 'exists:users,id'],
            'pst_officer_2_user_id' => ['required', 'integer', 'exists:users,id'],
            'notes' => ['nullable', 'string', 'max:255'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'duty_date.required' => 'Tanggal jaga wajib diisi.',
            'duty_date.date_format' => 'Format tanggal jaga harus YYYY-MM-DD.',
            'receptionist_user_id.required' => 'Petugas Resepsionis wajib dipilih.',
            'pst_officer_1_user_id.required' => 'Petugas PST 1 wajib dipilih.',
            'pst_officer_2_user_id.required' => 'Petugas PST 2 wajib dipilih.',
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $receptionistId = (int) $this->input('receptionist_user_id');
            $pst1Id = (int) $this->input('pst_officer_1_user_id');
            $pst2Id = (int) $this->input('pst_officer_2_user_id');

            if ($pst1Id === $receptionistId) {
                $validator->errors()->add('pst_officer_1_user_id', 'Petugas PST 1 harus berbeda dari Petugas Resepsionis.');
            }
            if ($pst2Id === $receptionistId || $pst2Id === $pst1Id) {
                $validator->errors()->add('pst_officer_2_user_id', 'Petugas PST 2 harus berbeda dari Resepsionis dan Petugas PST 1.');
            }

            $satker = SatkerContext::current() ?? SatkerContext::primarySatker();
            if (! $satker instanceof Satker) {
                return;
            }

            $nonWorkingReason = app(DutyScheduleService::class)
                ->nonWorkingDayReason($satker, (string) $this->input('duty_date'));
            if ($nonWorkingReason !== null) {
                $validator->errors()->add(
                    'duty_date',
                    "Tanggal yang dipilih adalah {$nonWorkingReason}. Jadwal jaga hanya dapat diatur pada hari kerja.",
                );

                return;
            }

            $fields = [
                'receptionist_user_id' => $receptionistId,
                'pst_officer_1_user_id' => $pst1Id,
                'pst_officer_2_user_id' => $pst2Id,
            ];

            $users = User::query()
                ->whereIn('id', array_values($fields))
                ->get()
                ->keyBy('id');

            foreach ($fields as $field => $userId) {
                $officer = $users->get($userId);
                if (
                    ! $officer instanceof User
                    || ! $officer->is_active
                    || ($officer->satker_id !== $satker->id && ! $officer->hasRole(RoleEnum::SUPER_ADMIN))
                ) {
                    $validator->errors()->add($field, 'Pegawai yang dipilih harus aktif pada satuan kerja ini.');
                }
            }
        });
    }
}
