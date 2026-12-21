-- Baseline of the schema Hibernate generated before migrations were introduced.
-- Existing databases are baselined at version 1 (this script is skipped there);
-- new databases run it to create the schema from scratch.

CREATE TABLE users (
    user_id uuid NOT NULL,
    email character varying(255) NOT NULL,
    name character varying(255),
    password character varying(255),
    profile_pic character varying(255),
    provider character varying(255) NOT NULL,
    CONSTRAINT users_pkey PRIMARY KEY (user_id),
    CONSTRAINT users_email_key UNIQUE (email),
    CONSTRAINT users_provider_check CHECK (provider IN ('LOCAL', 'GOOGLE'))
);

CREATE TABLE category (
    id uuid NOT NULL,
    name character varying(255),
    user_id uuid,
    CONSTRAINT category_pkey PRIMARY KEY (id),
    CONSTRAINT category_user_fk FOREIGN KEY (user_id) REFERENCES users (user_id)
);

CREATE TABLE expenses (
    id uuid NOT NULL,
    amount double precision,
    is_recurring boolean,
    next_execution_date date,
    recurrence character varying(255),
    title character varying(255),
    transaction_date date,
    type character varying(255),
    category_id uuid,
    user_id uuid,
    CONSTRAINT expenses_pkey PRIMARY KEY (id),
    CONSTRAINT expenses_category_fk FOREIGN KEY (category_id) REFERENCES category (id),
    CONSTRAINT expenses_user_fk FOREIGN KEY (user_id) REFERENCES users (user_id),
    CONSTRAINT expenses_recurrence_check CHECK (recurrence IN ('NONE', 'DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY')),
    CONSTRAINT expenses_type_check CHECK (type IN ('EXPENSE', 'CREDIT'))
);

CREATE TABLE budgets (
    id uuid NOT NULL,
    amount_limit double precision NOT NULL,
    budget_month character varying(255) NOT NULL,
    category_id uuid,
    user_id uuid NOT NULL,
    CONSTRAINT budgets_pkey PRIMARY KEY (id),
    CONSTRAINT budgets_category_fk FOREIGN KEY (category_id) REFERENCES category (id),
    CONSTRAINT budgets_user_fk FOREIGN KEY (user_id) REFERENCES users (user_id)
);

CREATE TABLE ai_summaries (
    id uuid NOT NULL,
    generated_at timestamp(6) NOT NULL,
    summary_text character varying(1000) NOT NULL,
    top_category character varying(255),
    total_spent double precision NOT NULL,
    year_month character varying(255) NOT NULL,
    user_id uuid NOT NULL,
    CONSTRAINT ai_summaries_pkey PRIMARY KEY (id),
    CONSTRAINT ai_summaries_user_fk FOREIGN KEY (user_id) REFERENCES users (user_id)
);
