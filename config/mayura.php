<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Multi-Satker Feature Toggle
    |--------------------------------------------------------------------------
    |
    | When disabled, MAYURA operates strictly in single-satker mode using the
    | primary satker resolved via default_satker_code. Multi-satker CRUD,
    | session context switching, and cross-satker UI controls are disabled.
    |
    */
    'multi_satker' => filter_var(env('MAYURA_MULTI_SATKER', false), FILTER_VALIDATE_BOOLEAN),

    /*
    |--------------------------------------------------------------------------
    | Primary Satker Code (Single-Satker Mode)
    |--------------------------------------------------------------------------
    */
    'default_satker_code' => env('MAYURA_DEFAULT_SATKER_CODE', '5271'),
];
