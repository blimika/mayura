<?php

namespace App\Imports;

use Illuminate\Support\Collection;
use Maatwebsite\Excel\Concerns\ToCollection;
use Maatwebsite\Excel\Concerns\WithHeadingRow;

class InvitationsImport implements ToCollection, WithHeadingRow
{
    /**
     * @var list<array{invitee_name: string, invitee_institution: string|null, invitee_phone_wa: string}>
     */
    private array $rows = [];

    /**
     * @param  Collection<array-key, mixed>  $collection
     */
    public function collection(Collection $collection): void
    {
        foreach ($collection as $item) {
            $row = is_array($item) ? $item : ($item instanceof Collection ? $item->toArray() : []);

            $name = $this->firstNonEmpty($row, ['invitee_name', 'nama', 'nama_peserta', 'name']);
            $phone = $this->firstNonEmpty($row, ['invitee_phone_wa', 'phone_wa', 'no_wa', 'whatsapp', 'telepon', 'hp']);
            $institution = $this->firstNonEmpty($row, ['invitee_institution', 'instansi', 'institution', 'asal_instansi']);

            if ($name === '' || $phone === '') {
                continue;
            }

            $this->rows[] = [
                'invitee_name' => mb_substr($name, 0, 120),
                'invitee_institution' => $institution !== '' ? mb_substr($institution, 0, 255) : null,
                'invitee_phone_wa' => mb_substr($phone, 0, 20),
            ];
        }
    }

    /**
     * @return list<array{invitee_name: string, invitee_institution: string|null, invitee_phone_wa: string}>
     */
    public function rows(): array
    {
        return $this->rows;
    }

    /**
     * @param  array<array-key, mixed>  $row
     * @param  list<string>  $keys
     */
    private function firstNonEmpty(array $row, array $keys): string
    {
        foreach ($keys as $key) {
            if (isset($row[$key]) && trim((string) $row[$key]) !== '') {
                return trim((string) $row[$key]);
            }
        }

        return '';
    }
}
