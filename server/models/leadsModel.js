const { Schema, model } = require('mongoose');

const leadsModel = new Schema({
    residenceOfferKey: { type: String, unique: true, sparse: true },
    date: String,
    time: String,
    broker: String,
    price: Number,
    phone: String,
    audioArray: Array,
    residenceStatus: String,
    createdAfterSync: { type: Boolean, default: false },
    isResidence: { type: Boolean, default: false },
    countOffers: { type: Number, default: 0 },
    lastResidenceSyncId: Schema.Types.ObjectId,
    statusOKK: Boolean,
    selfLead: Boolean,  // как я понял 'Сам' ставит сдесь true а 'На брокера' и 'Ручной' false
    selfLeadName: {
        type: String,
        required: true,
        default: 'На брокера',
        enum: [
            'На застройщика',
            'На брокера',
            'Ручной'
        ]
    },
    user: {
        type: Schema.Types.ObjectId,
        ref: 'usersModel',
        required: false // TODO: потом возможно поменять
    },
    userName: String,
    countHold: Number,
    isEdited: Boolean, // это фалжок лидии алексеевны (ОКК)
    commentOKK: {
        type: String,
        required: false,
        default: ""
    },
    offersList: {
        type: [{
            offerName: String,
            startedAt: String,
            broker: String,
            price: Number,
            status: String,
        }],
        required: false,
        default: []
    },
    isUniquePhone: Boolean,
    lastPhoneCalled: String,
    // добавляю новые свойтса сюда лучше чем в зарплатной их держать
    uniqueState: String,
    leadSalaryPrice: Number,
    leadProject: String
})

module.exports = model('leadsModel', leadsModel);
