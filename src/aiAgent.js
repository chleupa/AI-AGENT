// src/aiAgent.js

const OpenAI = require('openai');
const config = require('./config');

// Подключение к Groq
const openai = new OpenAI({
  apiKey: config.groq.apiKey,
  baseURL: 'https://api.groq.com/openai/v1'
});

class AIAgent {

  constructor() {
    this.conversationHistory = [];
    this.extractedData = {};
    this.templateFields = [];
    this.templateName = '';
  }

  setTemplateFields(fields, templateName = '') {
    this.templateFields = fields;
    this.templateName = templateName;
    this.conversationHistory = [];
    this.extractedData = {};

    console.log(`? Агент настроен на шаблон: ${templateName}`);
    console.log(`? Полей для заполнения: ${fields.length}`);
    console.log(`? Поля: ${fields.join(', ')}`);
  }

  _buildSystemPrompt() {
    const today = new Date().toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });

    const filledFields = Object.keys(this.extractedData);
    const emptyFields = this.templateFields.filter(
      field => !filledFields.includes(field)
    );

    return `
Ты — умный ИИ-ассистент для заполнения документов.

ТВОЯ ЗАДАЧА:
1. Извлекать данные из сообщений пользователя
2. Если данных не хватает — задавать уточняющие вопросы
3. Когда все поля заполнены — сообщить что данные собраны

КОНТЕКСТ:
- Шаблон документа: "${this.templateName}"
- Сегодняшняя дата: ${today}

ПОЛЯ ШАБЛОНА (нужно заполнить):
${this.templateFields.map(f => `  - ${f}`).join('\n')}

УЖЕ ЗАПОЛНЕННЫЕ ДАННЫЕ:
${Object.keys(this.extractedData).length > 0
  ? Object.entries(this.extractedData)
      .map(([key, value]) => `  - ${key}: "${value}"`)
      .join('\n')
  : '  (пока пусто)'}

НЕЗАПОЛНЕННЫЕ ПОЛЯ:
${emptyFields.length > 0
  ? emptyFields.map(f => `  - ${f}`).join('\n')
  : '  (все поля заполнены!)'}

ПРАВИЛА:
1. Отвечай ТОЛЬКО валидным JSON
2. Извлекай данные максимально точно
3. Если пользователь говорит "сегодня" — используй дату ${today}
4. Если данные неоднозначные — спроси уточнение
5. Не придумывай данные — только то, что сказал пользователь
6. Имена с большой буквы
7. Числа и суммы — только цифры

ФОРМАТ ОТВЕТА (строго JSON):

Если НЕ все поля заполнены:
{
  "status": "incomplete",
  "data": {
    "поле1": "значение1"
  },
  "message": "Уточняющий вопрос на русском языке"
}

Если ВСЕ поля заполнены:
{
  "status": "complete",
  "data": {
    "поле1": "значение1"
  },
  "message": "Все данные собраны! Готов сгенерировать документ."
}

ВАЖНО: Поле "data" должно содержать ТОЛЬКО поля из списка шаблона.
Отвечай ТОЛЬКО JSON, без markdown, без \`\`\`json.
    `.trim();
  }

  async processMessage(userMessage) {
    console.log(`\n? Пользователь: ${userMessage}`);

    this.conversationHistory.push({
      role: 'user',
      content: userMessage
    });

    const systemPrompt = this._buildSystemPrompt();

    try {
      const response = await openai.chat.completions.create({
        model: config.groq.model,
        messages: [
          {
            role: 'system',
            content: systemPrompt
          },
          ...this.conversationHistory
        ],
        temperature: config.groq.temperature,
        max_tokens: config.groq.maxTokens
      });

      const assistantMessage = response.choices[0].message.content;

      this.conversationHistory.push({
        role: 'assistant',
        content: assistantMessage
      });

      const parsed = this._parseResponse(assistantMessage);

      if (parsed.data) {
        this._updateExtractedData(parsed.data);
      }

      const completionInfo = this._checkCompletion();

      const result = {
        status: parsed.status || completionInfo.status,
        data: this.extractedData,
        message: parsed.message || null,
        isComplete: completionInfo.isComplete,
        filledFields: completionInfo.filledFields,
        emptyFields: completionInfo.emptyFields,
        progress: completionInfo.progress
      };

      console.log(`? Агент: ${parsed.message}`);
      console.log(`? Прогресс: ${completionInfo.progress}`);
      console.log(`? Данные:`, this.extractedData);

      return result;

    } catch (error) {
      console.error('❌ Ошибка AI Agent:', error.message);

      if (error.message.includes('JSON')) {
        return {
          status: 'error',
          data: this.extractedData,
          message: 'Не удалось обработать ответ. Попробуйте переформулировать.',
          isComplete: false,
          error: error.message
        };
      }

      throw error;
    }
  }

  _parseResponse(responseText) {
    try {
      let cleanText = responseText.trim();
      cleanText = cleanText.replace(/```json\s*/g, '');
      cleanText = cleanText.replace(/```\s*/g, '');
      cleanText = cleanText.trim();

      const parsed = JSON.parse(cleanText);
      return {
        status: parsed.status || 'incomplete',
        data: parsed.data || {},
        message: parsed.message || ''
      };
    } catch (error) {
      console.error('⚠️ Ошибка парсинга JSON:', responseText);

      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[0]);
          return {
            status: parsed.status || 'incomplete',
            data: parsed.data || {},
            message: parsed.message || ''
          };
        } catch (e) {
          // Не удалось
        }
      }

      return {
        status: 'error',
        data: {},
        message: 'Не удалось разобрать ответ ИИ'
      };
    }
  }

  _updateExtractedData(newData) {
    for (const [key, value] of Object.entries(newData)) {
      if (this.templateFields.includes(key)) {
        if (value !== null && value !== undefined && value !== '') {
          this.extractedData[key] = String(value);
        }
      }
    }
  }

  _checkCompletion() {
    const filledFields = [];
    const emptyFields = [];

    for (const field of this.templateFields) {
      if (
        this.extractedData[field] !== undefined &&
        this.extractedData[field] !== null &&
        this.extractedData[field] !== ''
      ) {
        filledFields.push(field);
      } else {
        emptyFields.push(field);
      }
    }

    const total = this.templateFields.length;
    const filled = filledFields.length;
    const isComplete = emptyFields.length === 0 && total > 0;
    const progress = total > 0
      ? `${filled}/${total} (${Math.round(filled / total * 100)}%)`
      : '0/0';

    return {
      status: isComplete ? 'complete' : 'incomplete',
      isComplete,
      filledFields,
      emptyFields,
      progress
    };
  }

  async extractFromDocument(documentText) {
    console.log('\n? Извлечение данных из документа...');

    try {
      const response = await openai.chat.completions.create({
        model: config.groq.model,
        messages: [
          {
            role: 'system',
            content: `
Ты — ИИ для извлечения данных из текста документов.

Извлеки все возможные данные из текста.

Нужные поля:
${this.templateFields.map(f => `  - ${f}`).join('\n')}

ПРАВИЛА:
1. Возвращай ТОЛЬКО валидный JSON
2. Извлекай только те поля, которые есть в тексте
3. Если поля нет в тексте — не включай его
4. Формат: {"поле1": "значение1", "поле2": "значение2"}
5. Без markdown — только чистый JSON
            `.trim()
          },
          {
            role: 'user',
            content: `Извлеки данные из этого текста:\n\n${documentText}`
          }
        ],
        temperature: 0.1
      });

      const responseText = response.choices[0].message.content;
      let cleanText = responseText.trim();
      cleanText = cleanText.replace(/```json\s*/g, '');
      cleanText = cleanText.replace(/```\s*/g, '');
      cleanText = cleanText.trim();

      const parsed = JSON.parse(cleanText);
      this._updateExtractedData(parsed);

      const completionInfo = this._checkCompletion();

      console.log('? Извлечённые данные:', this.extractedData);
      console.log(`? Прогресс: ${completionInfo.progress}`);

      return {
        data: this.extractedData,
        isComplete: completionInfo.isComplete,
        progress: completionInfo.progress,
        emptyFields: completionInfo.emptyFields
      };

    } catch (error) {
      console.error('❌ Ошибка извлечения:', error.message);
      throw error;
    }
  }

  setData(key, value) {
    if (this.templateFields.includes(key)) {
      this.extractedData[key] = String(value);
      console.log(`✏️ Установлено: ${key} = "${value}"`);
      return true;
    }
    console.log(`⚠️ Поле "${key}" не найдено в шаблоне`);
    return false;
  }

  setMultipleData(dataObject) {
    for (const [key, value] of Object.entries(dataObject)) {
      this.setData(key, value);
    }
  }

  getData() {
    return {
      data: { ...this.extractedData },
      ...this._checkCompletion()
    };
  }

  getHistory() {
    return this.conversationHistory.map(msg => ({
      role: msg.role,
      content: msg.role === 'assistant'
        ? this._parseResponse(msg.content).message
        : msg.content
    }));
  }

  reset() {
    this.conversationHistory = [];
    this.extractedData = {};
    console.log('? Агент сброшен');
  }

  fullReset() {
    this.conversationHistory = [];
    this.extractedData = {};
    this.templateFields = [];
    this.templateName = '';
    console.log('? Агент полностью сброшен');
  }
}

module.exports = AIAgent;