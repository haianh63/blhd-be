const OpenAI = require('openai');
require('dotenv').config();

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

async function analyzeStudentText(text) {
  try {
    const response = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: "Bạn là chuyên gia tâm lý học đường. Bạn chỉ được phép trả về kết quả dưới dạng JSON duy nhất."
        },
        {
          role: "user",
          content: `
                    Phân tích văn bản của học sinh và trả về JSON theo cấu trúc:
                    {
                        "sentiment": "Tích cực" | "Tiêu cực" | "Nguy hiểm",
                        "risk_score": float (0-1),
                        "keywords": ["từ 1", "từ 2"],
                        "ai_suggestion": "lời khuyên"
                    }
                    Văn bản: "${text}"
                    `
        }
      ],
      response_format: { type: "json_object" }
    });

    const rawContent = response.choices[0].message.content;
    const data = JSON.parse(rawContent);

    // Đồng nhất định dạng keywords cho Database
    if (Array.isArray(data.keywords)) {
      data.keywords = data.keywords.join(", ");
    }

    return data;
  } catch (error) {
    console.error("Lỗi OpenAI Service:", error);
    return {
      sentiment: "Chưa xác định",
      risk_score: 0.5,
      keywords: "",
      ai_suggestion: "Lỗi kết nối AI (OpenAI). Cần kiểm tra thủ công."
    };
  }
}

async function getChatbotResponse(studentId, message, historyContext) {
  try {
    const response = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: "Bạn là chuyên gia tâm lý học đường tên 'Bạn Đồng Hành'. Trò chuyện ấm áp, thấu cảm. Trả về JSON."
        },
        {
          role: "user",
          content: `
                    Lịch sử chat: ${historyContext}
                    
                    Tin nhắn mới: "${message}"
                    
                    Trả về JSON:
                    {
                        "reply": "câu trả lời cho học sinh",
                        "analysis": {
                            "risk_score": float,
                            "reason": "giải thích",
                            "sentiment": "Tích cực" | "Tiêu cực" | "Cảnh báo"
                        }
                    }
                    `
        }
      ],
      response_format: { type: "json_object" }
    });

    const rawContent = response.choices[0].message.content;
    return JSON.parse(rawContent);
  } catch (error) {
    console.error("Lỗi Chatbot Service:", error);
    return {
      reply: "Thầy/cô vẫn luôn ở đây để lắng nghe em. Em có thể chia sẻ thêm rõ hơn không?",
      analysis: {
        risk_score: 0.3,
        reason: "Lỗi kết nối AI",
        sentiment: "Trung tính"
      }
    };
  }
}

module.exports = {
  analyzeStudentText,
  getChatbotResponse
};
