const express = require('express');
const router = express.Router();
const {registerUser, loginUser, googleLoginUser, getUsers} = require("../controllers/auth");
const {protect} = require('../middlewere/auth');
const { admin} = require('../middlewere/admin');

router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/google", googleLoginUser);
router.get("/users", protect,admin,  getUsers);

 module.exports = router;