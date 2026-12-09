<?php

namespace App\Http\Requests\Public;

use App\Models\Satker;
use App\Support\SatkerContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class TrackingLookupRequest extends FormRequest
{
    public function authorize(): bool
    {
        /** @var Satker|null $satker */
        $satker = $this->route('satker');

        return SatkerContext::isPublicSatkerAllowed($satker);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'ticket_number' => ['required', 'string', 'max:35'],
            'tracking_pin' => ['required', 'string', 'min:4', 'max:10'],
        ];
    }
}
