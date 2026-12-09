import { useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    CheckCircle2,
    Download,
    FileSpreadsheet,
    Upload,
} from 'lucide-react';
import { useRef } from 'react';
import InputError from '@/components/input-error';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export type ExcelImportSummary = {
    imported: number;
    skipped: number;
    errors: string[];
};

type ExcelImportDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
    templateUrl: string;
    importUrl: string;
    columnsGuide: { name: string; note: string }[];
    extraNote?: string;
    dataTestPrefix?: string;
};

export function ExcelImportDialog({
    open,
    onOpenChange,
    title,
    description,
    templateUrl,
    importUrl,
    columnsGuide,
    extraNote,
    dataTestPrefix = 'excel-import',
}: ExcelImportDialogProps) {
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const form = useForm<{ file: File | null }>({
        file: null,
    });

    const handleClose = (nextOpen: boolean) => {
        if (!nextOpen) {
            form.reset();
            form.clearErrors();
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
        onOpenChange(nextOpen);
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();

        form.post(importUrl, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                handleClose(false);
            },
        });
    };

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent className="max-w-lg">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <FileSpreadsheet className="size-5 text-mayura-teal" />
                        <span>{title}</span>
                    </DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>

                <form onSubmit={submit} className="space-y-4">
                    <div className="flex flex-col gap-2 rounded-lg border border-mayura-teal/30 bg-teal-50/45 p-3 sm:flex-row sm:items-center sm:justify-between dark:bg-teal-950/20">
                        <div className="text-xs text-muted-foreground">
                            <p className="font-semibold text-foreground">
                                Belum punya format file?
                            </p>
                            <p>
                                Unduh template Excel resmi berisi contoh baris
                                agar kolom sesuai.
                            </p>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            asChild
                            className="shrink-0"
                        >
                            <a
                                href={templateUrl}
                                data-test={`${dataTestPrefix}-template-link`}
                            >
                                <Download className="mr-1.5 size-3.5" />
                                Unduh Template (.xlsx)
                            </a>
                        </Button>
                    </div>

                    <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-xs">
                        <p className="font-semibold text-foreground">
                            Panduan Kolom:
                        </p>
                        <ul className="space-y-1 text-muted-foreground">
                            {columnsGuide.map((col) => (
                                <li key={col.name}>
                                    <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                                        {col.name}
                                    </code>{' '}
                                    — {col.note}
                                </li>
                            ))}
                        </ul>
                        {extraNote && (
                            <p className="pt-1 text-[11px] text-muted-foreground">
                                {extraNote}
                            </p>
                        )}
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor={`${dataTestPrefix}-file`}>
                            Pilih File Excel / CSV (.xlsx, .xls, .csv)
                        </Label>
                        <Input
                            ref={fileInputRef}
                            id={`${dataTestPrefix}-file`}
                            type="file"
                            accept=".xlsx,.xls,.csv"
                            onChange={(e) =>
                                form.setData(
                                    'file',
                                    e.target.files?.[0] ?? null,
                                )
                            }
                            data-test={`${dataTestPrefix}-file-input`}
                            required
                        />
                        <InputError message={form.errors.file} />
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => handleClose(false)}
                        >
                            Batal
                        </Button>
                        <Button
                            type="submit"
                            disabled={
                                form.processing || form.data.file === null
                            }
                            data-test={`${dataTestPrefix}-submit-btn`}
                        >
                            <Upload className="mr-1.5 size-4" />
                            {form.processing
                                ? 'Mengimpor...'
                                : 'Unggah & Impor'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

type ExcelImportSummaryAlertProps = {
    summary: ExcelImportSummary | null | undefined;
    entityLabel: string;
};

export function ExcelImportSummaryAlert({
    summary,
    entityLabel,
}: ExcelImportSummaryAlertProps) {
    if (!summary) {
        return null;
    }

    const hasErrors = summary.errors.length > 0;

    return (
        <Alert
            className={
                hasErrors
                    ? 'border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/25'
                    : 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/25'
            }
            data-test="excel-import-summary"
        >
            {hasErrors ? (
                <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
            ) : (
                <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
            )}
            <AlertTitle className="text-sm font-semibold">
                Ringkasan Impor Excel {entityLabel}
            </AlertTitle>
            <AlertDescription className="space-y-2 text-xs">
                <p>
                    Berhasil diimpor: <strong>{summary.imported}</strong> baris
                    · Dilewati: <strong>{summary.skipped}</strong> baris.
                </p>
                {hasErrors && (
                    <ul className="max-h-40 list-disc space-y-0.5 overflow-y-auto pl-4 text-amber-900 dark:text-amber-200">
                        {summary.errors.map((err, idx) => (
                            <li key={`${idx}-${err}`}>{err}</li>
                        ))}
                    </ul>
                )}
            </AlertDescription>
        </Alert>
    );
}
