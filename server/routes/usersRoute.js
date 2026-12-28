const dayjs = require('dayjs')
const axios = require('axios')
const mongoose = require('mongoose')
const crone = require('node-cron')
const dotenv = require('dotenv')
const { Router } = require('express')
const multer = require('multer')

const usersModel = require('../models/usersModel')
const leadsModel = require('../models/leadsModel')
const { SESSION_COOKIE } = require('../services/apiAccess')

const router = Router();

router.post('/api/users/auth', async (req, res) => {
    try {
        res.set('Cache-Control', 'no-store')
        if (!req.is('application/json')) {
            return res.status(415).json({ msg: 'Для входа нужен запрос в формате JSON' })
        }
        const { email, password } = req.body || {}
        if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
            return res.status(400).json({ msg: 'Введите email и пароль' })
        }
        const user = await usersModel.findOne({ email, password }).select('email name rankName').lean()
        if (!user) return res.status(401).json({ msg: 'Неверный логин или пароль' })

        await new Promise((resolve, reject) => {
            req.session.regenerate(error => error ? reject(error) : resolve())
        })
        req.session.userId = String(user._id)
        await new Promise((resolve, reject) => {
            req.session.save(error => error ? reject(error) : resolve())
        })
        return res.json({ user: [user] })
    } catch (error) {
        console.error('Ошибка входа в CRM:', error.message)
        return res.status(500).json({ msg: 'Не удалось войти в систему' })
    }
})

router.post('/api/users/logout', (req, res, next) => {
    req.session.destroy(error => {
        if (error) return next(error)
        res.clearCookie(SESSION_COOKIE)
        return res.sendStatus(204)
    })
})


// Настройка хранения файлов
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, './public/avatars')
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9)
        const filename = uniqueSuffix + '-' + file.originalname
        cb(null, filename)
    }
})

const upload = multer({ storage: storage })


router.post('/api/users/upload-avatar', upload.single('avatar'), async (req, res) => {
    const { userId } = req.body
  
    if (!userId) {
        return res.status(400).json({ message: 'User ID is required' })
    }
  
    try {
        const userObject = await usersModel.findById(userId)
        
        if (!userObject) {
            return res.status(404).json({ message: 'User not found' })
        }
    
        userObject.avatar = req.file.filename
        await userObject.save()
        res.json({ message: 'Avatar updated successfully', avatar: userObject.avatar })
  
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err })
    }
})



router.post('/api/users/create', async (req, res) => {

    try {

        const { userObject } = req.body

        const newUserObject = usersModel({
            email: userObject.email,
            name: userObject.name,
            skorozvonId: userObject.skorozvonId,
            password: userObject.password,
            rankName: userObject.rankName
        })

        const result = await newUserObject.save()

        res.status(200).json({
            msg: 'user created successfuly'
        })

    } catch (e) {
        console.log(e.message)
        res.status(500).json({
            msg: e.message
        })
    }

})

router.get('/api/users/getList', async (req, res) => {
    try {

        const usersList = await usersModel.find().select('-password -token')
        
        res.status(200).json({
            data: usersList
        })

    } catch (e) {
        console.log(e.message)
        res.status(500).json({
            msg: e.message
        })
    }
})

router.get('/api/users/:id/password', async (req, res, next) => {
    const { id } = req.params
    if (!mongoose.isObjectIdOrHexString(id)) {
        return res.status(400).json({ msg: 'Некорректный ID пользователя' })
    }

    try {
        const user = await usersModel.findById(id).select('password').lean()
        if (!user) return res.status(404).json({ msg: 'Пользователь не найден' })
        return res.json({ password: user.password ?? '' })
    } catch (error) {
        return next(error)
    }
})

router.post('/api/users/delete', async (req, res) => {
    try {

        const { id } = req.body

        const result = await usersModel.findOneAndDelete({
            _id: id
        })

        res.status(200).json({
            result: result
        })

    } catch (e) {
        console.log(e.message)
        res.status(500).json({
            msg: e.message
        })
    }
})

router.post('/api/users/edit', async (req, res) => {
    try {

        const { editUser } = req.body

        const { _id, password, ...userFields } = editUser
        if (typeof password === 'string' && password.length) userFields.password = password
        const result = await usersModel.findOneAndUpdate(
            { _id },
            { $set: userFields },
            { new: true }
        );

        res.status(200).json({
            msg: 'user edited successfuly'
        })

    } catch (e) {
        res.status(500).json({
            msg: e.message
        })
    }
})

module.exports = router
