<?php

namespace App\Http\Controllers;

use App\Models\Satker;
use Inertia\Inertia;
use Inertia\Response;

class PublicAboutController extends Controller
{
    public function show(Satker $satker): Response
    {
        return Inertia::render('public/tentang-mayura', [
            'satker' => [
                'id' => $satker->id,
                'code' => $satker->code,
                'slug' => $satker->slug,
                'name' => $satker->name,
                'address' => $satker->address,
                'phone' => $satker->phone,
                'email' => $satker->email,
                'bps_website_url' => $satker->bps_website_url,
                'logo_url' => $satker->logo_url,
            ],
        ]);
    }
}
