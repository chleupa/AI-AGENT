// src/config.js

const path = require('path');
require('dotenv').config();

if (!process.env.GROQ_API_KEY) {
  console.error('❌ GROQ_API_KEY не найден в .env файле!');
  console.error('Создайте .env файл и добавьте:');
  console.error('GROQ_API_KEY=gsk_ваш-ключ');
  process.exit(1);
}

const config = {
  // Groq
  groq: {
    apiKey: process.env.GROQ_API_KEY,
    model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    temperature: 0.3,
    maxTokens: 2000
  },

  // Сервер
  server: {
    port: process.env.PORT || 3000,
    host: process.env.HOST || 'localhost'
  },

  // Пути к папкам
  paths: {
    templates: path.join(__dirname, '..', 'templates'),
    output: path.join(__dirname, '..', 'output'),
    uploads: path.join(__dirname, '..', 'uploads')
  },

  allowedFormats: ['.pdf', '.docx'],
  maxFileSize: 10 * 1024 * 1024
};

console.log('⚙️  Конфигурация загружена:');
console.log(`   ? Модель: ${config.groq.model}`);
console.log(`   ? Порт: ${config.server.port}`);
console.log(`   ? Шаблоны: ${config.paths.templates}`);
console.log(`   ? Выходные файлы: ${config.paths.output}`);
console.log(`   ? API ключ: ${config.groq.apiKey.slice(0, 8)}...`);

module.exports = config;
