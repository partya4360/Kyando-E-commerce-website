const User = require('../models/user');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const sendEmail = require('../utils/sendEmail');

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
                const safeName = String(user.name).replace(/[&<>"']/g, (character) => ({
                    '&': '&amp;',
                    '<': '&lt;',
                    '>': '&gt;',
                    '"': '&quot;',
                    "'": '&#39;'
                })[character]);
                await sendEmail({
                    email: user.email,
                    subject: 'Welcome to Kyando',
                    message: `<p>Hi ${safeName},</p><p>Welcome to Kyando! We're glad you're here. Your account is ready, and you can now explore our collection and shop with us.</p><p>Thank you,<br>The Kyando team</p>`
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
    try{
        const user = await User.findOne({email});
        if(user && (await bcrypt.compare(password, user.password))){
            res.json({
                _id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                token: generateToken(user.id)
            });
        } else{
            res.status(400).json({message:'Invalid email or password'});
        }
    }catch(error){
        res.status(500).json({message: 'Server Error'});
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

module.exports = {registerUser, loginUser, getUsers};