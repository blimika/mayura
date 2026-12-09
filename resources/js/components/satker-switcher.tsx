import { router, usePage } from '@inertiajs/react';
import { Building2, Globe } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { update as switchSatkerContext } from '@/routes/satker-context';

export function SatkerSwitcher() {
    const { satkerContext } = usePage().props;
    const [switching, setSwitching] = useState(false);

    if (!satkerContext) {
        return null;
    }

    if (!satkerContext.multiSatker || !satkerContext.isSuperAdmin) {
        if (!satkerContext.activeSatker) {
            return null;
        }

        return (
            <Badge
                variant="outline"
                className="flex items-center gap-1.5 border-mayura-navy/20 bg-mayura-navy/5 px-2.5 py-1 text-xs font-medium text-mayura-navy dark:border-mayura-teal/30 dark:bg-mayura-teal/10 dark:text-slate-100"
                data-test="satker-badge"
            >
                <Building2 className="size-3.5 text-mayura-teal" />
                <span className="font-mono font-semibold tabular-nums">
                    {satkerContext.activeSatker.code}
                </span>
                <span className="hidden sm:inline">
                    · {satkerContext.activeSatker.name}
                </span>
            </Badge>
        );
    }

    const currentValue = satkerContext.activeSatker
        ? String(satkerContext.activeSatker.id)
        : 'all';

    const handleChange = (value: string) => {
        setSwitching(true);
        router.post(
            switchSatkerContext.url(),
            {
                satker_id: value === 'all' ? null : Number(value),
            },
            {
                preserveScroll: true,
                onFinish: () => setSwitching(false),
            },
        );
    };

    return (
        <div className="flex items-center gap-2">
            <span className="hidden text-xs font-medium text-muted-foreground lg:inline">
                Konteks Satker:
            </span>
            <Select
                value={currentValue}
                onValueChange={handleChange}
                disabled={switching}
            >
                <SelectTrigger
                    className="h-9 w-[200px] border-mayura-navy/20 bg-card text-xs font-medium shadow-xs sm:w-[260px]"
                    data-test="satker-switcher"
                >
                    <SelectValue placeholder="Pilih Satker..." />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">
                        <span className="flex items-center gap-1.5 font-medium">
                            <Globe className="size-3.5 text-mayura-teal" />
                            <span>Semua Satker (Global)</span>
                        </span>
                    </SelectItem>
                    {satkerContext.availableSatkers.map((satker) => (
                        <SelectItem key={satker.id} value={String(satker.id)}>
                            <span className="font-mono font-semibold">
                                {satker.code}
                            </span>{' '}
                            — {satker.name}
                            {!satker.is_active ? ' (Nonaktif)' : ''}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}
