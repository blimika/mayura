<?php

namespace App\Http\Requests\Event;

use App\Models\Event;
use App\Models\EventRequirement;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UploadEventRequirementRequest extends FormRequest
{
    public function authorize(): bool
    {
        /** @var Event|null $event */
        $event = $this->route('event');

        return $event instanceof Event && (bool) $this->user()?->can('update', $event);
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('external_url')) {
            $url = is_string($this->input('external_url')) ? trim($this->input('external_url')) : '';
            $this->merge([
                'external_url' => $url !== '' ? $url : null,
            ]);
        }
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $mimes = $this->isDocumentationRequirement() && ! $this->isMaterialRequirement()
            ? 'pdf,jpg,jpeg,png,webp'
            : 'pdf,doc,docx,xls,xlsx,ppt,pptx,jpg,jpeg,png,webp';

        return [
            'file' => [
                'nullable',
                'file',
                "mimes:{$mimes}",
                'max:10240',
            ],
            'files' => ['nullable', 'array', 'max:20'],
            'files.*' => [
                'required',
                'file',
                "mimes:{$mimes}",
                'max:10240',
            ],
            'external_url' => ['nullable', 'url:http,https', 'max:1000'],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                /** @var EventRequirement|null $requirement */
                $requirement = $this->route('requirement');
                $hasSingle = $this->hasFile('file');
                $hasMultiple = $this->hasFile('files');
                $hasLink = trim((string) $this->input('external_url', '')) !== '';
                $updatingExisting = $this->has('external_url')
                    && $requirement instanceof EventRequirement
                    && $requirement->isUploaded();

                if (! $hasSingle && ! $hasMultiple && ! $hasLink && ! $updatingExisting) {
                    $message = 'Pilih file dokumen terlebih dahulu.';
                    if ($this->isMaterialRequirement()) {
                        $message = 'Pilih minimal satu file materi/paparan atau masukkan link Google Drive / cloud.';
                    } elseif ($this->isDocumentationRequirement()) {
                        $message = 'Pilih minimal satu file (PDF/JPG/PNG/WEBP) atau masukkan link dokumentasi.';
                    }

                    $validator->errors()->add('file', $message);
                }
            },
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        $isDocOnly = $this->isDocumentationRequirement() && ! $this->isMaterialRequirement();
        $formatMessage = $isDocOnly
            ? 'Format file dokumentasi harus PDF atau gambar JPG, PNG, atau WEBP.'
            : 'Format file harus PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, atau gambar JPG/PNG/WEBP.';

        return [
            'file.mimes' => $formatMessage,
            'file.max' => 'Ukuran file maksimal 10 MB.',
            'files.max' => 'Maksimal 20 file dalam sekali unggah.',
            'files.*.mimes' => $formatMessage,
            'files.*.max' => 'Ukuran setiap file maksimal 10 MB.',
            'external_url.url' => $this->isMaterialRequirement()
                ? 'Tautan materi/paparan harus berupa URL HTTP/HTTPS yang valid.'
                : 'Tautan dokumentasi harus berupa URL HTTP/HTTPS yang valid.',
        ];
    }

    private function isDocumentationRequirement(): bool
    {
        /** @var EventRequirement|null $requirement */
        $requirement = $this->route('requirement');

        return $requirement instanceof EventRequirement && $requirement->isDocumentation();
    }

    private function isMaterialRequirement(): bool
    {
        /** @var EventRequirement|null $requirement */
        $requirement = $this->route('requirement');

        return $requirement instanceof EventRequirement && $requirement->isMaterial();
    }
}
