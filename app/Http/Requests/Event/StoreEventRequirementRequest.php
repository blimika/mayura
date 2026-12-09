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
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:150'],
            'category' => ['required', 'string', 'max:40'],
            'stage' => ['required', Rule::enum(EventRequirementStageEnum::class)],
            'is_required' => ['required', 'boolean'],
            'notes' => ['nullable', 'string', 'max:500'],
            'file' => [
                'nullable',
                'file',
                'mimes:pdf,doc,docx,xls,xlsx,ppt,pptx,jpg,jpeg,png,webp',
                'max:10240',
            ],
        ];
    }
}
