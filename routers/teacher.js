const express = require('express');
const { Op } = require('sequelize');
const { Student, DailyBehavior, User, RiskLevel } = require('../models.js');
const { calculateTotalRiskScore } = require('../utils.js');
const { hashPassword, generateRandomPassword } = require('../auth_utils.js');
const { dailyBehaviorCreateSchema, studentCreateSchema, teacherCreateSchema } = require('../schemas.js');

const router = express.Router();

router.post('/submit-behavior/', async (req, res) => {
  try {
    const { error, value } = dailyBehaviorCreateSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ detail: error.details[0].message });
    }

    const behavior = value;

    const student = await Student.findByPk(behavior.student_id);
    if (!student) {
      return res.status(404).json({ detail: "Không tìm thấy học sinh này." });
    }

    const [dbBehavior, created] = await DailyBehavior.findOrCreate({
      where: {
        student_id: behavior.student_id,
        check_date: behavior.check_date
      },
      defaults: behavior
    });

    if (!created) {
      dbBehavior.attendance = behavior.attendance;
      dbBehavior.discipline_score = behavior.discipline_score;
      dbBehavior.teacher_note = behavior.teacher_note;
      await dbBehavior.save();
    }

    const totalS = await calculateTotalRiskScore(behavior.student_id);

    if (totalS >= 0.75) {
      student.risk_level = RiskLevel.Đỏ;
    } else if (totalS >= 0.4) {
      student.risk_level = RiskLevel.Vàng;
    } else {
      student.risk_level = RiskLevel.Xanh;
    }

    await student.save();

    return res.json({
      record_id: dbBehavior.record_id,
      student_id: dbBehavior.student_id,
      check_date: dbBehavior.check_date,
      attendance: dbBehavior.attendance,
      discipline_score: dbBehavior.discipline_score,
      teacher_note: dbBehavior.teacher_note
    });
  } catch (err) {
    console.error("Lỗi hệ thống:", err);
    return res.status(500).json({ detail: `Lỗi hệ thống: ${err.message}` });
  }
});

router.post('/submit-behavior-bulk/', async (req, res) => {
  try {
    const behaviors = req.body;
    if (!Array.isArray(behaviors)) {
      return res.status(400).json({ detail: "Dữ liệu phải là mảng" });
    }

    const updatedStudentIds = new Set();
    const results = [];

    for (const item of behaviors) {
      const { error, value } = dailyBehaviorCreateSchema.validate(item);
      if (error) {
        continue;
      }

      const student = await Student.findByPk(value.student_id);
      if (!student) {
        continue;
      }

      const [dbBehavior, created] = await DailyBehavior.findOrCreate({
        where: {
          student_id: value.student_id,
          check_date: value.check_date
        },
        defaults: value
      });

      if (!created) {
        dbBehavior.attendance = value.attendance;
        dbBehavior.discipline_score = value.discipline_score;
        dbBehavior.teacher_note = value.teacher_note;
        await dbBehavior.save();
      }

      updatedStudentIds.add(value.student_id);
      results.push(dbBehavior);
    }

    // Cập nhật risk level cho tất cả học sinh đã được cập nhật
    for (const sId of updatedStudentIds) {
      const totalS = await calculateTotalRiskScore(sId);
      const studentToUpdate = await Student.findByPk(sId);
      if (studentToUpdate) {
        if (totalS >= 0.75) {
          studentToUpdate.risk_level = RiskLevel.Đỏ;
        } else if (totalS >= 0.4) {
          studentToUpdate.risk_level = RiskLevel.Vàng;
        } else {
          studentToUpdate.risk_level = RiskLevel.Xanh;
        }
        await studentToUpdate.save();
      }
    }

    return res.json({
      message: `Đã xử lý ${results.length} bản ghi cho ${updatedStudentIds.size} học sinh.`
    });
  } catch (err) {
    console.error("Lỗi xử lý hàng loạt:", err);
    return res.status(500).json({ detail: `Lỗi xử lý hàng loạt: ${err.message}` });
  }
});

router.get('/high-risk-students/', async (req, res) => {
  try {
    const students = await Student.findAll({
      where: {
        risk_level: {
          [Op.ne]: RiskLevel.Xanh
        }
      }
    });

    return res.json(students.map(s => ({
      student_id: s.student_id,
      full_name: s.full_name,
      class_id: s.class_id,
      risk_level: s.risk_level
    })));
  } catch (err) {
    console.error("Lỗi:", err);
    return res.status(500).json({ detail: "Có lỗi xảy ra." });
  }
});

router.get('/students/', async (req, res) => {
  try {
    const students = await Student.findAll();

    return res.json(students.map(s => ({
      student_id: s.student_id,
      full_name: s.full_name,
      class_id: s.class_id,
      risk_level: s.risk_level
    })));
  } catch (err) {
    console.error("Lỗi:", err);
    return res.status(500).json({ detail: "Có lỗi xảy ra." });
  }
});

router.post('/create-students-bulk/', async (req, res) => {
  try {
    const studentsList = req.body;
    if (!Array.isArray(studentsList)) {
      return res.status(400).json({ detail: "Dữ liệu phải là mảng" });
    }

    const createdAccounts = [];

    for (const sData of studentsList) {
      const { error, value } = studentCreateSchema.validate(sData);
      if (error) {
        continue;
      }

      const existing = await Student.findByPk(value.student_id);
      if (existing) {
        continue;
      }

      const rawPassword = generateRandomPassword(8);

      await Student.create({
        student_id: value.student_id,
        full_name: value.full_name,
        class_id: value.class_id,
        risk_level: 'Xanh',
        parent_contact: value.parent_contact || null
      });

      await User.create({
        username: value.student_id,
        hashed_password: hashPassword(rawPassword),
        role: 'student',
        student_id: value.student_id
      });

      createdAccounts.push({
        student_id: value.student_id,
        full_name: value.full_name,
        username: value.student_id,
        password: rawPassword
      });
    }

    return res.json(createdAccounts);
  } catch (err) {
    console.error("Lỗi:", err);
    return res.status(400).json({ detail: `Lỗi: ${err.message}` });
  }
});

module.exports = router;
