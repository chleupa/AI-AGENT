// test-agent.js

const AIAgent = require('./src/aiAgent');

async function test() {

  console.log('=== ТЕСТ 1: Все данные за раз ===\n');

  const agent = new AIAgent();
  agent.setTemplateFields(
    ['company_name', 'inn', 'director_name', 'date', 'amount'],
    'contract.docx'
  );

  const r1 = await agent.processMessage(
    'Заполни договор для ООО Ромашка, ИНН 7712345678, ' +
    'директор Иванов Иван Иванович, сумма 500000, дата сегодня'
  );
  console.log('\nРезультат:', JSON.stringify(r1, null, 2));


  console.log('\n\n=== ТЕСТ 2: Данные по частям ===\n');

  const agent2 = new AIAgent();
  agent2.setTemplateFields(
    ['company_name', 'inn', 'director_name', 'date', 'amount'],
    'contract.docx'
  );

  // Сообщение 1 — частичные данные
  const r2 = await agent2.processMessage(
    'Договор для ООО Технологии Будущего'
  );
  console.log('\nШаг 1:', JSON.stringify(r2, null, 2));

  // Сообщение 2 — ещё данные
  const r3 = await agent2.processMessage(
    'ИНН 9988776655, директор Петров Сергей'
  );
  console.log('\nШаг 2:', JSON.stringify(r3, null, 2));

  // Сообщение 3 — остальные данные
  const r4 = await agent2.processMessage(
    'Сумма 1 миллион рублей, дата 25 января 2025'
  );
  console.log('\nШаг 3:', JSON.stringify(r4, null, 2));
}

test().catch(console.error);