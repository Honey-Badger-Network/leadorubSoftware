const { Schema, model } = require('mongoose')

const holdSchema = new Schema({
    offerName: { type: String, default: '' },
    startedAt: { type: Date, required: true },
    phone: { type: String, required: true },
    isAfterSync: { type: Boolean, default: false },
    broker: { type: String, default: '' },
    residenceStatus: { type: String, required: true },
    price: { type: Number, default: 0 },
    lead: { type: Schema.Types.ObjectId, ref: 'leadSourceModel', required: true },
    lidorub: { type: Schema.Types.ObjectId, ref: 'usersModel', default: null }
}, { timestamps: true })

holdSchema.index({ offerName: 1, residenceStatus: 1, phone: 1, broker: 1, startedAt: 1 }, { unique: true })
holdSchema.index({ lead: 1, startedAt: -1 })

module.exports = model('holdModel', holdSchema)
