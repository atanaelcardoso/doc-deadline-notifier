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

Abra <http://localhost:5173>. O backend usa a rede host do Linux para acessar a
API do Telegram e fica limitado a `127.0.0.1:3001`; o PostgreSQL também fica
acessível apenas localmente em `127.0.0.1:5433`. O banco é inicializado com
`sql/init.sql` e persiste os dados no volume `postgres_data`. O backend não
envia alertas ao iniciar; use o botão manual ou o agendamento diário das 8h.

Para parar os serviços, execute `docker compose down`. Os dados do banco são
mantidos no volume; `docker compose down -v` também apaga esse volume.