import { Link, usePage } from '@inertiajs/react';
import {
    BookOpen,
    BookOpenCheck,
    Briefcase,
    Building2,
    CalendarClock,
    CalendarDays,
    CalendarOff,
    ClipboardCheck,
    ClipboardList,
    Contact,
    FileSpreadsheet,
    History,
    Info,
    LayoutGrid,
    MailPlus,
    MessageSquareText,
    Network,
    Presentation,
    QrCode,
    Settings,
    ShieldCheck,
    Ticket,
    UserCheck,
    Users,
} from 'lucide-react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { AppContent } from '@/components/app-content';
import AppLogo from '@/components/app-logo';
import { AppShell } from '@/components/app-shell';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { NavUser } from '@/components/nav-user';
import { SatkerSwitcher } from '@/components/satker-switcher';
import { Badge } from '@/components/ui/badge';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarSeparator,
    SidebarTrigger,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { dashboard } from '@/routes';
import { index as auditLogsIndex } from '@/routes/audit-logs';
import { index as dutySchedulesIndex } from '@/routes/duty-schedules';
import {
    index as eventsIndex,
    invitationVisits as eventsInvitationVisits,
} from '@/routes/events';
import { index as guideIndex } from '@/routes/guide';
import { index as holidaysIndex } from '@/routes/holidays';
import { verify as invitationsVerify } from '@/routes/invitations';
import { edit as masterSettingsEdit } from '@/routes/master-settings';
import { index as messageTemplatesIndex } from '@/routes/message-templates';
import { index as notificationsIndex } from '@/routes/notifications';
import { index as presentationIndex } from '@/routes/presentation';
import { index as profileOptionsIndex } from '@/routes/profile-options';
import { show as publicAboutShow } from '@/routes/public/about';
import { index as reportsIndex } from '@/routes/reports';
import { index as requestsIndex } from '@/routes/requests';
import { index as satkersIndex } from '@/routes/satkers';
import { index as serviceTypesIndex } from '@/routes/service-types';
import { index as skdRespondentsIndex } from '@/routes/skd-respondents';
import { index as unitsIndex } from '@/routes/units';
import { index as usersIndex } from '@/routes/users';
import { index as visitorsIndex } from '@/routes/visitors';
import { index as visitsIndex } from '@/routes/visits';
import type { BreadcrumbItem, NavItem } from '@/types';

type AuthenticatedLayoutProps = {
    breadcrumbs?: BreadcrumbItem[];
    children: React.ReactNode;
};

export function AuthenticatedLayout({
    breadcrumbs = [],
    children,
}: AuthenticatedLayoutProps) {
    const { auth, flash, mayura, name, satkerContext } = usePage().props;
    const { isCurrentUrl } = useCurrentUrl();
    const isMultiSatker = satkerContext?.multiSatker ?? false;
    const appName = mayura?.name || name || 'MAYURA';
    const appAcronym =
        mayura?.acronym ||
        'Manajemen Akses Yang Unggul, Ramah, dan Akuntabel';
    const appSlogan =
        mayura?.slogan || 'Satu Pintu untuk Semua Layanan dan Kunjungan';

    const roles = auth.user?.roles ?? [];
    const permissions = auth.user?.permissions ?? [];

    const hasRole = (role: string) => roles.includes(role);
    const hasPermission = (permission: string) =>
        permissions.includes(permission);
    const isViewerMode =
        hasRole('viewer') &&
        !hasRole('super_admin') &&
        !hasRole('admin') &&
        !hasRole('operator');

    useEffect(() => {
        if (flash?.success) {
            toast.success(flash.success);
        }
        if (flash?.error) {
            toast.error(flash.error);
        }
    }, [flash?.success, flash?.error]);

    const mainNavItems: NavItem[] = [
        {
            title: 'Dashboard',
            href: dashboard(),
            icon: LayoutGrid,
        },
    ];

    const operationalNavItems: NavItem[] = [];

    if (hasPermission('visits.view')) {
        operationalNavItems.push({
            title: 'Kunjungan Langsung',
            href: visitsIndex(),
            icon: BookOpenCheck,
        });
    }

    if (hasPermission('service_requests.view')) {
        operationalNavItems.push({
            title: 'Tiket Layanan',
            href: requestsIndex(),
            icon: Ticket,
        });
    }

    if (
        hasPermission('visits.view') ||
        hasPermission('service_requests.view')
    ) {
        operationalNavItems.push({
            title: 'Responden SKD',
            href: skdRespondentsIndex(),
            icon: ClipboardCheck,
        });
    }

    if (hasPermission('visitors.view')) {
        operationalNavItems.push({
            title: 'Data Pengunjung',
            href: visitorsIndex(),
            icon: Contact,
        });
    }

    if (hasPermission('visits.view')) {
        operationalNavItems.push({
            title: 'Jadwal Petugas Jaga',
            href: dutySchedulesIndex(),
            icon: CalendarClock,
        });
    }

    if (
        (hasRole('super_admin') || hasRole('admin') || hasRole('viewer')) &&
        hasPermission('reports.export')
    ) {
        operationalNavItems.push({
            title: 'Laporan & Ekspor',
            href: reportsIndex(),
            icon: FileSpreadsheet,
        });
    }

    const eventNavItems: NavItem[] = [];

    if (hasPermission('events.view')) {
        eventNavItems.push({
            title: 'Agenda & Undangan',
            href: eventsIndex(),
            icon: CalendarDays,
        });
        eventNavItems.push({
            title: 'Kunjungan Undangan',
            href: eventsInvitationVisits(),
            icon: UserCheck,
        });
    }

    if (hasPermission('invitations.verify')) {
        eventNavItems.push({
            title: 'Verifikasi Undangan',
            href: invitationsVerify(),
            icon: QrCode,
        });
    }

    const monitoringNavItems: NavItem[] = [];

    if (
        (hasRole('super_admin') || hasRole('admin')) &&
        hasPermission('wa_logs.view')
    ) {
        monitoringNavItems.push({
            title: 'Log Notifikasi WA',
            href: notificationsIndex(),
            icon: MessageSquareText,
        });
    }

    if (
        (hasRole('super_admin') || hasRole('admin')) &&
        hasPermission('audit_logs.view')
    ) {
        monitoringNavItems.push({
            title: 'Audit Log',
            href: auditLogsIndex(),
            icon: History,
        });
    }

    const masterNavItems: NavItem[] = [];

    if (
        isMultiSatker &&
        hasRole('super_admin') &&
        hasPermission('satkers.view')
    ) {
        masterNavItems.push({
            title: 'Satker',
            href: satkersIndex(),
            icon: Building2,
        });
    }

    if (hasPermission('units.view')) {
        masterNavItems.push({
            title: 'Unit Kerja',
            href: unitsIndex(),
            icon: Network,
        });
    }

    if (hasPermission('service_types.view')) {
        masterNavItems.push({
            title: 'Jenis Layanan & SLA',
            href: serviceTypesIndex(),
            icon: ClipboardList,
        });
    }

    if (
        (hasRole('super_admin') || hasRole('admin')) &&
        hasPermission('users.view')
    ) {
        masterNavItems.push({
            title: 'Pegawai & Akses',
            href: usersIndex(),
            icon: Users,
        });
    }

    if (hasRole('super_admin') || hasRole('admin')) {
        masterNavItems.push({
            title: 'Hari Libur & Hari Kerja',
            href: holidaysIndex(),
            icon: CalendarOff,
        });
        masterNavItems.push({
            title: 'Pekerjaan & Pendidikan',
            href: profileOptionsIndex(),
            icon: Briefcase,
        });
        masterNavItems.push({
            title: 'Template Pesan WA & Email',
            href: messageTemplatesIndex(),
            icon: MailPlus,
        });
        masterNavItems.push({
            title: 'Settings',
            href: masterSettingsEdit(),
            icon: Settings,
        });
    }

    const aboutSatkerSlug =
        satkerContext?.activeSatker?.slug ??
        auth.user?.satker?.slug ??
        satkerContext?.availableSatkers?.[0]?.slug ??
        null;

    const helpNavItems: NavItem[] = [
        {
            title: 'Pedoman Penggunaan',
            href: guideIndex(),
            icon: BookOpen,
        },
        {
            title: 'Materi Presentasi',
            href: presentationIndex(),
            icon: Presentation,
        },
        ...(aboutSatkerSlug
            ? [
                  {
                      title: 'Tentang & Filosofi Logo',
                      href: publicAboutShow(aboutSatkerSlug),
                      icon: Info,
                  },
              ]
            : []),
    ];

    const primaryRole = roles[0] ?? 'user';

    return (
        <AppShell variant="sidebar">
            <Sidebar collapsible="icon" variant="inset">
                <SidebarHeader className="border-b border-sidebar-border pb-3">
                    <SidebarMenu>
                        <SidebarMenuItem>
                            <SidebarMenuButton
                                size="lg"
                                asChild
                                className="hover:bg-sidebar-accent/70"
                            >
                                <Link href={dashboard()} prefetch>
                                    <AppLogo />
                                </Link>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    </SidebarMenu>
                </SidebarHeader>

                <SidebarContent className="gap-2.5 pt-2 pb-3">
                    <SidebarGroup className="px-2 py-0">
                        <SidebarGroupLabel className="text-[11px] font-semibold tracking-wider text-sidebar-foreground/60 uppercase">
                            Menu Utama
                        </SidebarGroupLabel>
                        <SidebarMenu>
                            {mainNavItems.map((item) => (
                                <SidebarMenuItem key={item.title}>
                                    <SidebarMenuButton
                                        asChild
                                        isActive={isCurrentUrl(item.href)}
                                        tooltip={{ children: item.title }}
                                        className="rounded-lg transition-colors hover:bg-white/10 hover:text-white data-[active=true]:bg-mayura-teal data-[active=true]:font-semibold data-[active=true]:text-white data-[active=true]:shadow-xs"
                                    >
                                        <Link href={item.href} prefetch>
                                            {item.icon && <item.icon />}
                                            <span>{item.title}</span>
                                        </Link>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                            ))}
                        </SidebarMenu>
                    </SidebarGroup>

                    {operationalNavItems.length > 0 && (
                        <SidebarGroup
                            className="px-2 py-0"
                            data-test="sidebar-group-operasional"
                        >
                            <div className="rounded-xl border border-teal-400/20 bg-teal-500/[0.07] p-1.5 group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0">
                                <SidebarGroupLabel className="h-7 gap-2 px-2 text-[11px] font-bold tracking-wider text-teal-300 uppercase">
                                    <span className="size-2 shrink-0 rounded-full bg-teal-400 shadow-[0_0_6px_rgba(45,212,191,0.8)]" />
                                    <span>Operasional Layanan</span>
                                </SidebarGroupLabel>
                                <SidebarMenu>
                                    {operationalNavItems.map((item) => (
                                        <SidebarMenuItem key={item.title}>
                                            <SidebarMenuButton
                                                asChild
                                                isActive={isCurrentUrl(
                                                    item.href,
                                                )}
                                                tooltip={{
                                                    children: item.title,
                                                }}
                                                className="rounded-lg transition-colors hover:bg-white/10 hover:text-white data-[active=true]:bg-mayura-teal data-[active=true]:font-semibold data-[active=true]:text-white data-[active=true]:shadow-xs"
                                            >
                                                <Link href={item.href} prefetch>
                                                    {item.icon && <item.icon />}
                                                    <span>{item.title}</span>
                                                </Link>
                                            </SidebarMenuButton>
                                        </SidebarMenuItem>
                                    ))}
                                </SidebarMenu>
                            </div>
                        </SidebarGroup>
                    )}

                    {eventNavItems.length > 0 && (
                        <SidebarGroup
                            className="px-2 py-0"
                            data-test="sidebar-group-events"
                        >
                            <div className="rounded-xl border border-amber-400/25 bg-amber-500/[0.08] p-1.5 group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0">
                                <SidebarGroupLabel className="h-7 gap-2 px-2 text-[11px] font-bold tracking-wider text-amber-300 uppercase">
                                    <span className="size-2 shrink-0 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.8)]" />
                                    <span>Events / Kegiatan</span>
                                </SidebarGroupLabel>
                                <SidebarMenu>
                                    {eventNavItems.map((item) => (
                                        <SidebarMenuItem key={item.title}>
                                            <SidebarMenuButton
                                                asChild
                                                isActive={isCurrentUrl(
                                                    item.href,
                                                )}
                                                tooltip={{
                                                    children: item.title,
                                                }}
                                                className="rounded-lg transition-colors hover:bg-white/10 hover:text-white data-[active=true]:bg-mayura-gold data-[active=true]:font-semibold data-[active=true]:text-white data-[active=true]:shadow-xs"
                                            >
                                                <Link href={item.href} prefetch>
                                                    {item.icon && <item.icon />}
                                                    <span>{item.title}</span>
                                                </Link>
                                            </SidebarMenuButton>
                                        </SidebarMenuItem>
                                    ))}
                                </SidebarMenu>
                            </div>
                        </SidebarGroup>
                    )}

                    {(operationalNavItems.length > 0 ||
                        eventNavItems.length > 0) &&
                        (masterNavItems.length > 0 ||
                            monitoringNavItems.length > 0) && (
                            <SidebarSeparator className="mx-3 my-0.5 bg-white/10" />
                        )}

                    {masterNavItems.length > 0 && (
                        <SidebarGroup className="px-2 py-0">
                            <SidebarGroupLabel className="text-[11px] font-semibold tracking-wider text-sidebar-foreground/60 uppercase">
                                Master Data
                            </SidebarGroupLabel>
                            <SidebarMenu>
                                {masterNavItems.map((item) => (
                                    <SidebarMenuItem key={item.title}>
                                        <SidebarMenuButton
                                            asChild
                                            isActive={isCurrentUrl(item.href)}
                                            tooltip={{ children: item.title }}
                                            className="rounded-lg transition-colors hover:bg-white/10 hover:text-white data-[active=true]:bg-mayura-teal data-[active=true]:font-semibold data-[active=true]:text-white data-[active=true]:shadow-xs"
                                        >
                                            <Link href={item.href} prefetch>
                                                {item.icon && <item.icon />}
                                                <span>{item.title}</span>
                                            </Link>
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                ))}
                            </SidebarMenu>
                        </SidebarGroup>
                    )}

                    {monitoringNavItems.length > 0 && (
                        <SidebarGroup className="px-2 py-0">
                            <SidebarGroupLabel className="text-[11px] font-semibold tracking-wider text-sidebar-foreground/60 uppercase">
                                Monitoring &amp; Sistem
                            </SidebarGroupLabel>
                            <SidebarMenu>
                                {monitoringNavItems.map((item) => (
                                    <SidebarMenuItem key={item.title}>
                                        <SidebarMenuButton
                                            asChild
                                            isActive={isCurrentUrl(item.href)}
                                            tooltip={{ children: item.title }}
                                            className="rounded-lg transition-colors hover:bg-white/10 hover:text-white data-[active=true]:bg-mayura-teal data-[active=true]:font-semibold data-[active=true]:text-white data-[active=true]:shadow-xs"
                                        >
                                            <Link href={item.href} prefetch>
                                                {item.icon && <item.icon />}
                                                <span>{item.title}</span>
                                            </Link>
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                ))}
                            </SidebarMenu>
                        </SidebarGroup>
                    )}

                    <SidebarSeparator className="mx-3 my-0.5 bg-white/10" />

                    <SidebarGroup
                        className="px-2 py-0"
                        data-test="sidebar-group-panduan"
                    >
                        <SidebarGroupLabel className="text-[11px] font-semibold tracking-wider text-sidebar-foreground/60 uppercase">
                            Bantuan &amp; Panduan
                        </SidebarGroupLabel>
                        <SidebarMenu>
                            {helpNavItems.map((item) => (
                                <SidebarMenuItem key={item.title}>
                                    <SidebarMenuButton
                                        asChild
                                        isActive={isCurrentUrl(item.href)}
                                        tooltip={{ children: item.title }}
                                        className="rounded-lg transition-colors hover:bg-white/10 hover:text-white data-[active=true]:bg-mayura-teal data-[active=true]:font-semibold data-[active=true]:text-white data-[active=true]:shadow-xs"
                                    >
                                        <Link href={item.href}>
                                            {item.icon && <item.icon />}
                                            <span>{item.title}</span>
                                        </Link>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                            ))}
                        </SidebarMenu>
                    </SidebarGroup>
                </SidebarContent>

                <SidebarFooter className="border-t border-sidebar-border pt-3">
                    <div className="px-2 py-1 group-data-[collapsible=icon]:hidden">
                        <Badge
                            variant="secondary"
                            className="flex w-full items-center justify-center gap-1.5 border border-white/15 bg-white/10 text-[11px] font-semibold text-white"
                        >
                            <ShieldCheck className="size-3.5 text-mayura-gold" />
                            <span className="uppercase">
                                {isViewerMode
                                    ? 'Mode Pantau · Viewer'
                                    : primaryRole}
                            </span>
                        </Badge>
                    </div>
                    <NavUser />
                </SidebarFooter>
            </Sidebar>

            <AppContent
                variant="sidebar"
                className="min-w-0 overflow-x-clip bg-background"
            >
                <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-2 border-b bg-card/95 px-4 backdrop-blur-sm transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 md:px-6">
                    <div className="flex min-w-0 items-center gap-2">
                        <SidebarTrigger className="-ml-1" />
                        <Breadcrumbs breadcrumbs={breadcrumbs} />
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                        {isViewerMode && (
                            <Badge
                                variant="outline"
                                className="hidden border-mayura-gold/40 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 sm:inline-flex dark:bg-amber-950/50 dark:text-amber-200"
                                data-test="viewer-mode-badge"
                            >
                                Mode Pantau
                            </Badge>
                        )}
                        <SatkerSwitcher />
                    </div>
                </header>
                <div className="flex flex-1 flex-col">{children}</div>
                <footer
                    className="mt-auto border-t bg-card/70 px-4 py-3 text-[11px] text-muted-foreground md:px-6"
                    data-test="dashboard-mayura-footer"
                >
                    <div className="flex flex-col justify-between gap-1 font-sans sm:flex-row sm:items-center">
                        <div>
                            <span className="font-bold text-mayura-navy dark:text-white">
                                {appName}
                            </span>
                            <span className="mx-1.5 text-muted-foreground/60">
                                —
                            </span>
                            <span>{appAcronym}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                            <span className="font-medium text-mayura-teal italic dark:text-teal-300">
                                &ldquo;{appSlogan}&rdquo;
                            </span>
                            {aboutSatkerSlug && (
                                <Link
                                    href={publicAboutShow(aboutSatkerSlug)}
                                    className="inline-flex items-center gap-1 font-semibold text-mayura-navy hover:text-mayura-teal hover:underline dark:text-slate-200"
                                    data-test="dashboard-about-mayura-link"
                                >
                                    <Info className="size-3 text-mayura-gold" />
                                    <span>Filosofi Logo</span>
                                </Link>
                            )}
                        </div>
                    </div>
                </footer>
            </AppContent>
        </AppShell>
    );
}

export default AuthenticatedLayout;
