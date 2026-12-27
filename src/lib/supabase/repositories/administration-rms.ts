import "server-only";

import {
  isPreviewReadOnlyEnvironment,
  PREVIEW_READ_ONLY_ERROR_MESSAGE,
} from "@/lib/security/preview-guard";
import { checkServerPermission, getVerifiedServerSession } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { RepoResult } from "./core-rms";
import type { PagedResult } from "./operational-rms";
import { UUID_REGEX, unwrapOne } from "./helpers";

// ============================================================================
// 1. DOCUMENTS
// ============================================================================

export interface DocumentDirectoryItem {
  id: string;
  title: string;
  category: string;
  description: string;
  visibility: "public" | "members" | "division" | "restricted";
  status: "draft" | "active" | "archived";
  version: number;
  created_at: string;
  updated_at: string;
  division_name: string | null;
  period_name: string | null;
  file_name: string | null;
  mime_type: string | null;
  size_bytes: number | null;
}

export async function fetchDocumentsDirectory(params: {
  q?: string;
  category?: string;
  status?: string;
  visibility?: string;
  page?: number;
  pageSize?: number;
}): Promise<RepoResult<PagedResult<DocumentDirectoryItem>>> {
  const allowed = await checkServerPermission("documents.read");
  if (!allowed) return { status: "forbidden" };

  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Math.floor(params.pageSize ?? 20)));
  const q = params.q?.trim().toLowerCase() ?? "";

  try {
    const supabase = await createSupabaseServerClient();
    // Strictly fail-closed via scoped DB helper auth_can_read_restricted_documents()
    // (no global super_admin bypass, no fallback to checkServerPermission).
    const restrictedRpc = await supabase.rpc("auth_can_read_restricted_documents");
    const canReadRestricted =
      !restrictedRpc?.error && typeof restrictedRpc?.data === "boolean"
        ? restrictedRpc.data
        : false;
    // Explicitly select only non-sensitive file metadata (no bucket or storage object path).
    let query = supabase
      .from("documents")
      .select(
        "id, title, category, description, visibility, status, version, created_at, updated_at, divisions(name), organization_periods(name), files(file_name, mime_type, size_bytes)"
      )
      .order("updated_at", { ascending: false });

    if (params.status && ["draft", "active", "archived"].includes(params.status)) {
      query = query.eq("status", params.status);
    }
    if (params.visibility && ["public", "members", "division", "restricted"].includes(params.visibility)) {
      if (params.visibility === "restricted" && !canReadRestricted) {
        return { status: "ok", data: { items: [], total: 0, page, pageSize } };
      }
      query = query.eq("visibility", params.visibility);
    }

    const { data, error } = await query;
    if (error) {
      return { status: "error", message: "Unable to load documents." };
    }

    type RawDoc = {
      id: string;
      title: string;
      category: string;
      description: string | null;
      visibility: DocumentDirectoryItem["visibility"];
      status: DocumentDirectoryItem["status"];
      version: number;
      created_at: string;
      updated_at: string;
      divisions: { name: string } | { name: string }[] | null;
      organization_periods: { name: string } | { name: string }[] | null;
      files:
        | { file_name: string; mime_type: string; size_bytes: number }
        | { file_name: string; mime_type: string; size_bytes: number }[]
        | null;
    };

    const mapped: DocumentDirectoryItem[] = ((data ?? []) as unknown as RawDoc[])
      // Defense-in-depth fail-closed guard for restricted visibility alongside PostgreSQL RLS.
      .filter((d) => d.visibility !== "restricted" || canReadRestricted)
      .map((d) => {
        const file = unwrapOne(d.files);
        return {
          id: d.id,
          title: d.title,
          category: d.category,
          description: d.description ?? "",
          visibility: d.visibility,
          status: d.status,
          version: d.version,
          created_at: d.created_at,
          updated_at: d.updated_at,
          division_name: unwrapOne(d.divisions)?.name ?? null,
          period_name: unwrapOne(d.organization_periods)?.name ?? null,
          file_name: file?.file_name ?? null,
          mime_type: file?.mime_type ?? null,
          size_bytes: file?.size_bytes ?? null,
        };
      });

    const catFilter = params.category?.trim().toLowerCase() ?? "";
    const filtered = mapped.filter((d) => {
      if (catFilter && !d.category.toLowerCase().includes(catFilter)) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q)
      );
    });

    const total = filtered.length;
    const start = (page - 1) * pageSize;
    return {
      status: "ok",
      data: { items: filtered.slice(start, start + pageSize), total, page, pageSize },
    };
  } catch {
    return { status: "error", message: "Unable to load documents." };
  }
}

// ============================================================================
// 2. LETTERS
// ============================================================================

export interface LetterApprovalRecord {
  id: string;
  approver_id: string;
  decision: "approved" | "rejected";
  note: string | null;
  decided_at: string;
}

export interface LetterDirectoryItem {
  id: string;
  direction: "outgoing" | "incoming";
  category_code: string;
  category_name: string;
  subject: string;
  recipient: string;
  sender: string;
  status: "draft" | "pending_approval" | "approved" | "rejected" | "issued" | "archived" | "void";
  signature_status: "unsigned" | "pending" | "signed";
  issued_number: string | null;
  issued_year: number | null;
  sequence_no: number | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  period_name: string | null;
  approvals: LetterApprovalRecord[];
}

export interface LettersDirectoryResult extends PagedResult<LetterDirectoryItem> {
  permissions: {
    canCreate: boolean;
    canUpdate: boolean;
    canApprove: boolean;
    canIssue: boolean;
  };
}

export async function fetchLettersDirectory(params: {
  q?: string;
  status?: string;
  category?: string;
  page?: number;
  pageSize?: number;
}): Promise<RepoResult<LettersDirectoryResult>> {
  const allowed = await checkServerPermission("letters.read");
  if (!allowed) return { status: "forbidden" };

  const [canCreate, canUpdate, canApprove, canIssue] = await Promise.all([
    checkServerPermission("letters.create"),
    checkServerPermission("letters.update"),
    checkServerPermission("letters.approve"),
    checkServerPermission("letters.issue"),
  ]);

  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Math.floor(params.pageSize ?? 20)));
  const q = params.q?.trim().toLowerCase() ?? "";

  try {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("letters")
      .select(
        "id, direction, category_code, subject, recipient, sender, status, signature_status, issued_number, issued_year, sequence_no, created_by, created_at, updated_at, letter_categories(name), organization_periods(name), letter_approvals(id, approver_id, decision, note, decided_at)"
      )
      .order("created_at", { ascending: false });

    const validStatuses = ["draft", "pending_approval", "approved", "rejected", "issued", "archived", "void"];
    if (params.status && validStatuses.includes(params.status)) {
      query = query.eq("status", params.status);
    }
    if (params.category?.trim()) {
      query = query.eq("category_code", params.category.trim());
    }

    const { data, error } = await query;
    if (error) {
      return { status: "error", message: "Unable to load letters." };
    }

    type RawLetter = {
      id: string;
      direction: "outgoing" | "incoming";
      category_code: string;
      subject: string;
      recipient: string;
      sender: string;
      status: LetterDirectoryItem["status"];
      signature_status: LetterDirectoryItem["signature_status"];
      issued_number: string | null;
      issued_year: number | null;
      sequence_no: number | null;
      created_by: string;
      created_at: string;
      updated_at: string;
      letter_categories: { name: string } | { name: string }[] | null;
      organization_periods: { name: string } | { name: string }[] | null;
      letter_approvals: LetterApprovalRecord[] | null;
    };

    const mapped: LetterDirectoryItem[] = ((data ?? []) as unknown as RawLetter[]).map((l) => ({
      id: l.id,
      direction: l.direction,
      category_code: l.category_code,
      category_name: unwrapOne(l.letter_categories)?.name ?? l.category_code,
      subject: l.subject,
      recipient: l.recipient,
      sender: l.sender,
      status: l.status,
      signature_status: l.signature_status,
      issued_number: l.issued_number,
      issued_year: l.issued_year,
      sequence_no: l.sequence_no,
      created_by: l.created_by,
      created_at: l.created_at,
      updated_at: l.updated_at,
      period_name: unwrapOne(l.organization_periods)?.name ?? null,
      approvals: Array.isArray(l.letter_approvals) ? l.letter_approvals : [],
    }));

    const filtered = q
      ? mapped.filter(
          (l) =>
            l.subject.toLowerCase().includes(q) ||
            (l.issued_number ?? "").toLowerCase().includes(q) ||
            l.recipient.toLowerCase().includes(q) ||
            l.sender.toLowerCase().includes(q)
        )
      : mapped;

    const total = filtered.length;
    const start = (page - 1) * pageSize;
    return {
      status: "ok",
      data: {
        items: filtered.slice(start, start + pageSize),
        total,
        page,
        pageSize,
        permissions: { canCreate, canUpdate, canApprove, canIssue },
      },
    };
  } catch {
    return { status: "error", message: "Unable to load letters." };
  }
}

export async function issueLetterViaRpc(
  letterId: string
): Promise<RepoResult<{ id: string; issued_number: string | null; status: string }>> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const allowed = await checkServerPermission("letters.issue");
  if (!allowed) return { status: "forbidden" };

  if (!UUID_REGEX.test(letterId)) {
    return { status: "error", message: "Invalid letter identifier." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("rpc_issue_letter", { p_letter_id: letterId });
    if (error) {
      if (error.message?.includes("letter_number_format")) {
        return {
          status: "error",
          message: "Official letter number format is not configured yet. Contact an administrator.",
        };
      }
      return { status: "error", message: "Unable to issue letter. Ensure it is approved and outgoing." };
    }
    const row = Array.isArray(data) ? data[0] : data;
    return {
      status: "ok",
      data: {
        id: row?.id ?? letterId,
        issued_number: row?.issued_number ?? null,
        status: row?.status ?? "issued",
      },
    };
  } catch {
    return { status: "error", message: "Unable to issue letter." };
  }
}

export async function submitLetterApproval(params: {
  letterId: string;
  decision: "approved" | "rejected";
  note?: string;
}): Promise<RepoResult<{ letterId: string; decision: "approved" | "rejected" }>> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const allowed = await checkServerPermission("letters.approve");
  if (!allowed) return { status: "forbidden" };

  const session = await getVerifiedServerSession();
  if (!session) return { status: "forbidden" };

  if (!UUID_REGEX.test(params.letterId)) {
    return { status: "error", message: "Invalid letter identifier." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    // Database trigger enforce_letter_approval_authority() enforces active Chairperson/Vice Chairperson
    // position code, blocks self-approval, and atomically syncs letters.status.
    const { error } = await supabase.from("letter_approvals").insert({
      letter_id: params.letterId,
      approver_id: session.userId,
      decision: params.decision,
      note: params.note?.trim() || null,
    });

    if (error) {
      return {
        status: "error",
        message: "Approval rejected by database policy (requires active Chairperson/Vice Chairperson and no self-approval).",
      };
    }

    return { status: "ok", data: { letterId: params.letterId, decision: params.decision } };
  } catch {
    return { status: "error", message: "Unable to record letter approval." };
  }
}

// ============================================================================
// 3. FINANCE
// ============================================================================

export interface FinanceTransactionItem {
  id: string;
  kind: "income" | "expense";
  category: string;
  amount: number;
  transaction_date: string;
  description: string;
  status: "pending" | "approved" | "rejected";
  division_name: string | null;
  period_name: string | null;
  budget_name: string | null;
}

export interface FinanceDirectoryResult extends PagedResult<FinanceTransactionItem> {
  summary: {
    approvedIncome: number;
    approvedExpense: number;
    approvedNet: number;
    pendingCount: number;
  };
  permissions: {
    canCreate: boolean;
    canUpdate: boolean;
    canApprove: boolean;
  };
}

export async function fetchFinanceDirectory(params: {
  q?: string;
  kind?: string;
  status?: string;
  category?: string;
  page?: number;
  pageSize?: number;
}): Promise<RepoResult<FinanceDirectoryResult>> {
  const allowed = await checkServerPermission("finance.read");
  if (!allowed) return { status: "forbidden" };

  const [canCreate, canUpdate, canApprove] = await Promise.all([
    checkServerPermission("finance.create"),
    checkServerPermission("finance.update"),
    checkServerPermission("finance.approve"),
  ]);

  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Math.floor(params.pageSize ?? 20)));
  const q = params.q?.trim().toLowerCase() ?? "";

  try {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("financial_transactions")
      .select(
        "id, kind, category, amount, transaction_date, description, status, divisions(name), organization_periods(name), budgets(name)"
      )
      .order("transaction_date", { ascending: false });

    if (params.kind && ["income", "expense"].includes(params.kind)) {
      query = query.eq("kind", params.kind);
    }
    if (params.status && ["pending", "approved", "rejected"].includes(params.status)) {
      query = query.eq("status", params.status);
    }

    const { data, error } = await query;
    if (error) {
      return { status: "error", message: "Unable to load financial transactions." };
    }

    type RawTx = {
      id: string;
      kind: "income" | "expense";
      category: string;
      amount: number | string;
      transaction_date: string;
      description: string;
      status: "pending" | "approved" | "rejected";
      divisions: { name: string } | { name: string }[] | null;
      organization_periods: { name: string } | { name: string }[] | null;
      budgets: { name: string } | { name: string }[] | null;
    };

    const mapped: FinanceTransactionItem[] = ((data ?? []) as unknown as RawTx[]).map((tx) => ({
      id: tx.id,
      kind: tx.kind,
      category: tx.category,
      amount: Number(tx.amount) || 0,
      transaction_date: tx.transaction_date,
      description: tx.description,
      status: tx.status,
      division_name: unwrapOne(tx.divisions)?.name ?? null,
      period_name: unwrapOne(tx.organization_periods)?.name ?? null,
      budget_name: unwrapOne(tx.budgets)?.name ?? null,
    }));

    const catFilter = params.category?.trim().toLowerCase() ?? "";
    const filtered = mapped.filter((tx) => {
      if (catFilter && !tx.category.toLowerCase().includes(catFilter)) return false;
      if (!q) return true;
      return (
        tx.description.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        (tx.budget_name ?? "").toLowerCase().includes(q)
      );
    });

    // Summary computed strictly from RLS-accessible, filtered actual rows.
    let approvedIncome = 0;
    let approvedExpense = 0;
    let pendingCount = 0;
    for (const tx of filtered) {
      if (tx.status === "pending") pendingCount += 1;
      if (tx.status === "approved") {
        if (tx.kind === "income") approvedIncome += tx.amount;
        if (tx.kind === "expense") approvedExpense += tx.amount;
      }
    }

    const total = filtered.length;
    const start = (page - 1) * pageSize;
    return {
      status: "ok",
      data: {
        items: filtered.slice(start, start + pageSize),
        total,
        page,
        pageSize,
        summary: {
          approvedIncome,
          approvedExpense,
          approvedNet: approvedIncome - approvedExpense,
          pendingCount,
        },
        permissions: { canCreate, canUpdate, canApprove },
      },
    };
  } catch {
    return { status: "error", message: "Unable to load financial transactions." };
  }
}

// ============================================================================
// 4. INVENTORY
// ============================================================================

export interface InventoryItemRecord {
  id: string;
  code: string;
  name: string;
  category: string;
  quantity_total: number;
  quantity_available: number;
  condition: "available" | "borrowed" | "damaged" | "under_maintenance";
  location: string;
  notes: string | null;
}

export interface InventoryLoanRecord {
  id: string;
  item_id: string;
  item_code: string;
  item_name: string;
  quantity: number;
  borrower_name: string;
  purpose: string;
  borrowed_at: string;
  due_at: string;
  returned_at: string | null;
  status: "borrowed" | "returned";
  condition_on_return: string | null;
}

export interface InventoryDirectoryResult extends PagedResult<InventoryItemRecord> {
  loans: InventoryLoanRecord[];
  permissions: {
    canUpdate: boolean;
  };
}

export async function fetchInventoryDirectory(params: {
  q?: string;
  category?: string;
  condition?: string;
  page?: number;
  pageSize?: number;
}): Promise<RepoResult<InventoryDirectoryResult>> {
  const allowed = await checkServerPermission("inventory.read");
  if (!allowed) return { status: "forbidden" };

  const canUpdate = await checkServerPermission("inventory.update");
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Math.floor(params.pageSize ?? 20)));
  const q = params.q?.trim().toLowerCase() ?? "";

  try {
    const supabase = await createSupabaseServerClient();
    let itemQuery = supabase
      .from("inventory_items")
      .select("id, code, name, category, quantity_total, quantity_available, condition, location, notes")
      .order("code", { ascending: true });

    if (params.condition && ["available", "borrowed", "damaged", "under_maintenance"].includes(params.condition)) {
      itemQuery = itemQuery.eq("condition", params.condition);
    }

    const [itemsRes, loansRes] = await Promise.all([
      itemQuery,
      supabase
        .from("inventory_loans")
        .select(
          "id, item_id, quantity, purpose, borrowed_at, due_at, returned_at, status, condition_on_return, inventory_items(code, name), members(member_no, profiles(full_name))"
        )
        .order("borrowed_at", { ascending: false })
        .limit(25),
    ]);

    if (itemsRes.error) {
      return { status: "error", message: "Unable to load inventory items." };
    }

    const mappedItems = (itemsRes.data ?? []) as InventoryItemRecord[];
    const catFilter = params.category?.trim().toLowerCase() ?? "";
    const filtered = mappedItems.filter((item) => {
      if (catFilter && !item.category.toLowerCase().includes(catFilter)) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q)
      );
    });

    type RawLoan = {
      id: string;
      item_id: string;
      quantity: number;
      purpose: string;
      borrowed_at: string;
      due_at: string;
      returned_at: string | null;
      status: "borrowed" | "returned";
      condition_on_return: string | null;
      inventory_items: { code: string; name: string } | { code: string; name: string }[] | null;
      members:
        | { member_no: string; profiles: { full_name: string } | { full_name: string }[] | null }
        | { member_no: string; profiles: { full_name: string } | { full_name: string }[] | null }[]
        | null;
    };

    const loans: InventoryLoanRecord[] = loansRes.error
      ? []
      : ((loansRes.data ?? []) as unknown as RawLoan[]).map((loan) => {
          const item = unwrapOne(loan.inventory_items);
          const member = unwrapOne(loan.members);
          const profile = unwrapOne(member?.profiles);
          return {
            id: loan.id,
            item_id: loan.item_id,
            item_code: item?.code ?? "-",
            item_name: item?.name ?? "Item",
            quantity: loan.quantity,
            borrower_name: profile?.full_name ?? member?.member_no ?? "Member",
            purpose: loan.purpose,
            borrowed_at: loan.borrowed_at,
            due_at: loan.due_at,
            returned_at: loan.returned_at,
            status: loan.status,
            condition_on_return: loan.condition_on_return,
          };
        });

    const total = filtered.length;
    const start = (page - 1) * pageSize;
    return {
      status: "ok",
      data: {
        items: filtered.slice(start, start + pageSize),
        total,
        page,
        pageSize,
        loans,
        permissions: { canUpdate },
      },
    };
  } catch {
    return { status: "error", message: "Unable to load inventory." };
  }
}

export async function borrowInventoryItemViaRpc(params: {
  itemId: string;
  quantity: number;
  borrowerMemberId: string;
  purpose: string;
  dueAt: string;
}): Promise<RepoResult<{ loanId: string }>> {
  const allowed = await checkServerPermission("inventory.update");
  if (!allowed) return { status: "forbidden" };

  if (
    !UUID_REGEX.test(params.itemId) ||
    !UUID_REGEX.test(params.borrowerMemberId) ||
    !Number.isInteger(params.quantity) ||
    params.quantity <= 0 ||
    !params.purpose.trim() ||
    Number.isNaN(Date.parse(params.dueAt))
  ) {
    return { status: "error", message: "Invalid borrow request parameters." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("rpc_borrow_item", {
      p_item_id: params.itemId,
      p_quantity: params.quantity,
      p_borrower_member_id: params.borrowerMemberId,
      p_purpose: params.purpose.trim(),
      p_due_at: params.dueAt,
    });

    if (error) {
      return { status: "error", message: "Unable to borrow item. Check available stock and borrower status." };
    }
    const row = Array.isArray(data) ? data[0] : data;
    return { status: "ok", data: { loanId: row?.id ?? "" } };
  } catch {
    return { status: "error", message: "Unable to borrow item." };
  }
}

export async function returnInventoryItemViaRpc(params: {
  loanId: string;
  conditionOnReturn?: "available" | "damaged" | "under_maintenance";
}): Promise<RepoResult<{ loanId: string; status: string }>> {
  const allowed = await checkServerPermission("inventory.update");
  if (!allowed) return { status: "forbidden" };

  if (!UUID_REGEX.test(params.loanId)) {
    return { status: "error", message: "Invalid loan identifier." };
  }

  const condition = params.conditionOnReturn ?? "available";
  if (!["available", "damaged", "under_maintenance"].includes(condition)) {
    return { status: "error", message: "Invalid return condition." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("rpc_return_item", {
      p_loan_id: params.loanId,
      p_condition_on_return: condition,
    });

    if (error) {
      return { status: "error", message: "Unable to return inventory loan." };
    }
    const row = Array.isArray(data) ? data[0] : data;
    return { status: "ok", data: { loanId: row?.id ?? params.loanId, status: row?.status ?? "returned" } };
  } catch {
    return { status: "error", message: "Unable to return inventory loan." };
  }
}

// ============================================================================
// 5. RECRUITMENT
// ============================================================================

export interface RecruitmentBatchItem {
  id: string;
  name: string;
  status: "announced_not_open" | "open" | "closed";
  opens_at: string | null;
  closes_at: string | null;
  period_name: string | null;
  schedule_valid: boolean;
}

export interface RecruitmentApplicantItem {
  id: string;
  batch_id: string;
  full_name: string;
  nim: string;
  study_program: string;
  intake_year: number;
  stage: "registered" | "interview" | "trial" | "exam" | "decision" | "accepted" | "rejected" | "withdrawn";
  decision: "accepted" | "rejected" | null;
  decided_at: string | null;
  transferred_member_id: string | null;
  registered_at: string;
  preferred_division_name: string;
  second_choice_division_name: string | null;
}

export interface RecruitmentDirectoryResult extends PagedResult<RecruitmentApplicantItem> {
  batches: RecruitmentBatchItem[];
  permissions: {
    canDecide: boolean;
  };
}

export async function fetchRecruitmentDirectory(params: {
  q?: string;
  stage?: string;
  batchId?: string;
  page?: number;
  pageSize?: number;
}): Promise<RepoResult<RecruitmentDirectoryResult>> {
  const allowed = await checkServerPermission("recruitment.read");
  if (!allowed) return { status: "forbidden" };

  const canDecide = await checkServerPermission("recruitment.decide");
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Math.floor(params.pageSize ?? 20)));
  const q = params.q?.trim().toLowerCase() ?? "";

  try {
    const supabase = await createSupabaseServerClient();
    let appQuery = supabase
      .from("recruitment_applicants")
      .select(
        "id, batch_id, full_name, nim, study_program, intake_year, stage, decision, decided_at, transferred_member_id, registered_at, preferred_division:divisions!recruitment_applicants_preferred_division_id_fkey(name), second_choice_division:divisions!recruitment_applicants_second_choice_division_id_fkey(name)"
      )
      .order("registered_at", { ascending: false });

    const validStages = ["registered", "interview", "trial", "exam", "decision", "accepted", "rejected", "withdrawn"];
    if (params.stage && validStages.includes(params.stage)) {
      appQuery = appQuery.eq("stage", params.stage);
    }
    if (params.batchId && UUID_REGEX.test(params.batchId)) {
      appQuery = appQuery.eq("batch_id", params.batchId);
    }

    const [batchesRes, appsRes] = await Promise.all([
      supabase
        .from("recruitment_batches")
        .select("id, name, status, opens_at, closes_at, organization_periods(name)")
        .order("created_at", { ascending: false }),
      appQuery,
    ]);

    if (batchesRes.error || appsRes.error) {
      return { status: "error", message: "Unable to load recruitment data." };
    }

    type RawBatch = {
      id: string;
      name: string;
      status: RecruitmentBatchItem["status"];
      opens_at: string | null;
      closes_at: string | null;
      organization_periods: { name: string } | { name: string }[] | null;
    };

    const batches: RecruitmentBatchItem[] = ((batchesRes.data ?? []) as unknown as RawBatch[]).map((b) => ({
      id: b.id,
      name: b.name,
      status: b.status,
      opens_at: b.opens_at,
      closes_at: b.closes_at,
      period_name: unwrapOne(b.organization_periods)?.name ?? null,
      // Fail-closed: null opens_at or closes_at is never considered a valid open schedule.
      schedule_valid: Boolean(b.opens_at && b.closes_at && Date.parse(b.closes_at) > Date.parse(b.opens_at)),
    }));

    type RawApplicant = {
      id: string;
      batch_id: string;
      full_name: string;
      nim: string;
      study_program: string;
      intake_year: number;
      stage: RecruitmentApplicantItem["stage"];
      decision: "accepted" | "rejected" | null;
      decided_at: string | null;
      transferred_member_id: string | null;
      registered_at: string;
      preferred_division: { name: string } | { name: string }[] | null;
      second_choice_division: { name: string } | { name: string }[] | null;
    };

    const mappedApps: RecruitmentApplicantItem[] = ((appsRes.data ?? []) as unknown as RawApplicant[]).map((a) => ({
      id: a.id,
      batch_id: a.batch_id,
      full_name: a.full_name,
      nim: a.nim,
      study_program: a.study_program,
      intake_year: a.intake_year,
      stage: a.stage,
      decision: a.decision,
      decided_at: a.decided_at,
      transferred_member_id: a.transferred_member_id,
      registered_at: a.registered_at,
      preferred_division_name: unwrapOne(a.preferred_division)?.name ?? "-",
      second_choice_division_name: unwrapOne(a.second_choice_division)?.name ?? null,
    }));

    const filtered = q
      ? mappedApps.filter(
          (a) =>
            a.full_name.toLowerCase().includes(q) ||
            a.nim.toLowerCase().includes(q) ||
            a.study_program.toLowerCase().includes(q) ||
            a.preferred_division_name.toLowerCase().includes(q)
        )
      : mappedApps;

    const total = filtered.length;
    const start = (page - 1) * pageSize;
    return {
      status: "ok",
      data: {
        items: filtered.slice(start, start + pageSize),
        total,
        page,
        pageSize,
        batches,
        permissions: { canDecide },
      },
    };
  } catch {
    return { status: "error", message: "Unable to load recruitment data." };
  }
}

export async function transferApplicantViaRpc(params: {
  applicantId: string;
  memberNo: string;
  divisionId?: string | null;
}): Promise<RepoResult<{ memberId: string; memberNo: string }>> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const allowed = await checkServerPermission("recruitment.decide");
  if (!allowed) return { status: "forbidden" };

  if (!UUID_REGEX.test(params.applicantId) || !params.memberNo.trim()) {
    return { status: "error", message: "Valid applicant ID and member number are required." };
  }
  if (params.divisionId && !UUID_REGEX.test(params.divisionId)) {
    return { status: "error", message: "Invalid division identifier." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("rpc_transfer_applicant", {
      p_applicant_id: params.applicantId,
      p_member_no: params.memberNo.trim(),
      p_division_id: params.divisionId ?? null,
    });

    if (error) {
      return {
        status: "error",
        message: "Unable to transfer applicant. Ensure applicant is accepted and has an active linked account.",
      };
    }
    const row = Array.isArray(data) ? data[0] : data;
    return {
      status: "ok",
      data: { memberId: row?.id ?? "", memberNo: row?.member_no ?? params.memberNo.trim() },
    };
  } catch {
    return { status: "error", message: "Unable to transfer applicant." };
  }
}
