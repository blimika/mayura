<?php

namespace App\Http\Requests\Event;

use App\Enums\EventRequirementStageEnum;
use App\Models\Event;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreEventRequirementRequest extends FormRequest
{
    public function authorize(): bool
    {
        /** @var Event|null $event */
        $event = $this->route('event');

        return $event instanceof Event && (bool) $this->user()?->can('update', $event);
    }

    protected function prepareForValidation(): void
    {
        $notes = is_string($this->input('notes')) ? trim($this->input('notes')) : null;
        $externalUrl = is_string($this->input('external_url')) ? trim($this->input('external_url')) : null;

        $this->merge([
            'title' => is_string($this->input('title')) ? trim($this->input('title')) : '',
            'category' => is_string($this->input('category')) && trim($this->input('category')) !== ''
                ? strtoupper(trim($this->input('category')))
                : 'CUSTOM',
            'stage' => is_string($this->input('stage')) && $this->input('stage') !== ''
                ? $this->input('stage')
                : EventRequirementStageEnum::PRE_EVENT->value,
            'is_required' => $this->boolean('is_required', true),
            'notes' => $notes !== '' ? $notes : null,
            'external_url' => $externalUrl !== '' ? $externalUrl : null,
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $isDoc = strtoupper((string) $this->input('category', '')) === 'DOKUMENTASI'
            || str_contains(strtolower((string) $this->input('title', '')), 'dokumentasi')
            || str_contains(strtolower((string) $this->input('title', '')), 'foto');
        $isMaterial = strtoupper((string) $this->input('category', '')) === 'MATERI'
            || str_contains(strtolower((string) $this->input('title', '')), 'materi')
            || str_contains(strtolower((string) $this->input('title', '')), 'paparan');

        $mimes = $isDoc && ! $isMaterial
            ? 'pdf,jpg,jpeg,png,webp'
            : 'pdf,doc,docx,xls,xlsx,ppt,pptx,jpg,jpeg,png,webp';

        return [
            'title' => ['required', 'string', 'max:150'],
            'category' => ['required', 'string', 'max:40'],
            'stage' => ['required', Rule::enum(EventRequirementStageEnum::class)],
            'is_required' => ['required', 'boolean'],
            'notes' => ['nullable', 'string', 'max:500'],
            'external_url' => ['nullable', 'url:http,https', 'max:1000'],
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
        ];
    }
}
