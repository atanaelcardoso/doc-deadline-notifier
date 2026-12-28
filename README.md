<p align="center">
    <img src="assets/image.png" alt="Controle de Documentos Notificando: gestão de prazos com alertas no Telegram" width="100%">
  </a>
</p>

<p align="center">
  <img alt="React + TanStack Query" src="https://
img.shields.io/badge/React%20%2B%20TanStack%20Query-20232A?style=for-the-badge&logo=react&logoColor=61DAFB">
  <img alt="Node.js + Express" src="https://
img.shields.io/badge/Node.js%20%2B%20Express-339933?style=for-the-badge&logo=nodedotjs&logoColor=white">
  <img alt="PostgreSQL" src="https://
img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white">
  <img alt="Docker + LocalStack" src="https://
img.shields.io/badge/Docker%20%2B%20LocalStack-2496ED?style=for-the-badge&logo=docker&logoColor=white">
  <img alt="Telegram Bot" src="https://
img.shields.io/badge/Telegram%20Bot-26A5E4?style=for-the-badge&logo=telegram&logoColor=white">
</p>

**Controle de Documentos Notificando (`doc-deadline-notifier`)**: aplicação full-stack para cadastro de documentos e disparo automático de lembretes de vencimento no Telegram. Interface construída com **TanStack Query** para cache reativo e mutações otimistas, conectada a uma API Node.js e rotinas agendadas.

🌐 **Acesse em produção:** [doc-deadline-frontend.onrender.com](https://doc-deadline-frontend.onrender.com/)

---

## O que tem dentro

- **Painel de Documentos**: listagem e cadastro com sincronização em tempo real e gerenciamento de cache via **TanStack Query**.
- **Alertas Inteligentes**: verificação diária automática às **08:00** (horário de Fortaleza) para documentos que vencem entre hoje e os próximos **3 dias**.
- **Documentos Isentos**: holerites, cartões de ponto e relatórios fiscais são armazenados sem prazo e não geram notificações.
- **Disparo Sob Demanda**: botão na interface e rota dedicada para forçar a checagem de prazos manualmente.
- **Arquitetura Híbrida**: roda localmente com Docker Compose + LocalStack (AWS Lambda e EventBridge) ou em nuvem via Render e Supabase.

---

## Executar localmente

Requer **Docker** e **Docker Compose** instalados.

```sh
git clone https://github.com/atanaelcardoso/doc-deadline-notifier && cd doc-deadline-notifier
cp .env.example .env
# Preencha POSTGRES_PASSWORD e TELEGRAM_BOT_TOKEN no arquivo .env
docker compose up --build
```

Após subir os containers:
- **Frontend**: `http://localhost:5173`
- **Backend**: `http://127.0.0.1:3001`
- **PostgreSQL**: `127.0.0.1:5433` (inicializado via `sql/init.sql`)
- **LocalStack**: `http://localhost:4566` (implanta a função Lambda e a regra do EventBridge)

> O servidor não envia mensagens ao iniciar; utilize o botão manual na tela ou invoque a Lambda pelo terminal.

---

## Comandos úteis

### Invocar a Lambda manualmente no LocalStack

```sh
docker compose exec localstack awslocal lambda invoke \
  --function-name deadline-check \
  --payload '{}' /tmp/deadline-result.json

docker compose exec localstack cat /tmp/deadline-result.json
```

### Aplicar migração de prazos opcionais (bancos existentes)

```sh
docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "\(POSTGRES_USER" -d "\)POSTGRES_DB"' < sql/002_optional_alert_fields.sql
```

### Encerrar ambiente

```sh
docker compose down      # preserva os dados no volume postgres_data
docker compose down -v   # remove containers e apaga o banco local
```
