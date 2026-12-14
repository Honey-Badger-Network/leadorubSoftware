const { calculateCallStats } = require('./financeClearService.js')
const dayjs = require('dayjs')
const axios = require('axios')
const mongoose = require('mongoose')
const crone = require('node-cron')
const dotenv = require('dotenv')

dotenv.config()

const { skorozvonAPI, skorozvonUSER, skorozvonID, skorozvonSecret } = process.env

function parseLeadDateTime(date, time) {
    const normalizedDate = String(date || '').trim()
    const normalizedTime = String(time || '00:00:00').trim()
    const dateTime = dayjs(`${normalizedDate}T${normalizedTime}`)

    return dateTime.isValid() ? dateTime.valueOf() : 0
}


async function getSkorozvonToken() {
    try {
        const response = await axios.post('https://api.skorozvon.ru/oauth/token', {
            grant_type: 'password',
            username: skorozvonUSER,
            api_key: skorozvonAPI,
            client_id: skorozvonID,
            client_secret: skorozvonSecret,
        }, { timeout: 60000 });
        return response.data.access_token;
    } catch (error) {
        console.error('Ошибка авторизации Skorozvon:', error);
    }
}

async function fetchSkorozvonProjects() {
    try {
        const token = await getSkorozvonToken()
        const projectsResponse = await axios.get('https://pod5-shard2-lb1.skorozvon.ru/call_projects', {
            headers: { Authorization: token },
            params: {
                limit: 100,
                hide_ended: true,
                'order[column]': 'state_order',
                'order[direction]': 0,
                dialing_type: 'call',
                page: 0
            }
        })
        const projectsArray = projectsResponse.data.data.projects
        return projectsArray
    } catch (e) {
        // console.log(e.message)
        return null
    }
}

async function fetchSkorozvonCallsByProject(project = 20000146656) {
    try {

        const token = await getSkorozvonToken()

        const params = new URLSearchParams();

        params.append('filter[tags_condition]', 'or');
        params.append('filter[managers]', 'all');
        params.append('filter[scenario_id]', '');
        params.append('filter[call_result]', '');
        params.append('filter[business]', '');
        params.append('filter[firm_name]', '');
        params.append('filter[file_id]', '');
        params.append('filter[city]', '');
        params.append('filter[tags]', 'all');
        params.append('filter[scenario]', '');
        params.append('filter[results]', '');
        params.append('filter[excluded_results]', '');
        params.append('filter[deleted]', 'false');
        params.append('filter[lead_delete_start]', '');
        params.append('filter[lead_delete_end]', '');
        params.append('filter[latest_call_start]', '');
        params.append('filter[latest_call_end]', '');
        params.append('filter[used_type]', '');
        params.append('filter[used_by]', 'user');
        params.append('filter[term]', '');
        params.append('filter[project_id]', String(project));
        params.append('filter[project_state]', '');
        params.append('filter[result_by]', 'client');
        params.append('filter[lead_create_start]', '');
        params.append('filter[comment]', '');
        params.append('filter[lead_create_end]', '');
        params.append('filter[tags_exclusion]', '');
        params.append('filter[event_type]', '');

        const responseByCountCalls = await axios.post('https://pod5-shard2-lb1.skorozvon.ru/settings/contacts/count', params, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        })

        const countCallsWithByProject = responseByCountCalls.data.count
        const countPagesByPagination = Math.ceil(countCallsWithByProject / 100) // limit = 100 поэтому и делю на 100
        // я хуй его знает нахуй я этот комент написал про limit но пох у меня шиза опять пробудилась (((

        var callsTableData = []

        for (let i = 0; i < countPagesByPagination; i++) {
            const response = await axios.post('https://pod5-shard2-lb1.skorozvon.ru/settings/contacts/filter', 
                {
                    authenticity_token: '0OlreTUuWfDbT4q2zL7mJ4QOuhc5dqK9Cptz/iRzQqI=',
                    limit: 100,
                    order: {
                        column: "id",
                        direction: "DESC"
                    },
                    page: i,
                    filter: { 
                        business: "",
                        call_result: "",
                        city: "",
                        comment: "",
                        deleted: false,
                        event_type: null,
                        excluded_results: null,
                        file_id: "",
                        firm_name: "",
                        latest_call_end: null,
                        latest_call_start: null,
                        lead_create_end: null,
                        lead_create_start: null,
                        lead_delete_end: null,
                        lead_delete_start: null,
                        managers: "all",
                        project_id: project,
                        project_state: null,
                        result_by: "client",
                        results: null,
                        scenario: null,
                        scenario_id: "",
                        tags: "all",
                        tags_condition: "or",
                        tags_exclusion: null,
                        term: "",
                        time_range: null,
                        used_by: "user",
                        used_type: null
                    }
                },
                { headers: { Authorization: `Bearer ${token}` }
            })

            let callsArray = response.data.data.leads

            for (let lead of callsArray) {
                let responseToHistory = await axios.get(`https://pod5-shard2-lb1.skorozvon.ru/resurgent/leads/${lead.id}?history_limit=1&deleted=false`, {
                    headers: { Authorization: `Bearer ${token}` }
                })
                let historyData = responseToHistory.data.data.history.data
                let leadStatuses = []
                let urlForAudioRefsArray = []
                let leadorubs = new Set()
                let projectNames = new Set()
                
                for (let item of historyData) {
                    if (item.result) leadStatuses.push(item.result)

                    let urlToGetAudioArrayRequest = `https://pod5-shard2-lb1.skorozvon.ru/call_records/${item.id}`

                    try {
                        let responseToAudio = await axios.get(urlToGetAudioArrayRequest, {
                            headers: { Authorization: `Bearer ${token}` }
                        })
                        let currentUrlForCurrentLead = responseToAudio.data.data.url

                        urlForAudioRefsArray.push(currentUrlForCurrentLead)
                    } catch (e) {
                        // console.log(e.message)
                    }

                    const projectName = typeof item.call_project === 'object'
                        ? item.call_project?.name || item.call_project?.title || item.call_project?.id
                        : item.call_project
                    const leadorub = typeof (item.called_user || item.manager) === 'object'
                        ? (item.called_user || item.manager)?.name || (item.called_user || item.manager)?.full_name || (item.called_user || item.manager)?.id
                        : (item.called_user || item.manager)

                    if (projectName) projectNames.add(String(projectName))
                    if (leadorub) leadorubs.add(String(leadorub))
                }

                callsTableData.push({
                    region: lead.region,
                    date: dayjs(lead.created_at).format('YYYY-MM-DD'),
                    phone: String(lead.phones?.[0] || '').replace(/\D/g, ""),
                    clientName: lead.clientName || lead.name || lead.full_name || '',
                    clientAge: Number(lead.clientAge ?? lead.age) || undefined,
                    audioArray: [...new Set(urlForAudioRefsArray.filter(Boolean))],
                    leadStatuses,
                    leadorub: [...leadorubs],
                    projectName: [...projectNames]
                })

            }

        }

        return callsTableData
    } catch (e) {
        // console.log(e.message)
        return null
    }
}

async function getDifferenceByCalls(gte, lte, user) {

    // получить данные о звонках от имени админа
    let dataCallsByAdmin = await getSkorozvonCallsByUser(gte, lte, user, user.countCalls)

    // получить масив с данными из кобинета ЛД
    let dataCallsByUser = await getSkorozvonCallsFromProfileArray(gte, lte, user)

    const adminDatesSet = new Set(dataCallsByAdmin.map(call => call.date));

    const uniquePhones = dataCallsByUser.filter(userCall => !adminDatesSet.has(userCall.date));

    return {
        userName: user.name,
        uniquePhones: uniquePhones
    }

}

async function getSkorozvonCallsFromProfileArray(gte, lte, user) {

    try {

        let userCallsPages = Math.ceil(user.countCalls / 100)
        let userCallsArray = []

        const response = await axios.post('https://app.skorozvon.ru/supreme/users/login?locale=ru', {
            "user" : {
                // "email":"achkasovarkady97@yandex.ru",
                "email": user.email,
                // "password": user.password,
                "password": 'qwertyuiop123A',
                "ip_address":"e401fd27-748f-4b33-b03c-460454b1e702.local",
                "tz_offset":-180,
                "continue_token":""
            }
        });

        let userToken = response.data.callback_data.headers.authorization

        for (let i = 1; i <= userCallsPages; i++) {

            let result = await axios.get('https://pod5-shard2-lb1.skorozvon.ru/calls', {
                headers: { Authorization: userToken },
                params: {
                    limit: 100,
                    'date[from]': dayjs(gte).format('YYYY-MM-DD'),
                    'date[to]': dayjs(lte).format('YYYY-MM-DD'),
                    'duration[from]': 1,
                    type: 'all',
                    current_type: 'all',
                    direction: 1,
                    column: 'start',
                    page: i,
                    offset: i * 100,
                    // блять ебучий скорозвон назуя вам нужон offset
                    // когда и так уже есть limit и page ????
                    // хватит курить план когда пилите свою апи хуету
                    // я пока увидел что там в offset еще нужно делать запросы прошло много часов (и нервов)
                }
            })

            let data = result.data.data.calls

            data.forEach((call) => {
                // userCallsArray.push(call.number.slice(1))
                userCallsArray.push({
                    phone: call.number.slice(1),
                    date: call.date
                })
            })
        }
    
        return userCallsArray

    } catch (e) {
        console.log(e.message)
    }

}

async function getSkorozvonCallsFromProfile(gte, lte, user) {

    try {

        if (user.email) {

            const response = await axios.post('https://app.skorozvon.ru/supreme/users/login?locale=ru', {
                "user" : {
                    // "email":"achkasovarkady97@yandex.ru",
                    "email": user.email,
                    // "password": user.password,
                    "password": 'qwertyuiop123A',
                    "ip_address":"e401fd27-748f-4b33-b03c-460454b1e702.local",
                    "tz_offset":-180,
                    "continue_token":""
                }
            });

            let userToken = response.data.callback_data.headers.authorization

            let result = await axios.get('https://pod5-shard2-lb1.skorozvon.ru/calls', {
                headers: { Authorization: userToken },
                params: {
                    limit: 100,
                    'date[from]': dayjs(gte).format('YYYY-MM-DD'),
                    'date[to]': dayjs(lte).format('YYYY-MM-DD'),
                    'duration[from]': 1,
                    type: 'all',
                    current_type: 'all',
                    direction: 1,
                    column: 'start',
                    page: 1,
                    offset: 0,
                }
            })
            let responseDataByCalls = result.data.data.total

            return responseDataByCalls
        }

    } catch (e) {
        console.log(e.message)
    }

}


async function getSkorozvonCallsByUser(gte, lte, user, countCalls) {

    try {

        let countPages = Math.ceil(countCalls / 100)
        let callsArray = []

        const token = await getSkorozvonToken()

        const usersList = await axios.get('https://pod5-shard2-lb1.skorozvon.ru/settings/team.json', {
            headers: { 
                Authorization: `Bearer ${token}` 
            }
        }).then( res => res.data.data.team )

        let userObject = usersList.find((item) => {
            return item.email === user.email
        })


        for (let i = 1; i <= countPages; i++) {

            const responseCalls = await axios.get('https://pod5-shard2-lb1.skorozvon.ru/calls', {
                headers: { Authorization: `Bearer ${token}` },
                params: {
                    limit: 100,
                    'date[from]': dayjs(gte).format('YYYY-MM-DD'),
                    'date[to]': dayjs(lte).format('YYYY-MM-DD'),
                    'duration[from]': 1,
                    type: 'all',
                    offset: i * 100,
                    users: userObject.id,
                    _page: i
                }
            })

            let callsData = responseCalls.data.data.calls

            callsData.forEach((call) => {
                // callsArray.push(call.number.slice(1))
                callsArray.push({
                    phone: call.number.slice(1),
                    date: call.date
                })
            })

        }

        return callsArray
    
    } catch (e) {
        console.log(e.message)
        return []
    }
}

async function getSkorozvonCalls(gte, lte) {

    try {
        const params = {
            limit: 100,
            'date[from]': dayjs(gte).format('YYYY-MM-DD'),
            'date[to]': dayjs(lte).format('YYYY-MM-DD'),
            'duration[from]': 1,
            type: 'all',
            page: 1,
            offset: 0,
        };

        const token = await getSkorozvonToken()

        let usersCallsArray = []

        const usersList = await axios.get('https://pod5-shard2-lb1.skorozvon.ru/settings/team.json', {
            headers: { 
                Authorization: `Bearer ${token}` 
            }
        }).then( res => res.data.data.team )


        for (let user of usersList) {
            const userParams = { ...params, users: user.id };
            const responseCalls = await axios.get('https://pod5-shard2-lb1.skorozvon.ru/calls', {
                headers: { Authorization: `Bearer ${token}` },
                params: userParams,
            });

            const responseCallsMissed = await axios.get('https://pod5-shard2-lb1.skorozvon.ru/calls', {
                headers: { Authorization: `Bearer ${token}` },
                params: {
                    limit: 100,
                    'date[from]': dayjs(gte).format('YYYY-MM-DD'),
                    'date[to]': dayjs(lte).format('YYYY-MM-DD'),
                    'duration[from]': 1,
                    type: 'missed',
                    page: 1,
                    offset: 0,
                    users: user.id
                }
            });

            const calls = [...responseCalls.data.data.calls]
            const total = Number(responseCalls.data.data.total)
            for (let offset = calls.length; offset < total;) {
                const response = await axios.get('https://pod5-shard2-lb1.skorozvon.ru/calls', {
                    headers: { Authorization: `Bearer ${token}` },
                    params: { ...userParams, page: Math.floor(offset / params.limit) + 1, offset }
                })
                const pageCalls = response.data.data.calls
                if (!Array.isArray(pageCalls) || !pageCalls.length) throw new Error('Неполный список звонков для статистики')
                calls.push(...pageCalls)
                offset += pageCalls.length
            }
            const callStats = calculateCallStats(calls)

            usersCallsArray.push({
                email: user.email,
                name: user.name,
                countCalls: responseCalls.data.data.total,
                countMissedCalls: responseCallsMissed.data.data.total,
                ...callStats
            })
        }
        
        return usersCallsArray
    
    } catch (e) {
        console.log(e.message)
        return []
    }
}


async function getLeadsToOneDay(gte, lte) {

    try {
        const url = 'https://pod5-shard2-lb1.skorozvon.ru/calls';
        const token = await getSkorozvonToken()

        const params = {
            limit: 100,
            'date[from]': dayjs(gte).format('YYYY-MM-DD'),
            'date[to]': dayjs(lte).format('YYYY-MM-DD'),
            'duration[from]': '',
            'duration[to]': '',
            type: 'transfered',
            direction: 1,
            column: 'start',
            page: 1,
            offset: 0,
        };

        const trasnfersList = await axios.get(url, {
            params: params,
            headers: { Authorization: `Bearer ${token}`}
        }).then((resp) => {
            return resp.data.data.calls;
        });

        return trasnfersList
    } catch (e) {
        console.log(e.message)
    }

}

async function getLeadAudioUrls(transfer) {

    let audioUrls = []

    try {

        const token = await getSkorozvonToken()
        const leadURL = `https://pod5-shard2-lb1.skorozvon.ru/${transfer.lead_url}/history`;

        const response = await axios.get(leadURL, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const leads = response.data.data;

        for (let lead of leads.data) {
            const audioUrl = `https://pod5-shard2-lb1.skorozvon.ru/call_records/${lead.attachment_id}`

            const responseUrl = await axios.get(audioUrl, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            // audioUrls.push({
            //     url: responseUrl.data.data.url,
            //     manager: responseUrl.data.data.track_manager
            // })

            audioUrls.push(responseUrl.data.data.url)
        }
        return audioUrls
    } catch (e) {
        // console.log(e.message)
        return audioUrls
    }
}

async function getLeadTimeline(transfer, onlyTransfers = false) {
    try {
        const token = await getSkorozvonToken();
        const leadURL = `https://pod5-shard2-lb1.skorozvon.ru/${transfer.lead_url}/history`;

        let userName = "";

        const response = await axios.get(leadURL, {
            headers: {
                Authorization: `Bearer ${token}`
            },
            params: {
                limit: 50
            }
        });

        const leads = response.data.data;

        let leadPhoneInfo = []

        console.log(leads.data, 'a leads.data leads.data')

        // for (let lead of leads.data) {
        //     let user = lead.called_user || lead.manager;

        //     if (user && lead.result === 'Целевой Лид') {
        //         userName = user;
        //         break;
        //     } else if (user) {
        //         userName = user;
        //     }
        // }

        let user = leads.data.find((lead) => {
            return lead.result === 'Целевой Лид' && (lead.called_user || lead.manager)
        })

        if (!user) {
            user = leads.data.find((lead) => {
                return (lead.called_user || lead.manager)
            })
        }

        if (user) {
            userName = user.called_user || user.manager;
        }

        var currentUser = null

        leads.data.forEach((lead) => {
            let user = lead.called_user || lead.manager;

            if (user) {
                currentUser = user
            }
        })

        leads.data.forEach((lead) => {
            let isAttemptTransfer = lead.transfered
            let transferId = lead.id
            let seconds = lead.seconds
            let project = lead.call_project
            
            // TODO те которые не сегодняшней даты их не пушить в масив

            leadPhoneInfo.push({
                isAttemptTransfer: isAttemptTransfer,
                transferId: transferId,
                seconds: seconds,
                isSuccessTransfer: isAttemptTransfer === 't' && seconds !== '0' ? true : false,
                direction: lead.direction,
                time: lead.time,
                date: lead.date,
                user: currentUser,
                project: project
            })
        })

        const latestTransfer = leadPhoneInfo
            .filter(item => item.isAttemptTransfer === 't')
            .sort((a, b) => parseLeadDateTime(b.date, b.time) - parseLeadDateTime(a.date, a.time))[0];

        const leadProject = latestTransfer?.project ?? null;
        const leadTime = latestTransfer?.time ?? null;

        if (onlyTransfers === true) {
            return leadPhoneInfo
        } else {
            return { userName, leadProject, leadTime, leadPhoneInfo }
        }

    } catch (e) {
        console.log(e.message);
        return null;
    }
}

module.exports = { getSkorozvonToken, getSkorozvonCalls, getLeadsToOneDay, getLeadTimeline, getLeadAudioUrls, getSkorozvonCallsFromProfile, getDifferenceByCalls, fetchSkorozvonCallsByProject, fetchSkorozvonProjects }
