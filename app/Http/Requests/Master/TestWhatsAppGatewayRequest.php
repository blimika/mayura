<?php

namespace App\Http\Requests\Master;

use App\Enums\RoleEnum;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class TestWhatsAppGatewayRequest extends FormRequest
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
            'test_phone' => ['required', 'string', 'min:8', 'max:25'],
            'test_message' => ['nullable', 'string', 'max:1000'],
            'wa_gateway_url' => ['nullable', 'url:http,https', 'max:500'],
            'wa_gateway_api_key' => ['nullable', 'string', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'test_phone.required' => 'Nomor WhatsApp tujuan uji coba wajib diisi.',
            'test_phone.min' => 'Nomor WhatsApp tujuan minimal 8 digit.',
            'wa_gateway_url.url' => 'URL WA Gateway harus berupa alamat HTTP/HTTPS yang valid.',
        ];
    }
}
