import type { RequestChannel, RequestStatus, SlaIndicator } from '@/types';

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
    DIAJUKAN: 'Diajukan',
    VERIFIKASI_BERKAS: 'Verifikasi Berkas',
    PERLU_REVISI: 'Perlu Revisi',
    DIPROSES: 'Diproses',
    MENUNGGU_PERSETUJUAN: 'Menunggu Persetujuan',
    SELESAI: 'Selesai',
    DITOLAK: 'Ditolak',
};

export const REQUEST_CHANNEL_LABELS: Record<RequestChannel, string> = {
    ONLINE: 'Portal Online',
    WALK_IN_PST: 'Walk-In PST',
    WHATSAPP: 'WhatsApp',
};

export function requestStatusBadgeClass(status: RequestStatus): string {
    switch (status) {
        case 'DIAJUKAN':
            return 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200';
        case 'VERIFIKASI_BERKAS':
            return 'border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200';
        case 'PERLU_REVISI':
            return 'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200';
        case 'DIPROSES':
            return 'border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200';
        case 'MENUNGGU_PERSETUJUAN':
            return 'border-purple-300 bg-purple-50 text-purple-800 dark:border-purple-800 dark:bg-purple-950/60 dark:text-purple-200';
        case 'SELESAI':
            return 'border-emerald-400 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200';
        case 'DITOLAK':
            return 'border-red-400 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200';
    }
}

export function slaBadgeClass(sla: SlaIndicator): string {
    switch (sla.level) {
        case 'GREEN':
            return 'border-emerald-400 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200';
        case 'YELLOW':
            return 'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200';
        case 'RED':
            return 'border-red-500 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200';
        case 'DONE':
            return 'border-border bg-muted text-muted-foreground';
    }
}

export function formatRequestDate(value: string | null | undefined): string {
    if (!value) {
        return '—';
    }

    const parsed = value.includes('T')
        ? new Date(value)
        : new Date(`${value}T00:00:00`);

    if (Number.isNaN(parsed.getTime())) {
        return value;
    }

    return parsed.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
}

export function formatRequestDateTime(
    value: string | null | undefined,
): string {
    if (!value) {
        return '—';
    }

    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        return value;
    }

    return parsed.toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
    });
}
