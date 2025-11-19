import { GoogleGenAI, Type, Schema } from "@google/genai";
import { ExerciseRecommendation } from "../types";

export const getExerciseRecommendations = async (
  bodyPart: string
): Promise<ExerciseRecommendation[]> => {
  try {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
      throw new Error("API Key bulunamadı.");
    }

    const ai = new GoogleGenAI({ apiKey });

    const responseSchema: Schema = {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: {
            type: Type.STRING,
            description: "Hareketin adı",
          },
          reps: {
            type: Type.STRING,
            description: "Tekrar sayısı veya süre (örn: 3 set x 12 tekrar)",
          },
          description: {
            type: Type.STRING,
            description: "Hareketin yapılışının kısa ve net tarifi",
          },
        },
        required: ["name", "reps", "description"],
      },
    };

    const prompt = `Bana "${bodyPart}" bölgesi için tam 5 adet farklı egzersiz öner. 
    Eğer "Tüm Vücut" seçildiyse, vücudun genelini çalıştıran dengeli bir günlük program hazırla (5 hareketlik).
    Hareketler spor salonu veya ev ortamında yapılabilir olsun. 
    Zorluk seviyesi sorma, genel orta seviye ver.
    Her seferinde havuzdan rastgele farklı hareketler seçmeye çalış.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: responseSchema,
        temperature: 0.8, // Higher temperature for variety
      },
    });

    if (response.text) {
      return JSON.parse(response.text) as ExerciseRecommendation[];
    }
    
    return [];
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw error;
  }
};
