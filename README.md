# leadorubSoftware
переписываю бэкенд и фронтенд старой (нерабочей) CRM


# instruction
чтобы задеплоить это приложение нужно сделать сначала:
1) npm run build (сбилдить vite vue часть)  => client/dist  (UPD если изменения только на бэкенде то повтороно npm run build не нужно )
2) docker build -t <login/imageName> .
3) docker push <login/imageName>
4) на сервере спулить имадж docker pull
5) на сервере запустить контенйер docker run -d -p 3000:3000 (порт бэкенда фронт не нужон) --name <containerName> <imageName>

## Доступ к API переводов

Передайте серверу `SESSION_SECRET` для подписи cookies и отдельный
`LEADS_BOT_API_KEY` для бота. Для каждого значения сгенерируйте отдельный секрет
через `openssl rand -hex 32`. При HTTPS задайте `SESSION_COOKIE_SECURE=true`.
За Nginx для HTTPS передавайте `X-Forwarded-Proto` и настройте приложение за
одним доверенным прокси. Передавайте секреты через окружение при запуске контейнера.

После обновления CRM сотрудникам нужно войти заново. Бот отправляет свой ключ
в HTTP-заголовке `X-API-Key`. Ключ открывает следующие маршруты.

- `GET /api/transfers/leads`
- `GET /api/transfers/okk-leads`
- `PUT /api/transfers/okk-leads/:id`
- `GET /api/leads/get` для старого списка лидов

При отсутствии `LEADS_BOT_API_KEY` вход бота отключён.
