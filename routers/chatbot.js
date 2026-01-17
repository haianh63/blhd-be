const express = require('express');
const { ChatHistory, AIAnalysisLogs, Student, RiskLevel } = require('../models.js');
const { getChatbotResponse } = require('../ai_service.js');
const { chatRequestSchema } = require('../schemas.js');

const router = express.Router();

router.post('/chatbot/chat/', async (req, res) => {
  try {
    const { error, value } = chatRequestSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ detail: error.details[0].message });
    }

    const { student_id, message } = value;

    const history = await ChatHistory.findAll({
      where: {
        student_id: student_id
      },
      order: [['created_at', 'DESC']],
      limit: 5
    });

    const context = history.reverse().map(m => `${m.sender}: ${m.message}`).join('\n');
    const aiData = await getChatbotResponse(student_id, message, context);

    await ChatHistory.create({
      student_id: student_id,
      message: message,
      sender: 'student'
    });

    await ChatHistory.create({
      student_id: student_id,
      message: aiData.reply,
      sender: 'bot'
    });

    // Nếu rủi ro AI phân tích được > 0.6, lưu vào Log và cập nhật trạng thái học sinh
    if (aiData.analysis.risk_score > 0.6) {
      await AIAnalysisLogs.create({
        student_id: student_id,
        risk_score: aiData.analysis.risk_score,
        detected_keywords: aiData.analysis.reason,
        ai_suggestion: "Cảnh báo từ Chatbot: " + aiData.analysis.reason
      });

      const student = await Student.findByPk(student_id);
      if (student) {
        if (aiData.analysis.risk_score >= 0.8) {
          student.risk_level = RiskLevel.Đỏ;
        } else {
          student.risk_level = RiskLevel.Vàng;
        }
        await student.save();
      }
    }

    return res.json({
      reply: aiData.reply,
      sentiment: aiData.analysis.sentiment
    });
  } catch (err) {
    console.error("Lỗi chatbot:", err);
    return res.status(500).json({ detail: "Có lỗi xảy ra khi xử lý tin nhắn." });
  }
});

module.exports = router;
