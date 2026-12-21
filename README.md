# doc-deadline-notifier

## Executar com Docker Compose

1. Se ainda não existir, crie `.env` copiando `.env.example`. Se já existir,
   mantenha suas chaves e acrescente as variáveis `POSTGRES_*` do exemplo.
2. Defina `POSTGRES_PASSWORD` no `.env`. Configure `TELEGRAM_BOT_TOKEN` para
   habilitar o envio de alertas.
3. Na raiz do projeto, execute:

   ```sh
   docker compose up --build
   ```

Abra <http://localhost:5173>. O backend usa a rede host do Linux para acessar a
API do Telegram e fica limitado a `127.0.0.1:3001`; o PostgreSQL também fica
acessível apenas localmente em `127.0.0.1:5433`. O banco é inicializado com
`sql/init.sql` e persiste os dados no volume `postgres_data`. O backend não
envia alertas ao iniciar; use o botão manual ou o agendamento diário das 8h.
O LocalStack disponibiliza a API local da AWS em <http://localhost:4566> para
executar a Lambda; o serviço usa o Docker socket para criar os containers de
execução da função. O Compose empacota e implanta `deadline-check`
automaticamente e cria a regra EventBridge diária às 08:00 (horário de
Fortaleza). A função conecta ao PostgreSQL pelo serviço `db`.

Para verificar a implantação e executar manualmente:

```sh
docker compose exec localstack awslocal lambda list-functions \
  --query 'Functions[].{Name:FunctionName,Runtime:Runtime,Handler:Handler}' \
  --output table
docker compose exec localstack awslocal events list-rules
docker compose exec localstack awslocal lambda invoke \
  --function-name deadline-check \
  --payload '{}' /tmp/deadline-result.json
docker compose exec localstack cat /tmp/deadline-result.json
```

Uma resposta com `statusCode: 200` e `failed: 0` indica execução sem falhas.
A função usa os mesmos documentos e credenciais do Telegram do Compose;
invocá-la manualmente pode enviar mensagens reais se houver vencimentos
elegíveis.

Para bancos existentes, aplique uma vez a migração de prazos opcionais com o
serviço `db` ligado:

```sh
docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < sql/002_optional_alert_fields.sql
```

Holerites, cartões de ponto e relatórios fiscais são salvos sem vencimento e
nunca geram alertas. Os demais tipos só notificam quando há uma data entre
hoje e os próximos três dias.

Para parar os serviços, execute `docker compose down`. Os dados do banco são
mantidos no volume; `docker compose down -v` também apaga esse volume.