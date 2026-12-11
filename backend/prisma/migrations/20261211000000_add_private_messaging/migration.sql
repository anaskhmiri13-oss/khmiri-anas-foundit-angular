-- FoundIt AI — Private messaging tables (conversations and messages)

BEGIN;

CREATE TABLE conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_report_id UUID NOT NULL,
    owner_id UUID NOT NULL,
    interested_user_id UUID NOT NULL,
    last_message_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT conversations_distinct_participants_ck
        CHECK (owner_id <> interested_user_id),
    CONSTRAINT conversations_report_interested_user_uk
        UNIQUE (item_report_id, interested_user_id),
    CONSTRAINT conversations_item_report_fk
        FOREIGN KEY (item_report_id) REFERENCES item_reports(id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT conversations_owner_fk
        FOREIGN KEY (owner_id) REFERENCES users(id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT conversations_interested_user_fk
        FOREIGN KEY (interested_user_id) REFERENCES users(id)
        ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL,
    sender_id UUID NOT NULL,
    content TEXT NOT NULL,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT messages_content_nonempty_ck
        CHECK (length(btrim(content)) > 0),
    CONSTRAINT messages_conversation_fk
        FOREIGN KEY (conversation_id) REFERENCES conversations(id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT messages_sender_fk
        FOREIGN KEY (sender_id) REFERENCES users(id)
        ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE INDEX conversations_owner_updated_idx
    ON conversations (owner_id, updated_at DESC);

CREATE INDEX conversations_interested_updated_idx
    ON conversations (interested_user_id, updated_at DESC);

CREATE INDEX messages_conversation_created_idx
    ON messages (conversation_id, created_at ASC);

CREATE INDEX messages_sender_created_idx
    ON messages (sender_id, created_at DESC);

CREATE TRIGGER conversations_set_updated_at
    BEFORE UPDATE ON conversations
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMENT ON TABLE conversations IS
    'Conversations privées entre le propriétaire d''une annonce et un utilisateur intéressé (unicité par annonce et utilisateur intéressé).';
COMMENT ON TABLE messages IS
    'Messages échangés dans une conversation privée avec horodatage de lecture.';

COMMIT;
