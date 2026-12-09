<?php

namespace App\Exports;

use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\WithHeadings;

class UsersTemplateExport implements FromArray, WithHeadings
{
    /**
     * @return list<string>
     */
    public function headings(): array
    {
        return [
            'username',
            'full_name',
            'email',
            'phone_wa',
            'nip',
            'unit_code',
            'role',
            'password',
            'is_active',
        ];
    }

    /**
     * @return list<list<string>>
     */
    public function array(): array
    {
        return [
            [
                'budi.santoso',
                'Budi Santoso, S.ST',
                'budi.santoso@bps.go.id',
                '081234567890',
                '199001012014031001',
                'PST',
                'operator',
                'Mayura2026!',
                '1',
            ],
            [
                'siti.rahma',
                'Siti Rahmawati, S.Si',
                'siti.rahma@bps.go.id',
                '081345678901',
                '199205152016022002',
                'UMUM',
                'viewer',
                '',
                '1',
            ],
        ];
    }
}
