const admin = (req, res, next) =>{
    if(req.user && req.user.role === 'admin'){
        return next();
    }else{
        res.status(403).json({ message: 'This action is available to admin accounts only. Sign in with an admin account.'});
    }
};

module.exports = {admin};