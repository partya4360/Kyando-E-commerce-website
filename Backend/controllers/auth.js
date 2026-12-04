const User = require('../models/user');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const sendEmail = require('../utils/sendEmail');
const getGuideVideoEmailSection = require('../utils/guideVideoEmailSection');
const crypto = require('crypto');

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
})[character]);

const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' });
}


//या function  मुळे User Create केला जातो
const registerUser = async (req, res) => {
    const { name, email, password } = req.body;
    try {
        //या line मुळे User अगोदर exists आहे काय check  केलं जात
        const exisitingUser = await User.findOne({ email });
        if (exisitingUser) {
            return res.status(400).json({ message: 'User Already Exists' })
        }

        //User Enter केलेला password Hash केला जातो
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);


        const user = await User.create({
            name,
            email,
            password: hashedPassword,
            verified: true
        });
        if (user) {
            let welcomeEmailSent = true;
            try {
                const safeName = escapeHtml(user.name);
                const guideVideoLinks = await getGuideVideoEmailSection([1, 4]);
                await sendEmail({
                    email: user.email,
                    subject: 'Welcome to Kyando',
                    message: `<p>Hi ${safeName},</p><p>Welcome to Kyando! We're glad you're here. Your account is ready, and you can now explore our collection and shop with us.</p>${guideVideoLinks}<p>Thank you,<br>The Kyando team</p>`
                });
            } catch (emailError) {
                welcomeEmailSent = false;
                console.error('Could not send registration welcome email:', emailError);
            }

            res.status(201).json({
                _id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                token: generateToken(user._id),
                welcomeEmailSent,
                ...(!welcomeEmailSent && {
                    message: 'Account created, but the welcome email could not be sent.'
                })
            });
        } else {
            res.status(400).json({ message: 'Invalid user data' });
        }
    } catch (error) {
        res.status(500).json({ message: 'Server Error' });
    }
};

//Login User
const loginUser = async (req, res)=>{
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const {password} = req.body;
    const loginStartedAt = Date.now();
    try{
        const lookupStartedAt = Date.now();
        const user = await User.findOne({email});
        const lookupDuration = Date.now() - lookupStartedAt;
        if(user && (await bcrypt.compare(password, user.password))){
            console.info(`Login completed: database lookup ${lookupDuration}ms, total ${Date.now() - loginStartedAt}ms.`);
            res.json({
                _id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                token: generateToken(user.id)
            });
        } else{
            console.info(`Login rejected: database lookup ${lookupDuration}ms, total ${Date.now() - loginStartedAt}ms.`);
            res.status(400).json({message:'Invalid email or password'});
        }
    }catch(error){
        console.error(`Login failed after ${Date.now() - loginStartedAt}ms:`, error.message);
        res.status(500).json({message: 'Server Error'});
    }
};

const googleLoginUser = async (req, res) => {
    const credential = typeof req.body.credential === 'string' ? req.body.credential : '';
    if (!credential) {
        return res.status(400).json({ message: 'A Google credential is required.' });
    }
    if (!process.env.GOOGLE_CLIENT_ID) {
        return res.status(503).json({ message: 'Google sign-in is not configured.' });
    }

    try {
        const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
        if (!response.ok) {
            return res.status(401).json({ message: 'Google sign-in could not be verified.' });
        }

        const profile = await response.json();
        if (
            profile.aud !== process.env.GOOGLE_CLIENT_ID ||
            !['https://accounts.google.com', 'accounts.google.com'].includes(profile.iss) ||
            profile.email_verified !== 'true' ||
            typeof profile.email !== 'string'
        ) {
            return res.status(401).json({ message: 'Google sign-in could not be verified.' });
        }

        const email = profile.email.trim().toLowerCase();
        let user = await User.findOne({ email });
        if (!user) {
            const password = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
            user = await User.create({
                name: typeof profile.name === 'string' && profile.name.trim()
                    ? profile.name.trim()
                    : email.split('@')[0],
                email,
                password,
                verified: true
            });
        }

        return res.json({
            _id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            token: generateToken(user.id)
        });
    } catch (error) {
        console.error('Google sign-in failed:', error);
        return res.status(500).json({ message: 'Google sign-in failed. Please try again.' });
    }
};

const getUsers = async (req, res)=>{
    try{
        const users = await User.find({}).select('-password');
        res.json(users);
    }catch(error){
        res.status(500).json({message:'Server Error'});
    }
};

module.exports = {registerUser, loginUser, googleLoginUser, getUsers};