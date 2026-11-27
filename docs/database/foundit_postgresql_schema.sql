-- FoundIt AI — PostgreSQL relational schema
-- Target: PostgreSQL 13+
-- This file describes the initial schema for a fresh database.
-- Apply it once as a migration. Prisma's schema mapping is provided separately.
-- Cross-table business rules are enforced by the Express service in transactions;
-- see docs/database/foundit_relational_model.md.

BEGIN;

-- 1. Enumerations
CREATE TYPE user_role AS ENUM ('MEMBER', 'ADMIN');
CREATE TYPE account_status AS ENUM ('ACTIVE', 'SUSPENDED');
CREATE TYPE item_type AS ENUM ('LOST', 'FOUND');
CREATE TYPE moderation_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE resolution_status AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED');
CREATE TYPE claim_type AS ENUM ('OWNER_CLAIM', 'FINDER_SIGNAL');
CREATE TYPE claim_status AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'COMPLETED');
CREATE TYPE flag_reason AS ENUM ('SPAM', 'INAPPROPRIATE', 'FRAUD', 'DUPLICATE', 'OTHER');
CREATE TYPE flag_status AS ENUM ('PENDING', 'UNDER_REVIEW', 'ACTION_TAKEN', 'DISMISSED');

-- 2. Users
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    phone VARCHAR(30),
    share_phone_after_acceptance BOOLEAN NOT NULL DEFAULT FALSE,
    role user_role NOT NULL DEFAULT 'MEMBER',
    account_status account_status NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT users_full_name_nonempty_ck
        CHECK (length(btrim(full_name)) > 0),
    CONSTRAINT users_email_normalized_ck
        CHECK (email = lower(btrim(email)) AND length(email) > 0),
    CONSTRAINT users_email_uk UNIQUE (email)
);

-- 3. Categories
CREATE TABLE categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(80) NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT categories_name_nonempty_ck
        CHECK (length(btrim(name)) > 0),
    CONSTRAINT categories_name_trimmed_ck
        CHECK (name = btrim(name)),
    CONSTRAINT categories_name_uk UNIQUE (name)
);

-- 4. Lost / found reports
CREATE TABLE item_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(160) NOT NULL,
    description TEXT NOT NULL,
    type item_type NOT NULL,
    country VARCHAR(100) NOT NULL,
    city VARCHAR(100) NOT NULL,
    location_details TEXT,
    item_date DATE NOT NULL,
    image_url TEXT,
    moderation_status moderation_status NOT NULL DEFAULT 'PENDING',
    resolution_status resolution_status NOT NULL DEFAULT 'OPEN',
    user_id UUID NOT NULL,
    category_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ,

    CONSTRAINT item_reports_title_nonempty_ck
        CHECK (length(btrim(title)) > 0),
    CONSTRAINT item_reports_description_nonempty_ck
        CHECK (length(btrim(description)) > 0),
    CONSTRAINT item_reports_country_nonempty_ck
        CHECK (length(btrim(country)) > 0),
    CONSTRAINT item_reports_city_nonempty_ck
        CHECK (length(btrim(city)) > 0),
    CONSTRAINT item_reports_user_fk
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT item_reports_category_fk
        FOREIGN KEY (category_id) REFERENCES categories(id)
        ON DELETE RESTRICT ON UPDATE RESTRICT
);

-- 5. Claims / contact requests
CREATE TABLE claims (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type claim_type NOT NULL,
    message TEXT NOT NULL,
    proof_details TEXT,
    status claim_status NOT NULL DEFAULT 'PENDING',
    item_report_id UUID NOT NULL,
    claimant_id UUID NOT NULL,
    owner_confirmed_at TIMESTAMPTZ,
    claimant_confirmed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT claims_message_nonempty_ck
        CHECK (length(btrim(message)) > 0),
    CONSTRAINT claims_completed_confirmations_ck
        CHECK (
            status <> 'COMPLETED'
            OR (owner_confirmed_at IS NOT NULL AND claimant_confirmed_at IS NOT NULL)
        ),
    CONSTRAINT claims_item_report_fk
        FOREIGN KEY (item_report_id) REFERENCES item_reports(id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT claims_claimant_fk
        FOREIGN KEY (claimant_id) REFERENCES users(id)
        ON DELETE RESTRICT ON UPDATE RESTRICT
);

-- At most one ACCEPTED (active) claim for a report at any moment.
-- This partial unique index enforces one active ACCEPTED claim per report.
-- It is also represented in the Prisma 7.4+ draft via the partialIndexes Preview feature.
CREATE UNIQUE INDEX claims_one_active_accepted_per_report_uk
    ON claims (item_report_id)
    WHERE status = 'ACCEPTED';

-- 6. Content reports / flags
CREATE TABLE content_flags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id UUID NOT NULL,
    item_report_id UUID NOT NULL,
    reason flag_reason NOT NULL,
    details TEXT,
    status flag_status NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT content_flags_reporter_fk
        FOREIGN KEY (reporter_id) REFERENCES users(id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT content_flags_item_report_fk
        FOREIGN KEY (item_report_id) REFERENCES item_reports(id)
        ON DELETE RESTRICT ON UPDATE RESTRICT
);

-- 7. Indexes for frequently used filters and member/admin screens
CREATE INDEX item_reports_candidate_search_idx
    ON item_reports (type, country, city, category_id, item_date DESC);

CREATE INDEX item_reports_public_status_idx
    ON item_reports (moderation_status, resolution_status, created_at DESC);

CREATE INDEX item_reports_author_created_idx
    ON item_reports (user_id, created_at DESC);

CREATE INDEX item_reports_category_idx
    ON item_reports (category_id);

CREATE INDEX claims_report_status_created_idx
    ON claims (item_report_id, status, created_at DESC);

CREATE INDEX claims_claimant_created_idx
    ON claims (claimant_id, created_at DESC);

CREATE INDEX content_flags_status_created_idx
    ON content_flags (status, created_at DESC);

CREATE INDEX content_flags_report_created_idx
    ON content_flags (item_report_id, created_at DESC);

-- 8. Keep updated_at correct even for SQL updates outside Prisma Client.
CREATE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

CREATE TRIGGER users_set_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER categories_set_updated_at
    BEFORE UPDATE ON categories
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER item_reports_set_updated_at
    BEFORE UPDATE ON item_reports
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER claims_set_updated_at
    BEFORE UPDATE ON claims
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER content_flags_set_updated_at
    BEFORE UPDATE ON content_flags
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMENT ON TABLE item_reports IS
    'Annonces LOST/FOUND ; deleted_at permet une suppression logique.';
COMMENT ON TABLE claims IS
    'Demandes de mise en relation ; une seule demande ACCEPTED active par annonce.';
COMMENT ON TABLE content_flags IS
    'Signalements soumis aux administrateurs ; un signalement ne masque pas automatiquement une annonce.';

COMMIT;
