<?php

namespace App\Models;

use App\Concerns\BelongsToSatker;
use App\Enums\EducationEnum;
use App\Enums\GenderEnum;
use App\Enums\InstitutionTypeEnum;
use App\Enums\OccupationEnum;
use Database\Factories\VisitorFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $satker_id
 * @property string $full_name
 * @property string $phone_wa
 * @property string|null $email
 * @property GenderEnum|null $gender
 * @property int|null $birth_year
 * @property InstitutionTypeEnum $institution_type
 * @property string|null $institution_name
 * @property OccupationEnum|null $occupation
 * @property EducationEnum|null $education
 * @property string|null $address
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'satker_id',
    'full_name',
    'phone_wa',
    'email',
    'gender',
    'birth_year',
    'institution_type',
    'institution_name',
    'occupation',
    'education',
    'address',
])]
class Visitor extends Model
{
    use BelongsToSatker;

    /** @use HasFactory<VisitorFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'gender' => GenderEnum::class,
            'birth_year' => 'integer',
            'institution_type' => InstitutionTypeEnum::class,
            'occupation' => OccupationEnum::class,
            'education' => EducationEnum::class,
        ];
    }

    /**
     * @return HasMany<Invitation, $this>
     */
    public function invitations(): HasMany
    {
        return $this->hasMany(Invitation::class);
    }

    /**
     * @return HasMany<ServiceRequest, $this>
     */
    public function serviceRequests(): HasMany
    {
        return $this->hasMany(ServiceRequest::class);
    }

    /**
     * @return HasMany<Visit, $this>
     */
    public function visits(): HasMany
    {
        return $this->hasMany(Visit::class);
    }
}
