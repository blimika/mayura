<?php

namespace App\Http\Requests\Master;

use App\Enums\RoleEnum;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateMasterSettingsRequest extends FormRequest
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
            'app_name' => ['required', 'string', 'max:120'],
            'name' => ['required', 'string', 'max:150'],
            'address' => ['required', 'string', 'max:500'],
            'email' => ['nullable', 'email', 'max:150'],
            'phone' => ['nullable', 'string', 'max:30'],
            'wa_gateway_url' => ['nullable', 'url:http,https', 'max:500'],
            'wa_gateway_api_key' => ['nullable', 'string', 'max:500'],
            'skd_survey_url' => ['nullable', 'url:http,https', 'max:500'],
            'bps_website_url' => ['nullable', 'url:http,https', 'max:500'],
            'service_start_time' => ['sometimes', 'required', 'date_format:H:i'],
            'service_end_time' => ['sometimes', 'required', 'date_format:H:i', 'after:service_start_time'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'app_name.required' => 'Nama aplikasi wajib diisi.',
            'name.required' => 'Nama satker wajib diisi.',
            'address.required' => 'Alamat satker wajib diisi.',
            'email.email' => 'Format email satker tidak valid.',
            'wa_gateway_url.url' => 'URL WA Gateway harus berupa alamat HTTP/HTTPS yang valid.',
            'skd_survey_url.url' => 'Link Survei SKD harus berupa alamat HTTP/HTTPS yang valid.',
            'bps_website_url.url' => 'Link Website BPS harus berupa alamat HTTP/HTTPS yang valid.',
            'service_start_time.required' => 'Jam buka layanan wajib diisi.',
            'service_start_time.date_format' => 'Format jam buka layanan harus HH:MM (contoh: 08:00).',
            'service_end_time.required' => 'Jam tutup layanan wajib diisi.',
            'service_end_time.date_format' => 'Format jam tutup layanan harus HH:MM (contoh: 16:00).',
            'service_end_time.after' => 'Jam tutup layanan harus lebih lambat dari jam buka layanan.',
        ];
    }
}
