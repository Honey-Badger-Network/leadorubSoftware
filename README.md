# leadorubSoftware
переписываю бэкенд и фронтенд старой (нерабочей) CRM


# instruction
чтобы задеплоить это приложение нужно сделать сначала:
1) npm run build (сбилдить vite vue часть)  => client/dist  (UPD если изменения только на бэкенде то повтороно npm run build не нужно )
2) docker build -t <login/imageName> .
3) docker push <login/imageName>
4) на сервере спулить имадж docker pull
5) на сервере запустить контейнер с файлом окружения: `docker run -d --env-file /путь/к/server/.env -p 3000:3000 --name <containerName> <imageName>`

## Настройки сервера через .env

Создайте `server/.env` по шаблону `server/.env.example`, если файла ещё нет.
Перед запуском контейнера укажите в файле действующие настройки MongoDB и
интеграций. Файл передаётся при запуске и исключён из Git и сборки Docker-образа.

Если ключа у бота ещё нет, сгенерируйте его командой `openssl rand -hex 32`.
Запишите результат в строку `LEADS_BOT_API_KEY=...` в `server/.env`
и задайте то же значение в окружении бота.

Локальный запуск Node.js из каталога `server` загружает `server/.env` через
`dotenv`. Compose загружает файл через `env_file`. После первого добавления
или изменения ключа пересоздайте контейнер командой
`docker compose up -d --force-recreate app`. При использовании `docker run`
пересоздайте контейнер с флагом `--env-file`, как в инструкции выше.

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
