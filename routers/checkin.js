const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { Student, MentalHealthCheckin, AIAnalysisLogs, RiskLevel } = require('../models.js');
const { analyzeStudentText } = require('../ai_service.js');
const { calculateTotalRiskScore, sendAlertNotification } = require('../utils.js');
const { checkinCreateSchema } = require('../schemas.js');

const router = express.Router();

// Cấu hình multer để lưu file
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = path.join(__dirname, '..', 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    // Tạo tên file duy nhất: timestamp_studentid_originalname
    const uniqueSuffix = Date.now() + '_' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, uniqueSuffix + ext);
  }
});

// Kiểm tra loại file (chỉ cho phép ảnh, video, audio)
const fileFilter = (req, file, cb) => {
  const allowedImageTypes = /jpeg|jpg|png|gif|webp/;
  const allowedVideoTypes = /mp4|avi|mov|wmv|flv|webm/;
  const allowedAudioTypes = /mp3|wav|ogg|m4a|aac/;
  
  const ext = path.extname(file.originalname).toLowerCase().substring(1);
  
  if (allowedImageTypes.test(ext) || allowedVideoTypes.test(ext) || allowedAudioTypes.test(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Chỉ cho phép upload file ảnh, video hoặc audio!'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024 // Giới hạn 50MB
  }
});

router.post('/submit-checkin/', upload.single('media_file'), async (req, res) => {
  try {
    // Xử lý lỗi từ multer (file quá lớn, sai định dạng, etc.)
    if (req.fileValidationError) {
      return res.status(400).json({ detail: req.fileValidationError });
    }

    const { error, value } = checkinCreateSchema.validate(req.body);
    if (error) {
      // Nếu có file đã upload nhưng validation lỗi, xóa file
      if (req.file) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({ detail: error.details[0].message });
    }

    const checkin = value;

    const student = await Student.findByPk(checkin.student_id);
    if (!student) {
      // Nếu có file đã upload nhưng student không tồn tại, xóa file
      if (req.file) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(404).json({ detail: "Học sinh không tồn tại trên hệ thống" });
    }

    // Chỉ phân tích AI nếu có text feedback
    let aiResult = { sentiment: 'Chưa xác định', risk_score: 0.5, keywords: '', ai_suggestion: '' };
    if (checkin.open_feedback && checkin.open_feedback.trim() !== '') {
      aiResult = await analyzeStudentText(checkin.open_feedback);
    }

    // Xác định loại file nếu có
    let filePath = null;
    let fileType = null;
    
    if (req.file) {
      filePath = req.file.path;
      const ext = path.extname(req.file.originalname).toLowerCase().substring(1);
      const allowedImageTypes = /jpeg|jpg|png|gif|webp/;
      const allowedVideoTypes = /mp4|avi|mov|wmv|flv|webm/;
      
      if (allowedImageTypes.test(ext)) {
        fileType = 'image';
      } else if (allowedVideoTypes.test(ext)) {
        fileType = 'video';
      } else {
        fileType = 'audio';
      }
    }

    // Lưu text gốc trước khi xử lý (nếu có)
    const originalFeedback = checkin.open_feedback || null;

    const dbCheckin = await MentalHealthCheckin.create({
      student_id: checkin.student_id,
      mood_rating: checkin.mood_rating,
      open_feedback: checkin.open_feedback || null,
      original_feedback: originalFeedback,
      file_path: filePath,
      file_type: fileType,
      ai_sentiment: aiResult.sentiment || 'Chưa xác định'
    });

    // Chỉ tạo AIAnalysisLogs nếu có phân tích AI (tức là có feedback text)
    if (checkin.open_feedback && checkin.open_feedback.trim() !== '') {
      await AIAnalysisLogs.create({
        student_id: checkin.student_id,
        risk_score: aiResult.risk_score || 0.5,
        detected_keywords: aiResult.keywords || '',
        ai_suggestion: aiResult.ai_suggestion || ''
      });
    }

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
    // Xóa file nếu có lỗi xảy ra sau khi upload
    if (req.file && req.file.path) {
      try {
        if (fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
      } catch (unlinkErr) {
        console.error("Lỗi xóa file:", unlinkErr);
      }
    }
    
    console.error("Lỗi xử lý:", err);
    
    // Xử lý lỗi từ multer
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ detail: 'File quá lớn! Kích thước tối đa là 50MB.' });
      }
      return res.status(400).json({ detail: `Lỗi upload file: ${err.message}` });
    }
    
    // Xử lý lỗi khác
    if (err.message && err.message.includes('Chỉ cho phép upload')) {
      return res.status(400).json({ detail: err.message });
    }
    
    return res.status(500).json({ detail: "Có lỗi xảy ra khi lưu dữ liệu và phân tích." });
  }
});

module.exports = router;
