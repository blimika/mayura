<?php

namespace App\Exports;

use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\WithHeadings;

class DutySchedulesTemplateExport implements FromArray, WithHeadings
{
    /**
     * @return list<string>
     */
    public function headings(): array
    {
        return [
            'duty_date',
            'receptionist',
            'pst_officer_1',
            'pst_officer_2',
            'notes',
        ];
    }

    /**
     * @return list<list<string>>
     */
    public function array(): array
    {
        return [
            [
                '2026-12-14',
                'operator1',
                'operator2',
                'operator3',
                'Pelayanan lobi dan PST mulai pukul 08.00 WITA',
            ],
            [
                '2026-12-15',
                'operator2',
                'operator3',
                'operator1',
                '',
            ],
        ];
    }
}
