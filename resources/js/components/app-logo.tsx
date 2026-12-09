import { usePage } from '@inertiajs/react';

import AppLogoIcon from '@/components/app-logo-icon';

export default function AppLogo() {
    const { name, satkerContext } = usePage().props;
    const activeSatker = satkerContext?.activeSatker;
    const isMultiSatker = satkerContext?.multiSatker ?? false;

    return (
        <>
            <div className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg bg-mayura-teal text-white shadow-xs ring-1 ring-white/20">
                <AppLogoIcon className="size-5 fill-current text-white" />
            </div>
            <div className="ml-1.5 grid flex-1 text-left text-sm">
                <span className="truncate leading-tight font-bold tracking-tight text-sidebar-foreground">
                    {name || 'MAYURA'}
                </span>
                <span className="truncate text-[11px] text-sidebar-foreground/75">
                    {activeSatker
                        ? `${activeSatker.code} · ${activeSatker.name}`
                        : isMultiSatker
                          ? 'Portal Multi-Satker BPS'
                          : 'Portal Layanan Terpadu BPS'}
                </span>
            </div>
        </>
    );
}
