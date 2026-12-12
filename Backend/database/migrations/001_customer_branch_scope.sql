-- Run once against an existing Pharmacy Chain database as the schema owner.
-- Existing customer rows are retained with BRANCH_ID NULL because their original
-- branch cannot safely be inferred. Super Admin can review/assign them manually.
ALTER TABLE customers ADD (branch_id NUMBER);
ALTER TABLE customers ADD CONSTRAINT fk_customer_branch
  FOREIGN KEY (branch_id) REFERENCES branches(id);
