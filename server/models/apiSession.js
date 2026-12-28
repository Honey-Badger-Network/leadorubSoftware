const { Schema, model } = require('mongoose')

const apiSessionSchema = new Schema({
    tokenDigest: { type: String, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: 'usersModel', required: true },
    expiresAt: { type: Date, required: true, expires: 0 }
})

module.exports = model('apiSession', apiSessionSchema)
