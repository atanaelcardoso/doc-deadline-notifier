CREATE TABLE IF NOT EXISTS documents (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    document_type VARCHAR(100) NOT NULL,
    recipient_name VARCHAR(255),
    telegram_chat_id VARCHAR(100),
    due_date DATE,
    status VARCHAR(30) DEFAULT 'PENDING',
    extracted_data JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
