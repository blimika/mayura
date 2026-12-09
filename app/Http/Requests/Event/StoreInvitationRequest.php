<?php

namespace App\Http\Requests\Event;

use App\Models\Event;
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

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'invitee_name' => ['required', 'string', 'max:120'],
            'invitee_institution' => ['nullable', 'string', 'max:255'],
            'invitee_phone_wa' => ['required', 'string', 'min:8', 'max:20'],
        ];
    }
}
