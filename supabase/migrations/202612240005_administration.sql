-- Phase 4B.3 Migration 05: Administration — Files, Documents, Letters, Finance, Inventory (10 tables)
-- Tables: files, documents, letter_categories, letter_sequences, letters, letter_approvals,
--         budgets, financial_transactions, inventory_items, inventory_loans

CREATE TABLE public.files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket text NOT NULL,
  storage_path text NOT NULL,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0),
  uploaded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (bucket, storage_path)
);

-- Complete deferred FKs to public.files
ALTER TABLE public.event_documentation
  ADD CONSTRAINT fk_event_documentation_file FOREIGN KEY (file_id) REFERENCES public.files(id) ON DELETE SET NULL;

ALTER TABLE public.task_submissions
  ADD CONSTRAINT fk_task_submissions_file FOREIGN KEY (file_id) REFERENCES public.files(id) ON DELETE SET NULL;

CREATE TABLE public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id uuid NOT NULL REFERENCES public.organization_periods(id) ON DELETE RESTRICT,
  title text NOT NULL,
  category text NOT NULL,
  description text NOT NULL DEFAULT '',
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  division_id uuid REFERENCES public.divisions(id) ON DELETE RESTRICT,
  visibility text NOT NULL DEFAULT 'members' CHECK (visibility IN ('public', 'members', 'division', 'restricted')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'archived')),
  file_id uuid NOT NULL REFERENCES public.files(id) ON DELETE RESTRICT,
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_documents_period_cat_status ON public.documents(period_id, category, status);

CREATE TRIGGER trg_documents_updated_at
  BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.letter_categories (
  code text PRIMARY KEY,
  numeric_code text NOT NULL UNIQUE,
  name text NOT NULL
);

CREATE TABLE public.letter_sequences (
  year integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  category_code text NOT NULL REFERENCES public.letter_categories(code) ON DELETE RESTRICT,
  last_number integer NOT NULL DEFAULT 0 CHECK (last_number >= 0),
  PRIMARY KEY (year, category_code)
);

CREATE TABLE public.letters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id uuid NOT NULL REFERENCES public.organization_periods(id) ON DELETE RESTRICT,
  direction text NOT NULL DEFAULT 'outgoing' CHECK (direction IN ('outgoing', 'incoming')),
  category_code text NOT NULL REFERENCES public.letter_categories(code) ON DELETE RESTRICT,
  subject text NOT NULL,
  recipient text NOT NULL,
  sender text NOT NULL,
  body text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'pending_approval', 'approved', 'rejected', 'issued', 'archived', 'void')
  ),
  signature_status text NOT NULL DEFAULT 'unsigned' CHECK (signature_status IN ('unsigned', 'pending', 'signed')),
  issued_number text UNIQUE,
  issued_year integer,
  sequence_no integer,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (issued_year, category_code, sequence_no)
);

CREATE TRIGGER trg_letters_updated_at
  BEFORE UPDATE ON public.letters
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.letter_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  letter_id uuid NOT NULL REFERENCES public.letters(id) ON DELETE CASCADE,
  approver_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  decision text NOT NULL CHECK (decision IN ('approved', 'rejected')),
  note text,
  decided_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_letter_approvals_letter ON public.letter_approvals(letter_id);

CREATE TABLE public.budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id uuid NOT NULL REFERENCES public.organization_periods(id) ON DELETE RESTRICT,
  division_id uuid REFERENCES public.divisions(id) ON DELETE RESTRICT,
  name text NOT NULL,
  allocated_amount numeric(14,2) NOT NULL CHECK (allocated_amount >= 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_budgets_updated_at
  BEFORE UPDATE ON public.budgets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.financial_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id uuid NOT NULL REFERENCES public.organization_periods(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('income', 'expense')),
  category text NOT NULL,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  transaction_date date NOT NULL,
  description text NOT NULL,
  division_id uuid REFERENCES public.divisions(id) ON DELETE RESTRICT,
  budget_id uuid REFERENCES public.budgets(id) ON DELETE RESTRICT,
  receipt_file_id uuid REFERENCES public.files(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  recorded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  approved_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reverses_transaction_id uuid REFERENCES public.financial_transactions(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (reverses_transaction_id IS DISTINCT FROM id)
);

CREATE UNIQUE INDEX uq_financial_transactions_single_reversal
  ON public.financial_transactions (reverses_transaction_id)
  WHERE reverses_transaction_id IS NOT NULL AND status <> 'rejected';

CREATE INDEX idx_financial_transactions_period_status_date
  ON public.financial_transactions(period_id, status, transaction_date);

CREATE OR REPLACE FUNCTION public.prevent_approved_tx_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF OLD.status = 'approved' THEN
    RAISE EXCEPTION 'Approved financial transactions are immutable; create a reversing entry instead.';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_approved_tx_mutation() FROM PUBLIC;

CREATE TRIGGER trg_financial_transactions_immutable
  BEFORE UPDATE OR DELETE ON public.financial_transactions
  FOR EACH ROW EXECUTE FUNCTION public.prevent_approved_tx_mutation();

CREATE TRIGGER trg_financial_transactions_updated_at
  BEFORE UPDATE ON public.financial_transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.inventory_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  category text NOT NULL,
  quantity_total integer NOT NULL CHECK (quantity_total >= 0),
  quantity_available integer NOT NULL CHECK (quantity_available >= 0 AND quantity_available <= quantity_total),
  condition text NOT NULL DEFAULT 'available' CHECK (
    condition IN ('available', 'borrowed', 'damaged', 'under_maintenance')
  ),
  location text NOT NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_inventory_items_updated_at
  BEFORE UPDATE ON public.inventory_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.inventory_loans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.inventory_items(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity > 0),
  borrower_member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
  purpose text NOT NULL,
  borrowed_at timestamptz NOT NULL DEFAULT now(),
  due_at timestamptz NOT NULL,
  returned_at timestamptz,
  status text NOT NULL DEFAULT 'borrowed' CHECK (status IN ('borrowed', 'returned')),
  condition_on_return text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_inventory_loans_item_status ON public.inventory_loans(item_id, status);
