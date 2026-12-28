# leadorubSoftware
переписываю бэкенд и фронтенд старой (нерабочей) CRM


# instruction
чтобы задеплоить это приложение нужно сделать сначала:
1) npm run build (сбилдить vite vue часть)  => client/dist  (UPD если изменения только на бэкенде то повтороно npm run build не нужно )
2) docker build -t <login/imageName> .
3) docker push <login/imageName>
4) на сервере спулить имадж docker pull
5) на сервере запустить контенйер docker run -d -p 3000:3000 (порт бэкенда фронт не нужон) --name <containerName> <imageName>

## Доступ к API

Отправьте `POST /api/users/auth` с JSON-полями `email` и `password`.
Ответ содержит `accessToken`, `tokenType` и `expiresIn` в секундах.
Передавайте токен в заголовке `Authorization: Bearer <accessToken>`.
Используйте HTTPS при работе с API на сервере.

Токен действует один час. `POST /api/users/logout` отзывает переданный токен.
Запросы к защищённому API без действующего токена возвращают `403`.
Фронтенд отправляет токен автоматически. После обновления CRM сотрудникам
нужно войти заново.

Бот использует `X-API-Key` со значением `LEADS_BOT_API_KEY` из окружения сервера.
Ключ открывает следующие маршруты.

- `GET /api/transfers/leads`
- `GET /api/transfers/okk-leads`
- `PUT /api/transfers/okk-leads/:id`
- `GET /api/leads/get` для старого списка лидов

При отсутствии `LEADS_BOT_API_KEY` вход бота отключён.
