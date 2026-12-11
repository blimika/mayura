<?php

namespace App\Rules;

use App\Support\PhoneNormalizer;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Translation\PotentiallyTranslatedString;

class WhatsAppNumber implements ValidationRule
{
    /**
     * Validate Indonesian (08... / +62...) or international (+60..., +65..., +81..., +1...) WhatsApp numbers.
     *
     * @param  Closure(string, ?string=): PotentiallyTranslatedString  $fail
     */
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || ! PhoneNormalizer::isValid($value)) {
            $fail('Format nomor WhatsApp tidak valid. Gunakan nomor Indonesia (08... / +62...) atau nomor internasional dengan kode negara (contoh: +60..., +65..., +81..., +1...).');
        }
    }
}
