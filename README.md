# doc-deadline-notifier

## Executar com Docker Compose

1. Se ainda não existir, crie `.env` copiando `.env.example`. Se já existir,
   mantenha suas chaves e acrescente as variáveis `POSTGRES_*` do exemplo.
2. Defina `POSTGRES_PASSWORD` e `GEMINI_API_KEY` no `.env`. Configure
   `TELEGRAM_BOT_TOKEN` para habilitar os alertas.
3. Na raiz do projeto, execute:

   ```sh
   docker compose up --build
   ```

Abra <http://localhost:5173>. A API também fica disponível em
<http://localhost:3001>. O PostgreSQL é inicializado com `sql/init.sql` e
persiste os dados no volume `postgres_data`.

Para parar os serviços, execute `docker compose down`. Os dados do banco são
mantidos no volume; `docker compose down -v` também apaga esse volume.