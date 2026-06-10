import express from 'express';
import UserController from '../controllers/user.controller.js';


const userController = new UserController();

const router = express.Router();

router.post('/login', (req, res) => userController.login(req, res));
router.post('/register', (req, res) => userController.register(req, res));

export default router;
