const express = require('express')
const bodyParser = require('body-parser')
const cookieParser = require('cookie-parser')
const path = require('path')
const mongoose = require('mongoose')
const dotenv = require('dotenv')
const session = require('express-session')
const { randomBytes } = require('node:crypto')
const { authorizeApi, SESSION_COOKIE } = require('./services/apiAccess')

const { setSourceHoldCrone } = require('./crones/sourceHoldSync.js')
const { setUsersStatsCrone } = require('./crones/setUsersStats.js')
const { setBonusesDataCron } = require('./crones/setBonuses.js')
const { setBasesStatsCrone } = require('./crones/setBasesStats.js')
const { setCallsProjectsCron } = require('./crones/setCallsProjects.js')
const { setUpdateTokensValues } = require('./crones/updateTokens.js')

const usersRoute = require('./routes/usersRoute.js')
const leadsRoute = require('./routes/leadsRoute.js')
const usersStatsRoute = require('./routes/usersStatsRoute.js')
const transfersRoute = require('./routes/transfersRoute.js')
const residenceRoute = require('./routes/residenceRoute.js')
const skorozvonRoute = require('./routes/skorozvonRoute.js')
const bonusesRoute = require('./routes/bonusesRoute.js')
const ropRoute = require('./routes/ropRoute.js')
const baseStatsRoute = require('./routes/baseStatsRoute.js')
const callsProjectsRoute = require('./routes/callsProjectsRoute.js')
const callsProjectsConfigRoute = require('./routes/callsProjectsConfigRoute.js')
const tokensRoute = require('./routes/tokensRoute.js')

setBonusesDataCron()
setUsersStatsCrone()

dotenv.config()

const app = express()
const PORT = 3000

const MONGO_URL = process.env.DATABASE_URL
const MONGO_USER = process.env.DATABASE_USERNAME
const MONGO_PASS = process.env.DATABASE_PASSWORD
const MONGO_PORT = process.env.DATABASE_PORT
const DATABASE_NAME = process.env.DATABASE_NAME

app.use(express.json({ limit: '10mb' }))
app.use(bodyParser.urlencoded({ extended: false }))
app.use(bodyParser.json())

app.use('/public', express.static('public'))

const secureCookie = process.env.SESSION_COOKIE_SECURE === 'true'
if (secureCookie) app.set('trust proxy', 1)

app.use(
    session({
        name: SESSION_COOKIE,
        secret: process.env.SESSION_SECRET || randomBytes(32).toString('hex'),
        resave: false,
        saveUninitialized: false,
        cookie: { httpOnly: true, sameSite: 'strict', secure: secureCookie, maxAge: 60 * 60 * 1000 }
    })
);

app.use(cookieParser());
app.use('/api', authorizeApi)

// Обслуживание статических файлов из client/dist
app.use(express.static(path.join(__dirname, '../client/dist')));

// Middleware этот будет для прода чтобы отдавать статику если нет такого
app.use((req, res, next) => {

    const reqQuery = req.path

    if (/^\/api(?:\/|$)/i.test(reqQuery)) {
        console.log('Request path:', reqQuery);
        next()
    } else {
        res.sendFile(path.join(__dirname, '../client/dist/index.html'))
        console.log('client interfface path: ', reqQuery)
    }

});


app.use(usersRoute)
app.use(leadsRoute)
app.use(usersStatsRoute)
app.use(transfersRoute)
app.use(residenceRoute)
app.use(skorozvonRoute)
app.use(bonusesRoute)
app.use(ropRoute)
app.use(baseStatsRoute)
app.use(callsProjectsRoute)
app.use(callsProjectsConfigRoute)
app.use(tokensRoute)


async function startConnectToDB() {
    try {
        const uri = `mongodb://${MONGO_USER}:${MONGO_PASS}@${MONGO_URL}:${MONGO_PORT}/${DATABASE_NAME}?authSource=admin`;
        await mongoose.connect(uri);
        setSourceHoldCrone()
        setUpdateTokensValues()
        setBasesStatsCrone()
        setCallsProjectsCron()
    } catch (err) {
        console.log(err);
    }
}

app.listen(PORT, () => {
    startConnectToDB()
    console.log(`Server listening at http://localhost:${PORT}`);
});
