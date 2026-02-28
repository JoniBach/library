const dotenv = require('dotenv');
const { z } = require('zod');
const { 
  registerAPIKeys, 
  useAI,
  getRegisteredProviders,
  hasAPIKey 
} = require('../dist/ai/providers/index.js');

// Load environment variables
dotenv.config();

// Register API keys
registerAPIKeys({
  openai: process.env.OPENAI_API_KEY,
  google: process.env.GEMINI_API_KEY,
  anthropic: process.env.ANTHROPIC_API_KEY,
});

// Define structured schemas
const PersonSchema = z.object({
  name: z.string(),
  age: z.number(),
  occupation: z.string(),
  hobbies: z.array(z.string()),
});

const AnalysisSchema = z.object({
  sentiment: z.enum(['positive', 'negative', 'neutral']),
  confidence: z.number().min(0).max(1),
  keyPoints: z.array(z.string()),
  summary: z.string(),
});

// Example 1: Person extraction with Zod schema
async function extractPersonExample() {
  console.log('\n👤 Person Extraction with Zod Schema:');
  
  try {
    const response = await useAI({
      system: 'You are a data extraction expert. Extract person information from the text.',
      content: 'Meet Sarah Johnson, a 28-year-old software engineer who loves hiking, photography, and reading science fiction novels.',
      provider: 'openai',
    }, PersonSchema);
    
    const person = response.parsed();
    console.log('Extracted Person:', person);
    console.log('Name:', person.name);
    console.log('Age:', person.age);
    console.log('Hobbies:', person.hobbies.join(', '));
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

// Example 2: Sentiment analysis with Zod schema
async function sentimentAnalysisExample() {
  console.log('\n📊 Sentiment Analysis with Zod Schema:');
  
  try {
    const response = await useAI({
      system: 'You are a sentiment analysis expert. Analyze the text and provide structured sentiment data.',
      content: 'The new AI features are absolutely amazing! They\'ve made our workflow so much more efficient and the accuracy is incredible.',
      provider: 'google',
    }, AnalysisSchema);
    
    const analysis = response.parsed();
    console.log('Sentiment:', analysis.sentiment);
    console.log('Confidence:', analysis.confidence);
    console.log('Key Points:', analysis.keyPoints);
    console.log('Summary:', analysis.summary);
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

// Example 3: Complex nested schema
const CompanySchema = z.object({
  name: z.string(),
  founded: z.number(),
  employees: z.number(),
  headquarters: z.object({
    city: z.string(),
    country: z.string(),
  }),
  technologies: z.array(z.string()),
  revenue: z.object({
    amount: z.number(),
    currency: z.string(),
    year: z.number(),
  }),
});

async function companyInfoExample() {
  console.log('\n🏢 Company Information with Complex Schema:');
  
  try {
    const response = await useAI({
      system: 'You are a business information expert. Extract company details from the text.',
      content: 'TechCorp was founded in 2015 and currently has 250 employees. Their headquarters is in San Francisco, USA. They specialize in React, Node.js, and Python. In 2023, they reported revenue of $5.2 million.',
      provider: 'anthropic',
    }, CompanySchema);
    
    const company = response.parsed();
    console.log('Company:', company.name);
    console.log('Founded:', company.founded);
    console.log('Headquarters:', `${company.headquarters.city}, ${company.headquarters.country}`);
    console.log('Technologies:', company.technologies.join(', '));
    console.log('Revenue:', `${company.revenue.currency} ${company.revenue.amount}M (${company.revenue.year})`);
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

// Run examples
async function runZodExamples() {
  console.log('🚀 Zod Schema Examples\n');
  
  await extractPersonExample();
  await sentimentAnalysisExample();
  await companyInfoExample();
  
  console.log('\n✨ Zod schema examples completed!');
}

runZodExamples().catch(console.error);
