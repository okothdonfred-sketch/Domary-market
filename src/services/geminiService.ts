import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export const generateServiceSummary = async (title: string, description: string) => {
  const model = "gemini-3-flash-preview";
  const prompt = `
    You are a tech marketplace assistant. 
    Analyze the following listing and generate a concise, persuasive summary for potential buyers.
    
    Listing: ${title}
    Description: ${description}
    
    Please provide:
    1. Key value proposition.
    2. Target audience.
    3. 3 reasons why this is a great deal.
    
    Use Markdown for formatting.
  `;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: [{ parts: [{ text: prompt }] }],
    });
    return response.text;
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Sorry, I couldn't generate a summary at this moment.";
  }
};

export const answerMarketplaceQuestion = async (question: string, context: string) => {
  const model = "gemini-3-flash-preview";
  const prompt = `
    Context (Listing Details): ${context}
    User Question: ${question}
    
    As a marketplace expert, answer the question about this listing. Be helpful and professional.
  `;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: [{ parts: [{ text: prompt }] }],
    });
    return response.text;
  } catch (error) {
    console.error("Gemini Error:", error);
    return "I'm having trouble answering that right now.";
  }
};
