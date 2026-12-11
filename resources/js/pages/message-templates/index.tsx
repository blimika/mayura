import { Head, router, useForm } from '@inertiajs/react';
import {
    CheckCircle2,
    Eye,
    Mail,
    MessageSquareText,
    Paperclip,
    Plus,
    RotateCcw,
    Save,
    Sparkles,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { dashboard } from '@/routes';
import {
    index as messageTemplatesIndex,
    reset as resetMessageTemplate,
    update as updateMessageTemplate,
} from '@/routes/message-templates';
import type { MessageTemplateItem } from '@/types';

type SatkerInfo = {
    id: number;
    code: string;
    name: string;
    app_name: string;
    address: string;
    phone: string;
};

type Props = {
    satker: SatkerInfo;
    templates: MessageTemplateItem[];
};

const interpolatePreview = (
    template: string,
    item: MessageTemplateItem,
    satker: SatkerInfo,
): string => {
    let output = template;
    for (const ph of item.placeholders) {
        let value = ph.sample;
        if (ph.key === 'app_name') value = satker.app_name;
        if (ph.key === 'satker_code') value = satker.code;
        if (ph.key === 'satker_name') value = satker.name;
        output = output.split(`{{${ph.key}}}`).join(value);
    }
    return output.replace(/\n{3,}/g, '\n\n').trim();
};

const renderWaFormattedLine = (line: string, lineIdx: number) => {
    const segments = line.split(/(\*[^*]+\*)/g);
    return (
        <span key={lineIdx} className="block min-h-[1.25em]">
            {segments.map((seg, i) =>
                seg.startsWith('*') && seg.endsWith('*') && seg.length > 2 ? (
                    <strong key={i} className="font-bold">
                        {seg.slice(1, -1)}
                    </strong>
                ) : (
                    <span key={i}>{seg}</span>
                ),
            )}
        </span>
    );
};

export default function MessageTemplatesIndex({ satker, templates }: Props) {
    const [activeChannel, setActiveChannel] = useState<'whatsapp' | 'email'>(
        'whatsapp',
    );
    const [selectedKey, setSelectedKey] = useState<string>(
        () =>
            templates.find((t) => t.channel === 'whatsapp')?.template_key ??
            templates[0]?.template_key ??
            'UNDANGAN',
    );
    const [activeField, setActiveField] = useState<'subject' | 'body'>('body');
    const [resetting, setResetting] = useState(false);

    const subjectInputRef = useRef<HTMLInputElement | null>(null);
    const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

    const channelTemplates = useMemo(
        () => templates.filter((t) => t.channel === activeChannel),
        [templates, activeChannel],
    );

    const selectedTemplate = useMemo(
        () =>
            channelTemplates.find((t) => t.template_key === selectedKey) ??
            channelTemplates[0] ??
            null,
        [channelTemplates, selectedKey],
    );

    const form = useForm({
        subject: selectedTemplate?.subject ?? '',
        body: selectedTemplate?.body ?? '',
    });

    useEffect(() => {
        if (!selectedTemplate) {
            return;
        }
        form.setData({
            subject: selectedTemplate.subject ?? '',
            body: selectedTemplate.body,
        });
        form.clearErrors();
        setActiveField('body');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        selectedTemplate?.channel,
        selectedTemplate?.template_key,
        selectedTemplate?.updated_at,
        selectedTemplate?.is_custom,
    ]);

    const switchChannel = (nextChannel: 'whatsapp' | 'email') => {
        setActiveChannel(nextChannel);
        const first = templates.find((t) => t.channel === nextChannel);
        if (first) {
            setSelectedKey(first.template_key);
        }
    };

    const insertPlaceholder = (key: string) => {
        const token = `{{${key}}}`;

        if (activeChannel === 'email' && activeField === 'subject') {
            const el = subjectInputRef.current;
            const current = form.data.subject;
            const start = el?.selectionStart ?? current.length;
            const end = el?.selectionEnd ?? current.length;
            const next = current.slice(0, start) + token + current.slice(end);
            form.setData('subject', next);
            window.requestAnimationFrame(() => {
                el?.focus();
                el?.setSelectionRange(
                    start + token.length,
                    start + token.length,
                );
            });
            return;
        }

        const el = bodyTextareaRef.current;
        const current = form.data.body;
        const start = el?.selectionStart ?? current.length;
        const end = el?.selectionEnd ?? current.length;
        const next = current.slice(0, start) + token + current.slice(end);
        form.setData('body', next);
        window.requestAnimationFrame(() => {
            el?.focus();
            el?.setSelectionRange(start + token.length, start + token.length);
        });
    };

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedTemplate) {
            return;
        }

        form.put(
            updateMessageTemplate.url({
                channel: selectedTemplate.channel,
                templateKey: selectedTemplate.template_key,
            }),
            {
                preserveScroll: true,
            },
        );
    };

    const handleResetToDefault = () => {
        if (!selectedTemplate) {
            return;
        }

        if (!selectedTemplate.is_custom) {
            form.setData({
                subject: selectedTemplate.default_subject ?? '',
                body: selectedTemplate.default_body,
            });
            return;
        }

        setResetting(true);
        router.delete(
            resetMessageTemplate.url({
                channel: selectedTemplate.channel,
                templateKey: selectedTemplate.template_key,
            }),
            {
                preserveScroll: true,
                onFinish: () => setResetting(false),
            },
        );
    };

    const waCount = templates.filter((t) => t.channel === 'whatsapp').length;
    const emailCount = templates.filter((t) => t.channel === 'email').length;
    const customCount = templates.filter((t) => t.is_custom).length;

    const previewSubject = selectedTemplate
        ? interpolatePreview(form.data.subject, selectedTemplate, satker)
        : '';
    const previewBody = selectedTemplate
        ? interpolatePreview(form.data.body, selectedTemplate, satker)
        : '';

    const hasUnsavedChanges =
        selectedTemplate !== null &&
        (form.data.body !== selectedTemplate.body ||
            (selectedTemplate.channel === 'email' &&
                form.data.subject !== (selectedTemplate.subject ?? '')));

    return (
        <>
            <Head title="Template Pesan WA & Email" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-mayura-navy dark:text-white">
                            <MessageSquareText className="size-6 text-mayura-teal" />
                            <span>Template Pesan WA &amp; Email</span>
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Sesuaikan redaksi pesan WhatsApp dan Email otomatis
                            untuk <strong>{satker.name}</strong> ({satker.code}
                            ). Variabel dinamis akan diisi otomatis saat pesan
                            dikirim.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge
                            variant="outline"
                            className="border-mayura-teal/40 bg-teal-50/70 px-3 py-1 text-xs font-semibold text-mayura-teal dark:bg-teal-950/30 dark:text-teal-300"
                        >
                            <Sparkles className="mr-1.5 size-3.5" />
                            {customCount} Custom / {templates.length} Template
                        </Badge>
                    </div>
                </div>

                {/* Channel Tabs */}
                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        type="button"
                        variant={
                            activeChannel === 'whatsapp' ? 'default' : 'outline'
                        }
                        className={
                            activeChannel === 'whatsapp'
                                ? 'bg-mayura-teal text-white hover:bg-teal-600'
                                : ''
                        }
                        onClick={() => switchChannel('whatsapp')}
                        data-test="tab-channel-whatsapp"
                    >
                        <MessageSquareText className="mr-2 size-4" />
                        Pesan WhatsApp
                        <Badge
                            variant="secondary"
                            className="ml-2 bg-white/20 font-mono text-[11px] text-current"
                        >
                            {waCount}
                        </Badge>
                    </Button>
                    <Button
                        type="button"
                        variant={
                            activeChannel === 'email' ? 'default' : 'outline'
                        }
                        className={
                            activeChannel === 'email'
                                ? 'bg-mayura-navy text-white hover:bg-mayura-navy/90 dark:bg-indigo-600'
                                : ''
                        }
                        onClick={() => switchChannel('email')}
                        data-test="tab-channel-email"
                    >
                        <Mail className="mr-2 size-4" />
                        Pesan Email
                        <Badge
                            variant="secondary"
                            className="ml-2 bg-white/20 font-mono text-[11px] text-current"
                        >
                            {emailCount}
                        </Badge>
                    </Button>
                </div>

                {/* Main Split Layout */}
                <div className="grid gap-6 lg:grid-cols-12">
                    {/* Left: Template Selector List */}
                    <div className="space-y-2.5 lg:col-span-4">
                        {channelTemplates.map((item) => {
                            const isSelected =
                                selectedTemplate?.template_key ===
                                item.template_key;
                            return (
                                <button
                                    key={`${item.channel}-${item.template_key}`}
                                    type="button"
                                    onClick={() =>
                                        setSelectedKey(item.template_key)
                                    }
                                    data-test={`select-template-${item.channel}-${item.template_key}`}
                                    className={`w-full rounded-xl border p-3.5 text-left transition ${
                                        isSelected
                                            ? activeChannel === 'whatsapp'
                                                ? 'border-mayura-teal bg-teal-50/60 shadow-xs ring-1 ring-mayura-teal/30 dark:bg-teal-950/30'
                                                : 'border-mayura-navy bg-slate-100/80 shadow-xs ring-1 ring-mayura-navy/30 dark:border-indigo-500 dark:bg-indigo-950/30'
                                            : 'border-border bg-card hover:border-muted-foreground/40 hover:bg-muted/30'
                                    }`}
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="text-sm font-bold text-foreground">
                                            {item.title}
                                        </div>
                                        {item.is_custom ? (
                                            <Badge className="shrink-0 bg-mayura-teal text-[10px] text-white">
                                                Custom
                                            </Badge>
                                        ) : (
                                            <Badge
                                                variant="outline"
                                                className="shrink-0 text-[10px] text-muted-foreground"
                                            >
                                                Default
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                                        {item.description}
                                    </p>
                                    <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                                        <span className="font-mono font-medium">
                                            {item.template_key}
                                        </span>
                                        {item.updated_at && (
                                            <span>
                                                Diubah{' '}
                                                {new Date(
                                                    item.updated_at,
                                                ).toLocaleDateString('id-ID', {
                                                    day: '2-digit',
                                                    month: 'short',
                                                    year: 'numeric',
                                                })}
                                            </span>
                                        )}
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    {/* Right: Editor & Live Preview */}
                    {selectedTemplate && (
                        <div className="space-y-6 lg:col-span-8">
                            <Card className="overflow-hidden shadow-xs">
                                <CardHeader className="border-b bg-muted/20 pb-4">
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <CardTitle className="flex items-center gap-2 text-base font-bold text-mayura-navy dark:text-white">
                                                {selectedTemplate.channel ===
                                                'email' ? (
                                                    <Mail className="size-4 text-mayura-navy dark:text-indigo-300" />
                                                ) : (
                                                    <MessageSquareText className="size-4 text-mayura-teal" />
                                                )}
                                                <span>
                                                    {selectedTemplate.title}
                                                </span>
                                            </CardTitle>
                                            <CardDescription className="mt-1 text-xs">
                                                {selectedTemplate.description}
                                            </CardDescription>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {selectedTemplate.is_custom && (
                                                <Badge
                                                    variant="outline"
                                                    className="border-emerald-300 bg-emerald-50 text-[11px] text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300"
                                                >
                                                    <CheckCircle2 className="mr-1 size-3" />
                                                    Aktif (Custom)
                                                </Badge>
                                            )}
                                            {hasUnsavedChanges && (
                                                <Badge
                                                    variant="outline"
                                                    className="border-amber-400 bg-amber-50 text-[11px] text-amber-800 dark:bg-amber-950/30 dark:text-amber-300"
                                                >
                                                    Belum Disimpan
                                                </Badge>
                                            )}
                                        </div>
                                    </div>
                                </CardHeader>

                                <CardContent className="pt-5">
                                    <form
                                        onSubmit={handleSave}
                                        className="space-y-5"
                                    >
                                        {selectedTemplate.channel ===
                                            'email' && (
                                            <div className="grid gap-2">
                                                <Label htmlFor="template-subject">
                                                    Subjek Email *
                                                </Label>
                                                <Input
                                                    ref={subjectInputRef}
                                                    id="template-subject"
                                                    value={form.data.subject}
                                                    onFocus={() =>
                                                        setActiveField(
                                                            'subject',
                                                        )
                                                    }
                                                    onChange={(e) =>
                                                        form.setData(
                                                            'subject',
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder={
                                                        selectedTemplate.default_subject ??
                                                        '[{{app_name}}] Subjek Email'
                                                    }
                                                    className="font-mono text-sm"
                                                    data-test="template-subject-input"
                                                />
                                                <InputError
                                                    message={
                                                        form.errors.subject
                                                    }
                                                />
                                            </div>
                                        )}

                                        <div className="grid gap-2">
                                            <div className="flex items-center justify-between">
                                                <Label htmlFor="template-body">
                                                    {selectedTemplate.channel ===
                                                    'email'
                                                        ? 'Isi Pesan Email *'
                                                        : 'Isi Pesan WhatsApp *'}
                                                </Label>
                                                <span className="font-mono text-[11px] text-muted-foreground">
                                                    {form.data.body.length} /
                                                    4000 karakter
                                                </span>
                                            </div>
                                            <textarea
                                                ref={bodyTextareaRef}
                                                id="template-body"
                                                rows={
                                                    selectedTemplate.channel ===
                                                    'email'
                                                        ? 6
                                                        : 9
                                                }
                                                value={form.data.body}
                                                onFocus={() =>
                                                    setActiveField('body')
                                                }
                                                onChange={(e) =>
                                                    form.setData(
                                                        'body',
                                                        e.target.value,
                                                    )
                                                }
                                                className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 font-mono text-sm leading-relaxed focus:ring-2 focus:ring-mayura-teal focus:outline-none"
                                                placeholder="Tulis format pesan custom Anda di sini..."
                                                data-test="template-body-input"
                                            />
                                            <InputError
                                                message={form.errors.body}
                                            />
                                        </div>

                                        {/* Placeholder Variable Chips */}
                                        <div className="rounded-xl border bg-muted/30 p-3.5">
                                            <div className="mb-2 flex items-center justify-between gap-2">
                                                <span className="text-xs font-semibold text-foreground">
                                                    Variabel Dinamis (klik untuk
                                                    sisipkan ke{' '}
                                                    {selectedTemplate.channel ===
                                                        'email' &&
                                                    activeField === 'subject'
                                                        ? 'Subjek Email'
                                                        : 'Isi Pesan'}
                                                    )
                                                </span>
                                                <span className="text-[11px] text-muted-foreground">
                                                    Format:{' '}
                                                    <code className="font-mono">
                                                        {'{{nama_variabel}}'}
                                                    </code>
                                                </span>
                                            </div>
                                            <div className="flex flex-wrap gap-1.5">
                                                {selectedTemplate.placeholders.map(
                                                    (ph) => (
                                                        <button
                                                            key={ph.key}
                                                            type="button"
                                                            onClick={() =>
                                                                insertPlaceholder(
                                                                    ph.key,
                                                                )
                                                            }
                                                            title={`Contoh: ${ph.sample}`}
                                                            className="inline-flex items-center gap-1 rounded-lg border bg-background px-2 py-1 text-xs transition hover:border-mayura-teal hover:bg-teal-50/70 dark:hover:bg-teal-950/30"
                                                        >
                                                            <Plus className="size-3 text-mayura-teal" />
                                                            <span className="font-medium text-foreground">
                                                                {ph.label}
                                                            </span>
                                                            <code className="font-mono text-[10px] text-muted-foreground">
                                                                {`{{${ph.key}}}`}
                                                            </code>
                                                        </button>
                                                    ),
                                                )}
                                            </div>
                                        </div>

                                        {/* Action Buttons */}
                                        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                disabled={
                                                    resetting || form.processing
                                                }
                                                onClick={handleResetToDefault}
                                                data-test="reset-template-btn"
                                            >
                                                <RotateCcw className="mr-1.5 size-4" />
                                                {resetting
                                                    ? 'Mengembalikan...'
                                                    : 'Kembalikan Default'}
                                            </Button>

                                            <Button
                                                type="submit"
                                                disabled={form.processing}
                                                className="bg-mayura-teal text-white hover:bg-teal-600"
                                                data-test="save-template-btn"
                                            >
                                                <Save className="mr-1.5 size-4" />
                                                {form.processing
                                                    ? 'Menyimpan...'
                                                    : 'Simpan Template'}
                                            </Button>
                                        </div>
                                    </form>
                                </CardContent>
                            </Card>

                            {/* Live Preview Card */}
                            <Card className="overflow-hidden shadow-xs">
                                <CardHeader className="border-b bg-muted/20 pb-3">
                                    <CardTitle className="flex items-center gap-2 text-sm font-bold text-mayura-navy dark:text-white">
                                        <Eye className="size-4 text-mayura-teal" />
                                        <span>
                                            Pratinjau Langsung (Data Contoh)
                                        </span>
                                    </CardTitle>
                                    <CardDescription className="text-xs">
                                        Simulasi tampilan pesan yang akan
                                        diterima pengguna saat terkirim.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="pt-4">
                                    {selectedTemplate.channel === 'whatsapp' ? (
                                        <div className="rounded-2xl border bg-[#efeae2] p-4 dark:bg-slate-900">
                                            <div className="max-w-lg rounded-2xl rounded-tl-xs border border-emerald-200/80 bg-[#dcf8c6] p-3.5 text-sm leading-relaxed text-slate-900 shadow-xs dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-slate-100">
                                                {selectedTemplate.template_key ===
                                                    'UNDANGAN' && (
                                                    <div className="mb-2.5 flex items-center gap-2 rounded-xl border border-emerald-300/80 bg-white/80 px-3 py-2 text-xs text-slate-700 dark:border-emerald-800 dark:bg-slate-900/70 dark:text-slate-200">
                                                        <Paperclip className="size-4 text-mayura-teal" />
                                                        <span className="font-mono font-semibold">
                                                            qr-MAT-8K49.png
                                                        </span>
                                                        <span className="text-muted-foreground">
                                                            (Lampiran QR Code
                                                            PNG)
                                                        </span>
                                                    </div>
                                                )}
                                                <div className="break-words whitespace-pre-wrap">
                                                    {previewBody
                                                        .split('\n')
                                                        .map((line, idx) =>
                                                            renderWaFormattedLine(
                                                                line,
                                                                idx,
                                                            ),
                                                        )}
                                                </div>
                                                <div className="mt-2 text-right font-mono text-[10px] text-slate-500 dark:text-slate-400">
                                                    09:00 ✓✓
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <EmailTemplatePreview
                                            templateKey={
                                                selectedTemplate.template_key
                                            }
                                            satker={satker}
                                            previewSubject={previewSubject}
                                            previewBody={previewBody}
                                        />
                                    )}
                                </CardContent>
                            </Card>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}

MessageTemplatesIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Template Pesan WA & Email', href: messageTemplatesIndex() },
    ],
};

function EmailTemplatePreview({
    templateKey,
    satker,
    previewSubject,
    previewBody,
}: {
    templateKey: string;
    satker: SatkerInfo;
    previewSubject: string;
    previewBody: string;
}) {
    const meta: {
        eyebrow: string;
        heading: string;
        recipientName: string;
        recipientSubtitle: string | null;
        rows: Array<{
            label: string;
            value: string;
            highlight?: boolean;
            mono?: boolean;
        }>;
        ctaLabel: string | null;
        attachmentLabel: string | null;
    } = (() => {
        switch (templateKey) {
            case 'KUNJUNGAN_BARU':
                return {
                    eyebrow: `Bukti Kunjungan Langsung · ${satker.name} (${satker.code})`,
                    heading: 'Nomor Antrian: PST-001',
                    recipientName: 'Andi Wijaya',
                    recipientSubtitle: 'Universitas Mataram',
                    rows: [
                        {
                            label: 'Nomor Antrian',
                            value: 'PST-001',
                            highlight: true,
                        },
                        {
                            label: 'Kode Kunjungan',
                            value: `VIS-${satker.code}-20261210-001`,
                            mono: true,
                        },
                        {
                            label: 'Kategori',
                            value: 'Pelayanan Statistik Terpadu (PST)',
                        },
                        {
                            label: 'Layanan / Keperluan',
                            value: 'Konsultasi Statistik',
                        },
                        {
                            label: 'Tujuan',
                            value: 'Pelayanan Statistik Terpadu',
                        },
                        {
                            label: 'Waktu Check-in',
                            value: '10/12/2026 09:15 WITA',
                        },
                    ],
                    ctaLabel: null,
                    attachmentLabel: null,
                };
            case 'TIKET_BARU':
                return {
                    eyebrow: `Tiket Permintaan Layanan · ${satker.name} (${satker.code})`,
                    heading: `PST-${satker.code}-2026-00001`,
                    recipientName: 'Baiq Kartika',
                    recipientSubtitle: 'Bappeda Kota Mataram',
                    rows: [
                        {
                            label: 'Nomor Tiket',
                            value: `PST-${satker.code}-2026-00001`,
                            highlight: true,
                        },
                        { label: 'PIN Lacak', value: '4829', mono: true },
                        {
                            label: 'Jenis Layanan',
                            value: 'Permintaan Data Mikro',
                        },
                        {
                            label: 'Subjek',
                            value: 'Data Susenas Kota Mataram 2025',
                        },
                        { label: 'Estimasi Selesai', value: '18/12/2026' },
                    ],
                    ctaLabel: 'Lacak Status Permintaan',
                    attachmentLabel: null,
                };
            case 'UPDATE_STATUS':
                return {
                    eyebrow: `Pembaruan Status Tiket · ${satker.name} (${satker.code})`,
                    heading: `PST-${satker.code}-2026-00001`,
                    recipientName: 'Baiq Kartika',
                    recipientSubtitle: 'Bappeda Kota Mataram',
                    rows: [
                        {
                            label: 'Nomor Tiket',
                            value: `PST-${satker.code}-2026-00001`,
                            highlight: true,
                        },
                        {
                            label: 'Status Terbaru',
                            value: 'Selesai',
                            highlight: true,
                        },
                        {
                            label: 'Jenis Layanan',
                            value: 'Permintaan Data Mikro',
                        },
                        {
                            label: 'Catatan Petugas',
                            value: 'Data telah siap diunduh melalui tautan pelacakan.',
                        },
                    ],
                    ctaLabel: 'Lihat Detail & Lacak Tiket',
                    attachmentLabel: null,
                };
            case 'PENGINGAT_SURVEI':
                return {
                    eyebrow: `Survei Kepuasan Masyarakat (SKM) · ${satker.name} (${satker.code})`,
                    heading: 'Penilaian Layanan Kunjungan',
                    recipientName: 'Rina Handayani',
                    recipientSubtitle: null,
                    rows: [
                        {
                            label: 'Kode Kunjungan',
                            value: `VIS-${satker.code}-20261210-004`,
                            highlight: true,
                        },
                        {
                            label: 'Jenis Layanan',
                            value: 'Konsultasi Statistik',
                        },
                        {
                            label: 'Tanggal Kunjungan',
                            value: '10/12/2026 09:30 WITA',
                        },
                    ],
                    ctaLabel: 'Isi Survei Kepuasan Masyarakat',
                    attachmentLabel: null,
                };
            case 'SURVEI_SKD':
                return {
                    eyebrow: `Survei Kebutuhan Data (SKD) · ${satker.name} (${satker.code})`,
                    heading: 'Undangan Responden Survei Kebutuhan Data (SKD)',
                    recipientName: 'Rina Handayani',
                    recipientSubtitle: null,
                    rows: [
                        {
                            label: 'Kode Layanan',
                            value: `VIS-${satker.code}-20261210-004`,
                            highlight: true,
                        },
                        {
                            label: 'Sumber Layanan',
                            value: 'Kunjungan Langsung',
                        },
                        {
                            label: 'Jenis Layanan',
                            value: 'Konsultasi Statistik',
                        },
                        {
                            label: 'Tanggal Layanan',
                            value: '10/12/2026 09:30 WITA',
                        },
                    ],
                    ctaLabel: 'Isi Survei Kebutuhan Data (SKD)',
                    attachmentLabel: null,
                };
            default:
                return {
                    eyebrow: `Undangan Resmi · ${satker.name} (${satker.code})`,
                    heading: 'Sosialisasi Sensus Ekonomi 2026',
                    recipientName: 'Lalu Muhammad',
                    recipientSubtitle: 'Kepala Bidang · Bappeda Kota Mataram',
                    rows: [
                        {
                            label: 'Tanggal / Waktu',
                            value: '15/12/2026 · 09:00 - 12:00 WITA',
                        },
                        { label: 'Lokasi', value: `Aula ${satker.name}` },
                        {
                            label: 'Kode Undangan',
                            value: 'MAT-8K49',
                            highlight: true,
                        },
                    ],
                    ctaLabel: null,
                    attachmentLabel: 'qr-MAT-8K49.png',
                };
        }
    })();

    return (
        <div className="overflow-hidden rounded-xl border bg-white text-slate-800 shadow-2xs dark:bg-slate-950 dark:text-slate-100">
            <div className="border-b bg-muted/40 px-4 py-2.5 text-xs">
                <span className="font-semibold text-muted-foreground">
                    Subjek:{' '}
                </span>
                <span className="font-bold text-foreground">
                    {previewSubject || '(kosong)'}
                </span>
            </div>
            <div className="bg-[#0b2447] px-5 py-4 text-white">
                <div className="text-[11px] tracking-wider text-teal-300 uppercase">
                    {meta.eyebrow}
                </div>
                <div className="mt-1 text-base font-bold">{meta.heading}</div>
            </div>
            <div className="space-y-4 p-5 text-sm leading-relaxed">
                <div>
                    Yth. <strong>{meta.recipientName}</strong>
                    {meta.recipientSubtitle && (
                        <div className="text-xs text-muted-foreground">
                            {meta.recipientSubtitle}
                        </div>
                    )}
                </div>
                <div className="whitespace-pre-line text-foreground/90">
                    {previewBody}
                </div>
                <div className="rounded-lg border bg-muted/30 p-3 text-xs">
                    <div className="grid grid-cols-3 gap-1.5">
                        {meta.rows.map((row) => (
                            <div key={row.label} className="contents">
                                <span className="font-semibold text-muted-foreground">
                                    {row.label}
                                </span>
                                <span
                                    className={`col-span-2 ${
                                        row.highlight
                                            ? 'font-mono font-bold text-mayura-teal'
                                            : row.mono
                                              ? 'font-mono font-semibold'
                                              : ''
                                    }`}
                                >
                                    {row.value}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
                {meta.ctaLabel && (
                    <div className="pt-1 text-center">
                        <span className="inline-block rounded-lg bg-[#0d9488] px-4 py-2 text-xs font-semibold text-white">
                            {meta.ctaLabel}
                        </span>
                    </div>
                )}
                {meta.attachmentLabel && (
                    <div className="inline-flex items-center gap-1.5 rounded-lg border bg-muted/40 px-3 py-1.5 text-xs">
                        <Paperclip className="size-3.5 text-mayura-teal" />
                        <span className="font-mono font-medium">
                            {meta.attachmentLabel}
                        </span>
                    </div>
                )}
            </div>
        </div>
    );
}
