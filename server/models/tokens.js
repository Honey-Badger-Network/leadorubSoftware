const { Schema, model } = require('mongoose');

const tokens = new Schema({
    integrationName: { type: String, required: true, unique: true, index: true },
    token: { type: String, required: true },
    tokenType: { type: String, default: 'Bearer' },
    scope: { type: String, default: '' },
    expiresAt: { type: Date, default: null },
    issuedAt: { type: Date, default: null }
}, { timestamps: true })

module.exports = model('tokensSchema', tokens);
