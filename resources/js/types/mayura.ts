import type { SatkerSummary, UnitSummary } from './auth';

export type MayuraBrandColor = {
    key: 'primary' | 'accent' | string;
    name: string;
    hex: string;
    ratio: string;
    role: string;
    meaning: string;
};

export type MayuraPhilosophyElement = {
    key: 'roof' | 'portal' | 'pillars' | 'wave' | 'typography' | string;
    title: string;
    subtitle: string;
    description: string;
};

export type MayuraPhilosophy = {
    history_title: string;
    history_summary: string;
    elements: MayuraPhilosophyElement[];
    guidelines: {
        dos: string[];
        donts: string[];
    };
};

export type MayuraIdentity = {
    name: string;
    acronym: string;
    slogan: string;
    logo_path?: string;
    logo_url?: string | null;
    brand_colors?: MayuraBrandColor[];
    philosophy?: MayuraPhilosophy;
};

export type SatkerContextData = {
    multiSatker: boolean;
    isSuperAdmin: boolean;
    activeSatker: SatkerSummary | null;
    availableSatkers: SatkerSummary[];
};

export type FlashMessages = {
    success?: string | null;
    error?: string | null;
};

export type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
};

export type PaginatedData<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    links: PaginationLink[];
};

export type SatkerItem = {
    id: number;
    code: string;
    slug: string;
    name: string;
    address: string;
    phone: string;
    logo_url: string | null;
    is_active: boolean;
    units_count?: number;
    users_count?: number;
    service_types_count?: number;
    created_at?: string;
};

export type UnitItem = {
    id: number;
    satker_id: number;
    code: string;
    name: string;
    is_pst: boolean;
    is_active: boolean;
    users_count?: number;
    events_count?: number;
    assigned_requests_count?: number;
    visits_count?: number;
    satker?: SatkerSummary | null;
};

export type ServiceCustomFieldType = 'text' | 'textarea' | 'select';

export type ServiceCustomField = {
    key: string;
    label: string;
    type: ServiceCustomFieldType;
    options: string[];
    required: boolean;
};

export type ReceiptCustomAnswer = {
    key: string;
    label: string;
    value: string;
};

export type ServiceTypeItem = {
    id: number;
    satker_id: number;
    category: 'PST' | 'URUSAN_KANTOR';
    name: string;
    sla_days: number;
    requires_document: boolean;
    sort_order: number;
    custom_fields: ServiceCustomField[] | null;
    is_active: boolean;
    satker?: SatkerSummary | null;
};

export type ManagedUserItem = {
    id: number;
    satker_id: number | null;
    unit_id: number | null;
    nip: string | null;
    username: string;
    full_name: string;
    email: string;
    phone_wa: string;
    is_active: boolean;
    role: string | null;
    role_label?: string | null;
    last_login_at: string | null;
    last_login_ip: string | null;
    satker: SatkerSummary | null;
    unit: UnitSummary | null;
};

export type SelectOption = {
    value: string;
    label: string;
};

export type PublicSatkerInfo = {
    id: number;
    code: string;
    slug: string;
    name: string;
    address: string;
    phone: string;
    email?: string | null;
    bps_website_url?: string | null;
    logo_url: string | null;
};

export type PublicServiceOption = {
    id: number;
    satker_id?: number;
    category?: 'PST' | 'URUSAN_KANTOR';
    name: string;
    sla_days: number;
    requires_document?: boolean;
    sort_order?: number;
    custom_fields?: ServiceCustomField[] | null;
};

export type PublicUnitOption = {
    id: number;
    satker_id?: number;
    code: string;
    name: string;
    is_pst: boolean;
};

export type PublicEmployeeOption = {
    id: number;
    satker_id?: number;
    unit_id: number | null;
    full_name: string;
};

export type GuestbookReceipt = {
    visit_code: string;
    queue_number: string | null;
    visitor_name: string | null;
    phone_wa: string | null;
    email?: string | null;
    visit_category: 'PST' | 'URUSAN_KANTOR' | 'UNDANGAN';
    visit_party_type?: 'PERORANGAN' | 'KELOMPOK';
    male_count?: number | null;
    female_count?: number | null;
    photo_url?: string | null;
    service_type_name: string | null;
    target_unit_name: string | null;
    target_employee_name: string | null;
    purpose_detail?: string | null;
    custom_answers?: ReceiptCustomAnswer[];
    checkin_at: string;
};

export type InstitutionType =
    | 'OPD/Pemerintah'
    | 'Akademisi/Mahasiswa'
    | 'Swasta'
    | 'Media'
    | 'Umum';

export type VisitorProfilePayload = {
    full_name: string;
    phone_wa: string;
    email: string | null;
    gender: 'L' | 'P' | null;
    birth_year: number | null;
    institution_type: InstitutionType;
    institution_name: string | null;
    occupation: string | null;
    education: string | null;
    address: string | null;
};

export type VisitorItem = {
    id: number;
    satker_id: number;
    full_name: string;
    phone_wa: string;
    email: string | null;
    gender: 'L' | 'P' | null;
    birth_year?: number | null;
    institution_type: InstitutionType;
    institution_name: string | null;
    occupation: string | null;
    education?: string | null;
    address?: string | null;
    latest_photo_url?: string | null;
    visits_count: number;
    service_requests_count: number;
    created_at?: string | null;
    updated_at: string;
    satker?: Pick<SatkerSummary, 'id' | 'code' | 'name'> | null;
};

export type VisitorVisitHistoryItem = {
    id: number;
    visit_code: string;
    queue_number?: string | null;
    visit_category: 'PST' | 'URUSAN_KANTOR' | 'UNDANGAN';
    visit_party_type?: 'PERORANGAN' | 'KELOMPOK';
    male_count?: number | null;
    female_count?: number | null;
    status: 'MENUNGGU' | 'DILAYANI' | 'SELESAI' | 'BATAL';
    purpose_detail: string | null;
    follow_up_note?: string | null;
    custom_answers?: Record<string, string> | null;
    attachment_url: string | null;
    photo_url?: string | null;
    checkin_at: string;
    called_at?: string | null;
    served_at?: string | null;
    checkout_at: string | null;
    service_type: { id: number; name: string } | null;
    target_unit: { id: number; code: string; name: string } | null;
    target_employee: { id: number; full_name: string } | null;
    handler: { id: number; full_name: string } | null;
    linked_request: {
        id: number;
        ticket_number: string;
        current_status: string;
    } | null;
};

export type VisitorRequestHistoryItem = {
    id: number;
    ticket_number: string;
    channel: string;
    subject: string;
    current_status: string;
    due_date: string | null;
    created_at: string | null;
    service_type: { id: number; name: string } | null;
    assigned_unit: { id: number; code: string; name: string } | null;
    assignee: { id: number; full_name: string } | null;
};

export type VisitFeedbackSummary = {
    id: number;
    rating: number;
    staff_rating?: number | null;
    facility_rating?: number | null;
    comment?: string | null;
    created_at?: string | null;
};

export type VisitItem = {
    id: number;
    satker_id: number;
    visit_code: string;
    queue_number: string | null;
    visitor_id: number;
    visit_category: 'PST' | 'URUSAN_KANTOR' | 'UNDANGAN';
    visit_party_type: 'PERORANGAN' | 'KELOMPOK';
    male_count: number | null;
    female_count: number | null;
    service_type_id: number | null;
    target_unit_id: number | null;
    target_employee_id: number | null;
    purpose_detail: string | null;
    follow_up_note: string | null;
    custom_answers: Record<string, string> | null;
    attachment_url: string | null;
    photo_url: string | null;
    status: 'MENUNGGU' | 'DILAYANI' | 'SELESAI' | 'BATAL';
    linked_request_id: number | null;
    checkin_at: string;
    called_at?: string | null;
    served_at?: string | null;
    call_count?: number;
    checkout_at: string | null;
    feedback_reminded_at?: string | null;
    is_skd_respondent?: boolean;
    skd_sent_at?: string | null;
    skd_sent_count?: number;
    handled_by: number | null;
    satker?:
        | (Pick<SatkerSummary, 'id' | 'code' | 'name'> & { slug?: string })
        | null;
    visitor?: {
        id: number;
        full_name: string;
        phone_wa: string;
        email?: string | null;
        gender?: 'L' | 'P' | null;
        birth_year?: number | null;
        occupation?: string | null;
        education?: string | null;
        institution_type: InstitutionType;
        institution_name: string | null;
        address?: string | null;
    } | null;
    service_type?: {
        id: number;
        category: string;
        name: string;
        sla_days: number;
        custom_fields?: ServiceCustomField[] | null;
    } | null;
    target_unit?: { id: number; code: string; name: string } | null;
    target_employee?: { id: number; full_name: string } | null;
    handler?: { id: number; full_name: string } | null;
    feedbacks?: VisitFeedbackSummary[];
    linked_request?: {
        id: number;
        ticket_number: string;
        tracking_pin: string;
        current_status: string;
        feedbacks?: VisitFeedbackSummary[];
    } | null;
};

export type VisitStats = {
    todayTotal: number;
    waiting: number;
    serving: number;
    completedToday: number;
};

export type InvitationVisitItem = {
    id: number;
    satker_id: number;
    visit_code: string;
    purpose_detail: string | null;
    status: 'MENUNGGU' | 'DILAYANI' | 'SELESAI' | 'BATAL';
    checkin_at: string;
    feedback_reminded_at?: string | null;
    has_feedback?: boolean;
    feedback?: VisitFeedbackSummary | null;
    satker: Pick<SatkerSummary, 'id' | 'code' | 'name'> | null;
    visitor: {
        id: number;
        full_name: string;
        phone_wa: string;
        email: string | null;
        institution_type: InstitutionType;
        institution_name: string | null;
    } | null;
    invitation: {
        id: number;
        event_id: number;
        invite_code: string;
        invitee_name: string;
        invitee_institution: string | null;
        invitee_position: string | null;
        invitee_phone_wa: string;
        has_signature: boolean;
    } | null;
    event: {
        id: number;
        event_code: string;
        title: string;
        event_date: string;
        location: string;
        status?: EventStatus;
        status_label?: string;
    } | null;
    target_unit: { id: number; code: string; name: string } | null;
    handler: { id: number; full_name: string } | null;
};

export type InvitationVisitStats = {
    total: number;
    todayTotal: number;
    thisMonth: number;
    eventsCount: number;
    feedbackSubmitted?: number;
    feedbackPending?: number;
};

export type EventStatus = 'DRAFT' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export type EventInvitationMode = 'DIRECT' | 'CONFIRMATION';

export type EventInstitutionQuotaItem = {
    id: number;
    institution_name: string;
    quota: number;
    used: number;
    remaining?: number;
};

export type EventRequirementStage = 'PRE_EVENT' | 'EXECUTION' | 'POST_EVENT';

export type EventRequirementFileItem = {
    id: number;
    original_filename: string;
    mime_type: string | null;
    file_size: number | null;
    is_image: boolean;
    preview_url: string;
    download_url: string;
    uploaded_at: string | null;
};

export type EventRequirementItem = {
    id: number;
    event_id: number;
    title: string;
    category: string;
    is_documentation: boolean;
    is_material: boolean;
    stage: EventRequirementStage;
    stage_label: string;
    is_required: boolean;
    sort_order: number;
    is_uploaded: boolean;
    original_filename: string | null;
    mime_type: string | null;
    file_size: number | null;
    external_url: string | null;
    notes: string | null;
    uploaded_at: string | null;
    uploader: { id: number; full_name: string } | null;
    download_url: string | null;
    files: EventRequirementFileItem[];
};

export type EventOperatorOption = {
    id: number;
    satker_id: number | null;
    full_name: string;
    nip: string | null;
};

export type EventItem = {
    id: number;
    satker_id: number;
    event_code: string;
    title: string;
    description?: string | null;
    event_date: string;
    start_time: string;
    end_time: string | null;
    location: string;
    unit_id: number | null;
    max_participants?: number | null;
    invitation_mode?: EventInvitationMode;
    invitation_mode_label?: string;
    lock_institutions?: boolean;
    requires_signature?: boolean;
    attendance_pdf_columns?: string[];
    confirmation_url?: string;
    self_checkin_url?: string;
    self_checkin_qr_url?: string;
    institution_quotas?: EventInstitutionQuotaItem[];
    status: EventStatus;
    invitations_count?: number;
    attended_count?: number;
    requirements_total?: number;
    requirements_uploaded?: number;
    post_event_pending_count?: number;
    requirements?: EventRequirementItem[];
    satker?: Pick<SatkerSummary, 'id' | 'code' | 'name'> | null;
    unit?: { id: number; code: string; name: string } | null;
    creator?: { id: number; full_name: string } | null;
    list_maker_id?: number | null;
    list_maker?: {
        id: number;
        full_name: string;
        nip: string | null;
    } | null;
    has_list_maker_signature?: boolean;
    list_maker_signature_url?: string | null;
    attendance_pdf_place?: string | null;
    attendance_pdf_date?: string | null;
};

export type InvitationItem = {
    id: number;
    event_id: number;
    event_institution_quota_id?: number | null;
    invitee_name: string;
    invitee_gender?: 'L' | 'P' | null;
    invitee_institution: string | null;
    invitee_position?: string | null;
    invitee_phone_wa: string;
    invitee_email?: string | null;
    invite_code: string;
    qr_token: string;
    wa_sent_status: 'PENDING' | 'SENT' | 'FAILED';
    wa_sent_at: string | null;
    email_sent_at?: string | null;
    confirmed_at?: string | null;
    checkin_status: 'BELUM_HADIR' | 'HADIR';
    checkin_at: string | null;
    has_signature?: boolean;
    signed_at?: string | null;
    signature_url?: string | null;
    verifier: { id: number; full_name: string } | null;
};

export type VerificationOutcome =
    | 'VERIFIED'
    | 'ALREADY_CHECKED_IN'
    | 'DATE_WARNING'
    | 'EVENT_INACTIVE'
    | 'WRONG_EVENT'
    | 'WRONG_SATKER'
    | 'NOT_FOUND';

export type VerificationResult = {
    outcome: VerificationOutcome;
    http_status: number;
    message: string;
    requires_confirmation?: boolean;
    submitted_code?: string;
    invitation?: {
        id: number;
        invitee_name: string;
        invitee_gender?: 'L' | 'P' | null;
        invitee_institution: string | null;
        invitee_position?: string | null;
        invitee_phone_wa: string;
        invitee_email?: string | null;
        invite_code: string;
        checkin_status: string;
        checkin_at: string | null;
        verified_by: string | null;
        has_signature?: boolean;
        signed_at?: string | null;
        signature_url?: string | null;
        event: {
            id: number;
            event_code: string;
            title: string;
            event_date: string;
            location: string;
            requires_signature?: boolean;
        };
    };
    previous_checkin?: {
        checkin_at: string | null;
        verified_by: string | null;
    };
    visit?: {
        id: number;
        visit_code: string;
        checkin_at: string;
    };
};

export type RecentCheckInItem = {
    id: number;
    invitee_name: string;
    invitee_institution: string | null;
    invite_code: string;
    checkin_at: string | null;
    verifier_name: string | null;
    event: {
        event_code: string;
        title: string;
    } | null;
};

export type RequestStatus =
    | 'DIAJUKAN'
    | 'VERIFIKASI_BERKAS'
    | 'PERLU_REVISI'
    | 'DIPROSES'
    | 'MENUNGGU_PERSETUJUAN'
    | 'SELESAI'
    | 'DITOLAK';

export type RequestChannel = 'ONLINE' | 'WALK_IN_PST' | 'WHATSAPP';

export type SlaLevel = 'GREEN' | 'YELLOW' | 'RED' | 'DONE';

export type SlaIndicator = {
    level: SlaLevel;
    label: string;
    days_remaining: number | null;
};

export type RequestTrackingLogItem = {
    id: number;
    status_from: RequestStatus | null;
    status_to: RequestStatus;
    status_to_label: string;
    public_note: string | null;
    internal_note?: string | null;
    is_visible_to_visitor: boolean;
    updater_name?: string | null;
    created_at: string | null;
};

export type PublicRequestReceipt = {
    ticket_number: string;
    tracking_pin: string;
    visitor_name: string | null;
    phone_wa: string | null;
    email?: string | null;
    service_type_name: string | null;
    subject: string;
    due_date: string | null;
    sla_days: number | null;
    created_at: string | null;
};

export type PublicTrackingPayload = {
    id: number;
    ticket_number: string;
    tracking_pin: string;
    channel: RequestChannel;
    subject: string;
    description: string;
    attachment_url: string | null;
    current_status: RequestStatus;
    current_status_label: string;
    due_date: string | null;
    result_file_url: string | null;
    download_result_url: string | null;
    completed_at: string | null;
    created_at: string | null;
    sla: SlaIndicator;
    visitor_name: string | null;
    service_type: {
        id: number;
        name: string;
        sla_days: number;
    } | null;
    assigned_unit: {
        id: number;
        code: string;
        name: string;
    } | null;
    logs: RequestTrackingLogItem[];
};

export type ServiceRequestListItem = {
    id: number;
    satker_id: number;
    ticket_number: string;
    channel: RequestChannel;
    subject: string;
    current_status: RequestStatus;
    current_status_label: string;
    due_date: string | null;
    completed_at: string | null;
    feedback_reminded_at?: string | null;
    is_skd_respondent?: boolean;
    skd_sent_at?: string | null;
    skd_sent_count?: number;
    created_at: string | null;
    result_file_url: string | null;
    sla: SlaIndicator;
    allowed_next_statuses: SelectOption[];
    can_assign: boolean;
    can_claim: boolean;
    can_update_status: boolean;
    can_send_skd?: boolean;
    can_remind_feedback?: boolean;
    can_delete?: boolean;
    satker?: {
        id: number;
        code: string;
        name: string;
        slug: string;
    } | null;
    visitor?: {
        id: number;
        full_name: string;
        phone_wa: string;
        institution_type: InstitutionType;
        institution_name: string | null;
    } | null;
    service_type?: {
        id: number;
        name: string;
        sla_days: number;
    } | null;
    assigned_unit?: {
        id: number;
        code: string;
        name: string;
    } | null;
    assignee?: {
        id: number;
        full_name: string;
        unit_id: number | null;
    } | null;
    feedback?: VisitFeedbackSummary | null;
};

export type ServiceRequestDetail = {
    id: number;
    satker_id: number;
    ticket_number: string;
    tracking_pin: string;
    channel: RequestChannel;
    subject: string;
    description: string;
    attachment_url: string | null;
    result_file_url: string | null;
    assigned_unit_id: number | null;
    assigned_to: number | null;
    current_status: RequestStatus;
    current_status_label: string;
    due_date: string | null;
    completed_at: string | null;
    feedback_reminded_at?: string | null;
    is_skd_respondent?: boolean;
    skd_sent_at?: string | null;
    skd_sent_count?: number;
    created_at: string | null;
    sla: SlaIndicator;
    satker: {
        id: number;
        code: string;
        name: string;
        slug: string;
    } | null;
    visitor: {
        id: number;
        full_name: string;
        phone_wa: string;
        email: string | null;
        institution_type: InstitutionType;
        institution_name: string | null;
        occupation: string | null;
    } | null;
    service_type: {
        id: number;
        name: string;
        sla_days: number;
        requires_document: boolean;
    } | null;
    assigned_unit: {
        id: number;
        code: string;
        name: string;
    } | null;
    assignee: {
        id: number;
        full_name: string;
        unit_id: number | null;
    } | null;
    feedback?: VisitFeedbackSummary | null;
    logs: RequestTrackingLogItem[];
};

export type ServiceRequestStats = {
    total: number;
    open: number;
    slaWarning: number;
    slaOverdue: number;
};

export type WaLogStatus = 'QUEUED' | 'SENT' | 'FAILED';

export type WaTemplateType =
    | 'UNDANGAN'
    | 'KUNJUNGAN_BARU'
    | 'TIKET_BARU'
    | 'PERMINTAAN_ONLINE_BARU'
    | 'UPDATE_STATUS'
    | 'TAMU_DATANG'
    | 'PENGINGAT_SURVEI'
    | 'SURVEI_SKD'
    | 'JADWAL_JAGA'
    | 'RESET_PASSWORD';

export type WaNotificationLogItem = {
    id: number;
    satker_id: number;
    recipient_phone: string;
    template_type: WaTemplateType;
    template_type_label: string;
    message_body: string;
    status: WaLogStatus;
    status_label: string;
    sent_at: string | null;
    created_at: string | null;
    can_retry: boolean;
    satker: Pick<SatkerSummary, 'id' | 'code' | 'name'> | null;
};

export type AuditLogItem = {
    id: number;
    action: string;
    entity_name: string;
    entity_id: number | null;
    changes_json: Record<string, unknown> | null;
    ip_address: string | null;
    created_at: string | null;
    satker: Pick<SatkerSummary, 'id' | 'code' | 'name'> | null;
    user: {
        id: number;
        full_name: string;
        email: string;
    } | null;
};

export type SurveyTarget = {
    type: 'visit' | 'ticket';
    code: string;
    service_name: string;
    subject: string;
    visitor_name: string | null;
    handler_name?: string | null;
    status: string;
    is_eligible: boolean;
    ineligible_reason: string | null;
    already_submitted: boolean;
    existing_rating: number | null;
    existing_staff_rating?: number | null;
    existing_facility_rating?: number | null;
    existing_comment: string | null;
};

export type FeedbackReceipt = {
    reference_code: string;
    rating: number;
    staff_rating?: number | null;
    facility_rating?: number | null;
    comment: string | null;
    submitted_at: string | null;
    updated?: boolean;
};

export type VisitTrendPoint = {
    key: string;
    label: string;
    PST: number;
    URUSAN_KANTOR: number;
    UNDANGAN: number;
    total: number;
};

export type DashboardRecentVisitItem = {
    id: number;
    visit_code: string;
    queue_number: string | null;
    visitor_name: string;
    institution_name: string | null;
    visit_category: 'PST' | 'URUSAN_KANTOR' | 'UNDANGAN';
    service_name: string | null;
    status: 'MENUNGGU' | 'DILAYANI' | 'SELESAI' | 'BATAL';
    checkin_at: string;
    served_at: string | null;
    checkout_at: string | null;
    handler_name: string | null;
};

export type DashboardUpcomingEventItem = {
    id: number;
    event_code: string;
    title: string;
    event_date: string;
    event_date_day: string;
    event_date_month: string;
    start_time: string;
    location: string;
    invitation_mode: EventInvitationMode;
    max_participants: number | null;
    invitations_count: number;
    attended_count: number;
    is_today: boolean;
};

export type SlaPerformanceItem = {
    service_type_id: number;
    service_name: string;
    satker_code: string | null;
    sla_days: number;
    completed_total: number;
    on_time: number;
    late: number;
    on_time_rate: number | null;
    in_progress: number;
};

export type QueueServingPstItem = {
    id: number;
    queue_number: string;
    visitor: { id: number; full_name: string } | null;
    service_type: { id: number; name: string } | null;
    handler: { id: number; full_name: string } | null;
    called_at: string | null;
    call_count: number;
};

export type QueueWaitingPstItem = {
    id: number;
    queue_number: string;
    service_type: { id: number; name: string } | null;
    checkin_at: string;
};

export type QueueServingKantorItem = {
    id: number;
    queue_number: string;
    visitor: { id: number; full_name: string } | null;
    service_type: { id: number; name: string } | null;
    target_unit: { id: number; code: string; name: string } | null;
    target_employee: { id: number; full_name: string } | null;
    called_at: string | null;
    call_count: number;
};

export type PublicDutyRoster = {
    date: string;
    receptionist: {
        full_name: string;
        unit_name: string | null;
    } | null;
    pst_officers: {
        slot_number: number;
        full_name: string;
        unit_name: string | null;
    }[];
};

export type DailyDutyRoster = {
    date: string;
    date_label: string;
    receptionist: {
        id: number;
        user_id: number;
        full_name: string;
        unit_name: string | null;
        notified_at: string | null;
    } | null;
    pst_officers: {
        id: number;
        slot_number: number;
        user_id: number;
        full_name: string;
        unit_name: string | null;
        notified_at: string | null;
    }[];
    notes: string | null;
    total_assigned: number;
    is_complete: boolean;
    all_notified: boolean;
};

export type MessageTemplatePlaceholder = {
    key: string;
    label: string;
    sample: string;
};

export type MessageTemplateItem = {
    channel: 'whatsapp' | 'email';
    template_key: string;
    title: string;
    description: string;
    subject: string | null;
    body: string;
    default_subject: string | null;
    default_body: string;
    is_custom: boolean;
    updated_at: string | null;
    updated_by_name: string | null;
    placeholders: MessageTemplatePlaceholder[];
};

export type OfficeStatus = {
    is_open: boolean;
    is_working_day?: boolean;
    is_weekend: boolean;
    is_holiday: boolean;
    is_before_open?: boolean;
    is_outside_service_hours?: boolean;
    holiday_name: string | null;
    service_start_time?: string;
    service_end_time?: string;
    service_hours_label?: string;
    reason: string | null;
    message: string;
    today_date: string;
    today_label: string;
    next_working_day: string;
    next_working_day_label: string;
    reopen_date?: string;
    reopen_label?: string;
};

export type HolidayItem = {
    id: number;
    holiday_date: string;
    date_label: string;
    is_weekend: boolean;
    name: string;
    is_national: boolean;
    description: string | null;
};

export type QueueTodayEventItem = {
    id: number;
    event_code: string;
    title: string;
    start_time: string;
    end_time: string | null;
    location: string;
};

export type QueueDailySummary = {
    total_today: number;
    completed_today: number;
    avg_service_minutes: number | null;
};

export type QueueStatusPayload = {
    serving_pst: QueueServingPstItem[];
    waiting_pst: QueueWaitingPstItem[];
    total_waiting_pst: number;
    serving_kantor: QueueServingKantorItem[];
    total_waiting_kantor: number;
    summary?: QueueDailySummary;
    today_events?: QueueTodayEventItem[];
    duty_roster?: PublicDutyRoster;
    office_status?: OfficeStatus;
    server_time: string;
};
