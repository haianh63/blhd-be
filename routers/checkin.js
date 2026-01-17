const express = require('express');
const { Student, MentalHealthCheckin, AIAnalysisLogs, RiskLevel } = require('../models.js');
const { analyzeStudentText } = require('../ai_service.js');
const { calculateTotalRiskScore, sendAlertNotification } = require('../utils.js');
const { checkinCreateSchema } = require('../schemas.js');

const router = express.Router();

router.post('/submit-checkin/', async (req, res) => {
  try {
    const { error, value } = checkinCreateSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ detail: error.details[0].message });
    }

    const checkin = value;

    const student = await Student.findByPk(checkin.student_id);
    if (!student) {
      return res.status(404).json({ detail: "Học sinh không tồn tại trên hệ thống" });
    }

    const aiResult = await analyzeStudentText(checkin.open_feedback);

    const dbCheckin = await MentalHealthCheckin.create({
      student_id: checkin.student_id,
      mood_rating: checkin.mood_rating,
      open_feedback: checkin.open_feedback,
      ai_sentiment: aiResult.sentiment || 'Chưa xác định'
    });

    await AIAnalysisLogs.create({
      student_id: checkin.student_id,
      risk_score: aiResult.risk_score || 0.5,
      detected_keywords: aiResult.keywords || '',
      ai_suggestion: aiResult.ai_suggestion || ''
    });

    const totalS = await calculateTotalRiskScore(checkin.student_id);
    
    if (totalS >= 0.75) {
      student.risk_level = RiskLevel.Đỏ;
      sendAlertNotification(student.student_id, totalS);
    } else if (totalS >= 0.4) {
      student.risk_level = RiskLevel.Vàng;
    } else {
      student.risk_level = RiskLevel.Xanh;
    }

    await student.save();

    return res.json({
      form_id: dbCheckin.form_id,
      ai_sentiment: dbCheckin.ai_sentiment,
      created_at: dbCheckin.created_at
    });
  } catch (err) {
    console.error("Lỗi xử lý:", err);
    return res.status(500).json({ detail: "Có lỗi xảy ra khi lưu dữ liệu và phân tích." });
  }
});

module.exports = router;
