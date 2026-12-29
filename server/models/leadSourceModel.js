const { Schema, model } = require('mongoose')

const leadSourceSchema = new Schema({
    date: { type: String, required: true },
    time: { type: String, default: '' },
    phone: { type: String, required: true },
    platformName: { type: String, enum: ['skorozvon', 'speedCalls', 'manual'], required: true },
    lidorub: { type: Schema.Types.ObjectId, ref: 'usersModel', default: null },
    audioUrls: { type: [String], default: [] },
    isUnique: { type: Boolean, default: true },
    statusOKK: { type: Boolean, default: false },
    commentOKK: { type: String, default: '' },
    leadSalaryPrice: { type: Number, default: 0 },
    isEdited: { type: Boolean, default: false },
    lastPhoneCalled: { type: String, default: '' },
    leadProject: { type: String, default: '' },
    uniqueState: { type: String, default: '' }
}, { timestamps: true })

leadSourceSchema.index({ phone: 1, date: 1 }, { unique: true })
leadSourceSchema.index({ date: 1, lidorub: 1 })

module.exports = model('leadSourceModel', leadSourceSchema)
