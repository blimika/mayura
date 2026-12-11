import { usePage } from '@inertiajs/react';

import { MayuraLogo } from '@/components/MayuraLogo';

export default function AppLogo() {
    const { mayura, name, satkerContext } = usePage().props;
    const activeSatker = satkerContext?.activeSatker;
    const isMultiSatker = satkerContext?.multiSatker ?? false;
    const appName = mayura?.name || name || 'MAYURA';

    return (
        <>
            <div className="flex aspect-square size-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 p-1 shadow-xs">
                <MayuraLogo
                    variant="inverted"
                    size="xs"
                    showWordmark={false}
                    alt={`Logo ${appName}`}
                />
            </div>
            <div className="ml-1.5 grid flex-1 text-left text-sm">
                <span className="truncate font-sans leading-tight font-extrabold tracking-wide text-sidebar-foreground">
                    {appName}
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
