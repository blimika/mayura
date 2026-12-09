import { Link } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import type { PaginatedData } from '@/types';

export function PaginationBar<T>({ data }: { data: PaginatedData<T> }) {
    if (data.last_page <= 1) {
        return null;
    }

    return (
        <div className="flex flex-col items-center justify-between gap-3 border-t px-4 py-3 text-xs text-muted-foreground sm:flex-row">
            <div>
                Menampilkan {data.from ?? 0}–{data.to ?? 0} dari {data.total}{' '}
                data
            </div>
            <div className="flex flex-wrap items-center gap-1">
                {data.links.map((link, index) => {
                    const label = link.label
                        .replace(/&laquo;/g, '«')
                        .replace(/&raquo;/g, '»');

                    if (!link.url) {
                        return (
                            <Button
                                key={index}
                                variant="outline"
                                size="sm"
                                className="h-7 px-2.5 text-xs"
                                disabled
                            >
                                {label}
                            </Button>
                        );
                    }

                    return (
                        <Button
                            key={index}
                            variant={link.active ? 'default' : 'outline'}
                            size="sm"
                            className="h-7 px-2.5 text-xs"
                            asChild
                        >
                            <Link href={link.url} preserveScroll>
                                {label}
                            </Link>
                        </Button>
                    );
                })}
            </div>
        </div>
    );
}
