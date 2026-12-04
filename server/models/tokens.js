const { Schema, model } = require('mongoose');

const tokens = new Schema({
    integrationName: String,
    token: String
})

module.exports = model('tokensSchema', tokens);