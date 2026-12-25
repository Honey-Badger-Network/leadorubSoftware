const dayjs = require('dayjs')
const axios = require('axios')
const mongoose = require('mongoose')
const crone = require('node-cron')
const dotenv = require('dotenv')

const leadsModel = require('../models/leadsModel.js')
const usersModel = require('../models/usersModel.js')

const { getSkorozvonToken, getLeadsToOneDay, getLeadTimeline, getLeadAudioUrls } = require('../services/skorozvonService.js')
const { getSpeedCallsDataLeads } = require('../services/speedCallsService.js')
const { getResidenceLeads, getLeadsOnePhone, defaineSelfLead, findAllCallsInResidence } = require('../services/residenceService.js')
const { getAllUsers, getUserIdByName } = require('../services/usersService.js')
const { upsertNewLeadsData, getInfoLeadIsUnique, getDistintBetweenUnUniqueLeads } = require('../services/leadsService.js')
const { getUISCalls } = require('../services/uisService.js')

function foundCallByLeadPhone(phone, callsArr) {
  const callObjectsArr = callsArr.filter((item) => item.phone === phone.slice(1))

  let broker = null

  if (callObjectsArr.length > 0) {

    for (const call of callObjectsArr) {
      if (call.broker !== null) {
        broker = call.broker
        break
      }
    }
  }

  return broker
}

async function setTransfersToDB(gte, lte) {
    try {
      const leadsToDate = await getLeadsToOneDay(gte, lte);
      const speedCallsLeads = await getSpeedCallsDataLeads(gte, lte)
      const usersList = await getAllUsers()


      // получение лидов из своей БД 7 дней назад
      const leadsSevenDaysAgo = await leadsModel.find({
        date: {
          $gte: dayjs(gte).subtract(7, 'day').format('YYYY-MM-DD'),
          $lte: dayjs(lte).subtract(7, 'day').format('YYYY-MM-DD')
        }
      })


      for (let lead of leadsSevenDaysAgo) {
        // получение лидов из резиденции за 7дней назад - сегодня
        const leadsInResidenceToSevedDays = await getLeadsOnePhone(dayjs(gte).subtract(7, 'day').format('YYYY-MM-DD'), lte, lead.phone)

        const existingOfferNames = new Set((lead.offersList || []).map(offer => offer.offerName))
        const holdOffers = (leadsInResidenceToSevedDays?.offersList || []).filter(offer =>
          ['hold', 'confirmed'].includes(offer.status)
          && !existingOfferNames.has(offer.offerName)
        )

        for (const offer of holdOffers) {
          if (!offer.startedAt) continue

          const offerDate = dayjs(offer.startedAt).format('YYYY-MM-DD')
          if (!dayjs(offerDate, 'YYYY-MM-DD', true).isValid()) continue
          const generatedPhone = `${lead.phone} MS`
          const residenceOfferKey = JSON.stringify([
            String(lead.phone), offerDate, String(offer.offerName || ''),
            String(offer.startedAt), String(offer.broker || '')
          ])

          const newLeadInfo = {
            date: offerDate,
            time: dayjs(offer.startedAt).format('HH:mm:ss'),
            phone: generatedPhone,
            residenceOfferKey,
            broker: offer.broker,
            price: Number(offer.price || 0),
            residenceStatus: offer.status,
            createdAfterSync: true,
            isResidence: true,
            countHold: 1,
            leadSalaryPrice: 0,
            countOffers: 1,
            offersList: [{ ...offer }],
            user: lead.user,
            userName: lead.userName,
            leadProject: lead.leadProject,
            statusOKK: false,
            selfLead: lead.selfLead,
            selfLeadName: lead.selfLeadName,
            isEdited: false,
            commentOKK: 'Лид создан автоматически после модуля сверки',
            isUniquePhone: lead.isUniquePhone,
            lastPhoneCalled: lead.lastPhoneCalled,
            audioArray: []
          }

          const alreadyCreated = await leadsModel.exists({
            date: offerDate,
            phone: generatedPhone,
            offersList: { $elemMatch: { offerName: offer.offerName, startedAt: offer.startedAt, broker: offer.broker || '' } }
          })
          if (alreadyCreated) continue

          try {
            await leadsModel.updateOne(
              { residenceOfferKey },
              { $setOnInsert: newLeadInfo },
              { upsert: true }
            )
            console.log('Создан новый лид из hold-офера:', newLeadInfo)
          } catch (error) {
            if (error.code !== 11000) throw error
            console.log('Дубликат hold-офера пропущен:', residenceOfferKey)
          }
        }
      }


      console.log('started transfers cron')
  
      if (!Array.isArray(leadsToDate)) {
        console.error('leadsToDate не является массивом:', leadsToDate);
        return;
      }

      const allResidenceCalls = await findAllCallsInResidence(gte, lte)
      // const uisCallsData = await getUISCalls(gte, lte)

      for (let lead of leadsToDate) {

        // получение даных о лиде
        let leadUserInfo = await getLeadTimeline(lead);

        let leadUser = leadUserInfo.userName
        let leadInfoPoints = leadUserInfo.leadPhoneInfo
        let leadProject = leadUserInfo.leadProject
        let leadTime = leadUserInfo.leadTime

        // TODO дальеш что нужно сделать
        // из несколько одинаковых лидов (пока трансферов)
        // определить какой и них успешный
        // трнасфер это когда trasnfered: 't' была попытака если transfered: 'f' не было попытки к каждому их них есть id
        // по нему этому id можно делать сопоставления если несколько разных трансферов за сегодня с одинаковым phone
        // и после этого еще оталкиватсья от seconds

        let leadResidence = await getLeadsOnePhone(gte, lte, lead.number.slice(1));
        let leadAudioArray = await getLeadAudioUrls(lead);
        let userIdObject = await getUserIdByName(leadUser);
        let isSelfLead = await defaineSelfLead(gte, lte, lead.number.slice(1));
        let infoByUniqueLead = await getInfoLeadIsUnique(lead.number.slice(1), gte, lte, leadUser)
        // TODO: на будущее есть эта функция будет слишком мног овремнеи жрать то попробовтаь сделать 1 зарпос к БД
        // получить все лиды по всем нмоерам телефонов и дальше через .filter искать уникальные и повторящии пока ждому лиду его номер телефону
        // сделать масив всех нмоеров телефонов по лидам котоыре получены этим кроном из сокрозвона

        if (infoByUniqueLead) {
          lead.isUniquePhone = infoByUniqueLead.isUniquePhone
          lead.lastPhoneCalled = infoByUniqueLead.lastPhoneCalled
        } else {
          lead.isUniquePhone = true
          lead.lastPhoneCalled = 'first'
        }
        
        if (!leadResidence.broker) {
          var brokerInCalls = foundCallByLeadPhone(lead.number, allResidenceCalls)
        }

        let brokerOfLead

        if (leadResidence.broker === 'Холдоруб') {
          brokerOfLead = leadResidence.offersList[0].offerName
        } else {
          brokerOfLead = leadResidence.broker || brokerInCalls
        }

        // крч ебучие проекты и базы их можно найти в пизде истории лида скорозвона
        // ебучий ты блять скорозвон можешь номральную апишку сделать еблан ты тупой блять
        if (leadProject === null) {
          someoneLead = leadInfoPoints.find((item) => {
            return item.project !== null
          })
          if (someoneLead) {
            leadProject = someoneLead.project
          } else {
            let isIncomingCallLead = leadInfoPoints[leadInfoPoints.length - 1].direction === 'in'
            // тут isIncomingCallLead = isIncomingCallLead тоесть если первый звонок (касание) было входящием
            // для лидоруба то это щитается как входящий лид
            leadProject = isIncomingCallLead === true ? 'Входящие' : 'создан лид сам (без базы)'
          }
        }

        let leadInfo = {
          date: dayjs(gte).format('YYYY-MM-DD'),
          broker: brokerOfLead,
          price: leadResidence.price,
          phone: lead.number.slice(1),
          isSuccessTransfer: leadInfoPoints.isSuccessTransfer,
          audioArray: leadAudioArray,
          residenceStatus: leadResidence.status,
          isResidence: leadResidence.isResidence,
          statusOKK: false,
          selfLead: isSelfLead,
          selfLeadName: isSelfLead ? 'На застройщика' : 'На брокера',
          user: userIdObject?._id ?? undefined,
          userName: leadUser,
          countHold: leadResidence.countHold,
          isEdited: false,
          commentOKK: "",
          offersList: leadResidence.offersList,
          isUniquePhone: lead.isUniquePhone,
          lastPhoneCalled: lead.lastPhoneCalled,
          leadProject: leadProject,
          time: leadTime
        };
  
        const result = await upsertNewLeadsData(leadInfo, userIdObject);
      }


      // цикл перебора и обработкаи и сохранения лидов из SPEEDCALLS
      for (let lead of speedCallsLeads.items) {

        let userName

        let userObj = usersList.find((user) => {
          return user.email === lead.lidorub
        })

        if (userObj) {
          userName = userObj.name
        }
        
        let leadInfo = {
          date: dayjs(lead.date).format('YYYY-MM-DD'),
          phone: lead.phone,
          userName: userName,
          user: userObj?._id ?? undefined,
          leadProject: lead.project,
          time: lead.time,
          transfersList: [],
          audioArray: lead.audioArray,
          isEdited: false,
          statusOKK: false,
          commentOKK: "",
          isSuccessTransfer: true
        }

        let leadInResidence = await getLeadsOnePhone(gte, lte, lead.phone)
        let leadByUniqueInfo = await getInfoLeadIsUnique(lead.phone, gte, lte, userName)
        let leadBySelfHold = await defaineSelfLead(gte, lte, lead.phone)

        // инфа по лиду из резиденции main инфа
        leadInfo.broker = leadInResidence.broker
        leadInfo.isResidence = leadInResidence.isResidence
        leadInfo.residenceStatus = leadInResidence.status
        leadInfo.price = leadInResidence.price
        leadInfo.countHold = leadInResidence.countHold
        leadInfo.offersList = leadInResidence.offersList

        // инфа по лиду насоклько илд уникальный и тд
        leadInfo.isUniquePhone = leadByUniqueInfo.isUniquePhone
        leadInfo.lastPhoneCalled = leadByUniqueInfo.lastPhoneCalled

        // инфа по лиду кто и как перевел лид в резиденцию
        leadInfo.selfLead = leadBySelfHold,
        leadInfo.selfLeadName = leadBySelfHold ? 'На застройщика' : 'На брокера',

        console.log(leadInfo, 'leadInfo leadInfo leadInfo')
        const result = await upsertNewLeadsData(leadInfo, userObj);
      }
  
      console.log('Обновление в базу за ', dayjs(gte).format('YYYY-MM-DD'), 'закончилось');
    } catch (error) {
      console.error('Ошибка в setTransfersToDB:', error.message);
    }
}

async function setLeadsInfoManyDays() {
  const startDate = '2026-06-08'
  const endDate = '2026-06-14'

  const totalDays = dayjs(endDate).diff(dayjs(startDate), 'day') + 1

  const promises = [];
  for (let i = 0; i < totalDays; i++) {
      const currentDate = dayjs(startDate).add(i, 'day').format('YYYY-MM-DD')
      promises.push(setTransfersToDB(currentDate, currentDate))
  }

  await Promise.all(promises)
  console.log('Все обновления завершены по лидам обновление')
}

function setTransfersCrone() {
  const cronHour = '0,30 * * * *'
  const cronMinute = '*/15 * * * *'
  const cronExpression = '*/5 * * * *'

  setTransfersToDB(new Date(), new Date())
  // setLeadsInfoManyDays()
  
  crone.schedule(cronHour, () => {
    setTransfersToDB(new Date(), new Date())
  })
}

module.exports = { setTransfersCrone, setTransfersToDB }
