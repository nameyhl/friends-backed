import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';

// 加载环境变量（必须在导入其他模块之前！）
const env = process.env.NODE_ENV || 'development';
dotenv.config({ path: `.env.${env}` });

// 环境变量加载完成后再导入路由
import appRoute from './routes/app.js';

const app = express();
const port = process.env.PORT || 3000;

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 路由
app.get('/health', (req, res) => {
  res.send('Hello, Friends Backend!');
});
app.use('/api', appRoute);

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});




