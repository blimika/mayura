<?php

namespace App\Http\Requests\Master;

use App\Enums\RoleEnum;
use App\Models\User;
use App\Rules\WhatsAppNumber;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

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
            'test_phone' => ['required', 'string', 'min:8', 'max:25', new WhatsAppNumber],
            'test_type' => ['nullable', 'in:text,file'],
            'test_file' => ['nullable', 'file', 'max:51200'],
            'test_file_url' => ['nullable', 'url:http,https', 'max:1000'],
            'test_message' => ['nullable', 'string', 'max:1000'],
            'wa_gateway_url' => ['nullable', 'url:http,https', 'max:500'],
            'wa_gateway_api_key' => ['nullable', 'string', 'max:500'],
        ];
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($this->input('test_type') !== 'file') {
                    return;
                }

                $hasUploadedFile = $this->hasFile('test_file');
                $hasFileUrl = trim((string) $this->input('test_file_url', '')) !== '';

                if (! $hasUploadedFile && ! $hasFileUrl) {
                    $validator->errors()->add(
                        'test_file_url',
                        'Unggah file fisik atau isi URL berkas saat memilih tipe pesan berkas (file).',
                    );
                }
            },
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
            'test_type.in' => 'Tipe pesan uji coba harus berupa text atau file.',
            'test_file.file' => 'Berkas uji coba tidak valid.',
            'test_file.max' => 'Ukuran berkas maksimal 50 MB.',
            'test_file_url.url' => 'URL berkas harus berupa alamat HTTP/HTTPS yang valid.',
            'wa_gateway_url.url' => 'URL WA Gateway harus berupa alamat HTTP/HTTPS yang valid.',
        ];
    }
}
