import AuthenticatedLayout from '@/layouts/AuthenticatedLayout';
import type { BreadcrumbItem } from '@/types';

export default function AppLayout({
    breadcrumbs = [],
    children,
}: {
    breadcrumbs?: BreadcrumbItem[];
    children: React.ReactNode;
}) {
    return (
        <AuthenticatedLayout breadcrumbs={breadcrumbs}>
            {children}
        </AuthenticatedLayout>
    );
}
