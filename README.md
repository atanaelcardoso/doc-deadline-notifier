<p align="center">
    <img src="assets/image.png" alt="Controle de Documentos Notificando: gestão de prazos com alertas no Telegram" width="100%">
  </a>
</p>

<div align="center">

![React + TanStack Query](https://img.shields.io/badge/React-TanStackQuery-3776AB?logo=React&logoColor=white)
![Node.js + Express](https://img.shields.io/badge/Node.js-Express-3776AB?logo=Node.js&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-3776AB?logo=PostgreSQL&logoColor=white)
![Docker + LocalStack](https://img.shields.io/badge/Docker-LocalStack-3776AB?logo=Docker&logoColor=white)
![Telegram Bot](https://img.shields.io/badge/Telegram-Bot-3776AB?logo=Telegram&logoColor=white)

</div>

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
